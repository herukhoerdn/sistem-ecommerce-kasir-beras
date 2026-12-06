package usecase

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"math"
	"sort"
	"strings"
	"time"

	"github.com/toko-beras/entity"
)

// Status baru -> status asal yang diizinkan untuk perubahan oleh admin.
// Pending -> paid / dibatalkan hanya boleh dilakukan sistem (hasil pembayaran).
var adminTransitions = map[string]string{
	StatusShipped:    StatusPaid,
	StatusSelesai:    StatusShipped,
	StatusDibatalkan: StatusPaid,
}

type CreatePOSOrderInput struct {
	// CashierID    int64
	CustomerName  string
	CustomerPhone string
	AmountPaid    float64
	Items         []OrderItemInput
}

type CreatePOSOrderResult struct {
	OrderID      int64   `json:"order_id"`
	TotalPrice   float64 `json:"total_price"`
	AmountPaid   float64 `json:"amount_paid"`
	ChangeAmount float64 `json:"change_amount"`
}

// Pelanggan
// CreateOrder: validasi, cek stok, hitung total dari harga database, simpan order
// (pending), kurangi stok dalam satu transaction. Setelah commit, buat transaksi Midtrans.
func (u *usecase) CreateOrder(ctx context.Context, in CreateOrderInput) (*CreateOrderResult, error) {
	if len(in.Items) == 0 {
		return nil, ErrEmptyOrder
	}
	if strings.TrimSpace(in.CustomerName) == "" || strings.TrimSpace(in.CustomerPhone) == "" ||
		strings.TrimSpace(in.ShippingAddress) == "" || strings.TrimSpace(in.PaymentMethod) == "" {
		return nil, ErrCustomerDataRequired
	}

	qtyBy := make(map[int64]float64)
	for _, it := range in.Items {
		if it.Quantity <= 0 {
			return nil, ErrInvalidQuantity
		}
		qtyBy[it.ProductId] += it.Quantity
	}
	ids := make([]int64, 0, len(qtyBy))
	for id := range qtyBy {
		ids = append(ids, id)
	}
	sort.Slice(ids, func(i, j int) bool { return ids[i] < ids[j] })

	var orderId int64
	var total float64

	err := u.repo.WithTransaction(ctx, func(ctx context.Context) error {
		total = 0
		items := make([]entity.OrderItem, 0, len(ids))

		for _, pid := range ids {
			qty := qtyBy[pid]

			p, err := u.repo.GetProductForUpdate(ctx, pid)
			if err != nil {
				if errors.Is(err, sql.ErrNoRows) {
					return ErrProductNotFound
				}
				return err
			}
			if p.Stock < qty {
				return fmt.Errorf("%w: %s", ErrInsufficientStock, p.Name)
			}

			total += p.Price * qty
			items = append(items, entity.OrderItem{ProductId: pid, Quantity: qty, PriceAtOrder: p.Price})

			if err := u.repo.DecreaseStock(ctx, pid, qty); err != nil {
				return err
			}
		}
		total = math.Round(total)

		id, err := u.repo.InsertOrder(ctx, entity.Order{
			Status: StatusPending,
			UserId: sql.NullInt64{
				Int64: in.UserId,
				Valid: in.UserId > 0,
			},
			ShippingAddress: sql.NullString{
				String: in.ShippingAddress,
				Valid:  true,
			},

			PaymentMethod: in.PaymentMethod,
			TotalPrice:    total,

			CustomerName: sql.NullString{
				String: in.CustomerName,
				Valid:  true,
			},

			CustomerPhone: sql.NullString{
				String: in.CustomerPhone,
				Valid:  true,
			},
		})

		if err != nil {
			return err
		}
		orderId = id

		for i := range items {
			items[i].OrderId = id
			if _, err := u.repo.InsertOrderItem(ctx, items[i]); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return nil, err
	}

	url, err := u.gateway.CreateTransaction(ctx, PaymentRequest{
		OrderId:       orderId,
		GrossAmount:   int64(total),
		CustomerName:  in.CustomerName,
		CustomerPhone: in.CustomerPhone,
		PaymentMethod: in.PaymentMethod,
	})
	if err != nil {
		_, _ = u.cancelOrder(ctx, orderId, StatusPending)
		return nil, fmt.Errorf("%w: %v", ErrPaymentGateway, err)
	}
	_ = u.repo.SetPaymentURL(ctx, orderId, url)

	return &CreateOrderResult{OrderId: orderId, TotalPrice: total, PaymentURL: url}, nil
}

func (u *usecase) GetOrderByID(ctx context.Context, id int64) (*entity.Order, error) {
	order, err := u.repo.GetOrderByID(ctx, id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrOrderNotFound
		}
		return nil, err
	}
	return order, nil
}

func (u *usecase) GetOrderItems(ctx context.Context, orderId int64) ([]entity.OrderItem, error) {
	if _, err := u.GetOrderByID(ctx, orderId); err != nil {
		return nil, err
	}
	return u.repo.GetOrderItems(ctx, orderId)
}

// Sistem(Midtrans)

// HandlePaymentResult dipanggil handler webhook SETELAH signature diverifikasi.
// success=true  : pending -> paid, notifikasi ke admin.
// success=false : (expire/cancel/deny) pending -> dibatalkan, stok dikembalikan.
// Aman dipanggil berulang (idempotent) karena Midtrans bisa mengirim callback ganda.
func (u *usecase) HandlePaymentResult(ctx context.Context, orderId int64, success bool) error {
	if !success {
		_, err := u.cancelOrder(ctx, orderId, StatusPending)
		return err
	}
	return u.repo.WithTransaction(ctx, func(ctx context.Context) error {
		ok, err := u.repo.MarkOrderPaid(ctx, orderId)
		if err != nil {
			return err
		}
		if !ok {
			return nil
		}
		return u.repo.InsertNotification(ctx, orderId,
			fmt.Sprintf("Pembayaran masuk untuk pesanan #%d", orderId))
	})
}

// Admin

func (u *usecase) ListOrders(ctx context.Context, status string) ([]entity.Order, error) {
	switch status {
	case "", StatusPending, StatusPaid, StatusShipped, StatusSelesai, StatusDibatalkan:
	default:
		return nil, ErrInvalidStatus
	}
	return u.repo.ListOrders(ctx, status)
}

// UpdateOrderStatus: paid -> shipped -> selesai, atau paid -> dibatalkan (restock).
func (u *usecase) UpdateOrderStatus(ctx context.Context, orderId int64, newStatus string) error {
	from, ok := adminTransitions[newStatus]
	if !ok {
		return ErrInvalidStatus
	}

	var changed bool
	var err error
	if newStatus == StatusDibatalkan {
		changed, err = u.cancelOrder(ctx, orderId, from)
	} else {
		changed, err = u.repo.UpdateOrderStatusIf(ctx, orderId, from, newStatus)
	}
	if err != nil {
		return err
	}
	if changed {
		return nil
	}
	if _, err := u.GetOrderByID(ctx, orderId); err != nil {
		return err
	}
	return fmt.Errorf("%w: ke %s hanya dari %s", ErrInvalidStatusTransition, newStatus, from)
}

// cancelOrder mengubah status from -> dibatalkan lalu mengembalikan stok.
// Perubahan status dilakukan lebih dulu secara atomik, sehingga stok tidak
// bisa dikembalikan dua kali. changed=false bila status asal tidak cocok.
func (u *usecase) cancelOrder(ctx context.Context, orderId int64, from string) (bool, error) {
	changed := false
	err := u.repo.WithTransaction(ctx, func(ctx context.Context) error {
		ok, err := u.repo.UpdateOrderStatusIf(ctx, orderId, from, StatusDibatalkan)
		if err != nil || !ok {
			return err
		}
		changed = true

		items, err := u.repo.GetOrderItems(ctx, orderId)
		if err != nil {
			return err
		}
		for _, it := range items {
			if err := u.repo.IncreaseStock(ctx, it.ProductId, it.Quantity); err != nil {
				return err
			}
		}
		return nil
	})
	if err != nil {
		return false, err
	}
	return changed, nil
}

// Fungsi ini digunakan untuk membuat pesanan di POS (Point of Sale) oleh kasir. Pesanan ini tidak memerlukan pembayaran melalui Midtrans, sehingga prosesnya sederhana.
func (u *usecase) CreatePOSOrder(ctx context.Context, cashierID int64, in CreatePOSOrderInput) (*CreatePOSOrderResult, error) {

	if cashierID <= 0 {
		return nil, ErrInvalidCashierID
	}

	if len(in.Items) == 0 {
		return nil, ErrEmptyOrder
	}

	if in.AmountPaid <= 0 {
		return nil, ErrInsufficientPayment
	}

	qtyBy := make(map[int64]float64)

	for _, item := range in.Items {
		if item.ProductId <= 0 || item.Quantity <= 0 {
			return nil, ErrInvalidQuantity
		}
		qtyBy[item.ProductId] += item.Quantity
	}

	ids := make([]int64, 0, len(qtyBy))
	for id := range qtyBy {
		ids = append(ids, id)
	}

	sort.Slice(ids, func(i, j int) bool {
		return ids[i] < ids[j]
	})

	var orderID int64
	var total float64
	var change float64

	err := u.repo.WithTransaction(ctx, func(ctx context.Context) error {
		total = 0

		items := make([]entity.OrderItem, 0, len(ids))

		for _, productID := range ids {
			qty := qtyBy[productID]

			product, err := u.repo.GetProductForUpdate(ctx, productID)
			if err != nil {
				if errors.Is(err, sql.ErrNoRows) {
					return ErrProductNotFound
				}
				return err
			}

			if product.Stock < qty {
				return fmt.Errorf("%w: %s", ErrInsufficientStock, product.Name)
			}

			total += product.Price * qty

			items = append(items, entity.OrderItem{
				ProductId:    productID,
				Quantity:     qty,
				PriceAtOrder: product.Price,
			})

			if err := u.repo.DecreaseStock(ctx, productID, qty); err != nil {
				return err
			}
		}

		total = math.Round(total*100) / 100

		if in.AmountPaid < total {
			return ErrInsufficientPayment
		}

		change = math.Round((in.AmountPaid-total)*100) / 100

		order := entity.Order{
			UserId:        sql.NullInt64{},
			Status:        StatusSelesai,
			PaymentMethod: "cash",
			TotalPrice:    total,

			CashierId: sql.NullInt64{
				Int64: cashierID,
				Valid: true,
			},

			AmountPaid: sql.NullFloat64{
				Float64: in.AmountPaid,
				Valid:   true,
			},

			ChangeAmount: sql.NullFloat64{
				Float64: change,
				Valid:   true,
			},

			CustomerName: sql.NullString{
				String: strings.TrimSpace(in.CustomerName),
				Valid:  strings.TrimSpace(in.CustomerName) != "",
			},

			CustomerPhone: sql.NullString{
				String: strings.TrimSpace(in.CustomerPhone),
				Valid:  true,
			},

			PaidAt: sql.NullTime{
				Time:  time.Now(),
				Valid: true,
			},
		}

		id, err := u.repo.InsertOrder(ctx, order)
		if err != nil {
			return err
		}

		orderID = id
		for i := range items {
			items[i].OrderId = id

			if _, err := u.repo.InsertOrderItem(ctx, items[i]); err != nil {
				return err
			}
		}

		// Tambahkan notifikasi transaksi POS ketika berhasil 
		message := fmt.Sprintf(
			"Transaksi POS #%d berhasil dilakukan oleh kasir.",
			id,
		)

		if err := u.repo.InsertNotification(ctx, id, message); err != nil {
			return err
		}

		return nil
	})

	if err != nil {
		return nil, err
	}

	return &CreatePOSOrderResult{
		OrderID:      orderID,
		TotalPrice:   total,
		AmountPaid:   in.AmountPaid,
		ChangeAmount: change,
	}, nil
}
func (u *usecase) ListMyOrders(ctx context.Context, userID int64) ([]entity.Order, error) {
	if userID <= 0 {
		return nil, ErrInvalidUserID
	}
	return u.repo.ListOrdersByUserID(ctx, userID)
}
func (u *usecase) ConfirmOrderReceived(ctx context.Context, orderID, userID int64) error {
	if orderID <= 0 || userID <= 0 {
		return ErrOrderCannotConfirm
	}
	return u.repo.WithTransaction(ctx, func(ctx context.Context) error {
		confirmed, err := u.repo.ConfirmOrderReceived(ctx, orderID, userID)
		if err != nil {
			return err
		}

		if !confirmed {
			return ErrOrderCannotConfirm
		}

		message := fmt.Sprintf(
			"Pelanggan mengonfirmasi pesanan #%d telah diterima. Silakan periksa dan selesaikan pesanan.",
			orderID,
		)

		return u.repo.InsertNotification(ctx, orderID, message)
	})
}
