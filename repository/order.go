package repository

import (
	"context"
	"database/sql"

	"github.com/toko-beras/entity"
)

const orderColumns = `id, user_id, status, shipping_address, payment_method, total_price, created_at,
	cashier_id, amount_paid, change_amount, customer_name, customer_phone, payment_url, paid_at`

type rowScanner interface {
	Scan(dest ...any) error
}

func scanOrder(s rowScanner, o *entity.Order) error {
	var userID sql.NullInt64
	err := s.Scan(
		&o.Id, &userID, &o.Status, &o.ShippingAddress, &o.PaymentMethod, &o.TotalPrice, &o.CreatedAt,
		&o.CashierId, &o.AmountPaid, &o.ChangeAmount, &o.CustomerName, &o.CustomerPhone, &o.PaymentUrl, &o.PaidAt,
	)
	if err != nil {
		return err
	}
	if userID.Valid {
		o.UserId = userID
	}
	return nil
}

func (r *repository) InsertOrder(ctx context.Context, order entity.Order) (int64, error) {
	query := `INSERT INTO orders (user_id, status, shipping_address, payment_method, total_price,cashier_id, amount_paid, change_amount, customer_name, 
	customer_phone, paid_at)
	VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11) RETURNING id`

	var userID any
	if order.UserId.Valid {
		userID = order.UserId.Int64
	}

	err := r.conn(ctx).QueryRowContext(ctx, query,
		userID,
		order.Status,
		order.ShippingAddress,
		order.PaymentMethod,
		order.TotalPrice,
		order.CashierId,
		order.AmountPaid,
		order.ChangeAmount,
		order.CustomerName,
		order.CustomerPhone,
		order.PaidAt,
	).Scan(&order.Id)

	if err != nil {
		return 0, err
	}
	return order.Id, nil
}

func (r *repository) GetOrderByID(ctx context.Context, id int64) (*entity.Order, error) {
	var order entity.Order
	query := `SELECT ` + orderColumns + ` FROM orders WHERE id = $1`

	if err := scanOrder(r.conn(ctx).QueryRowContext(ctx, query, id), &order); err != nil {
		return nil, err
	}
	return &order, nil
}

// ListOrders untuk dashboard admin. status kosong = semua status.
func (r *repository) ListOrders(ctx context.Context, status string) ([]entity.Order, error) {
	query := `SELECT ` + orderColumns + ` FROM orders`
	args := []any{}
	if status != "" {
		query += ` WHERE status = $1`
		args = append(args, status)
	}
	query += ` ORDER BY created_at DESC`

	rows, err := r.conn(ctx).QueryContext(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var orders []entity.Order
	for rows.Next() {
		var order entity.Order
		if err := scanOrder(rows, &order); err != nil {
			return nil, err
		}
		orders = append(orders, order)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return orders, nil
}

// UpdateOrderStatusIf mengganti status hanya jika status saat ini == from.
// Mengembalikan false bila tidak ada baris yang berubah.
func (r *repository) UpdateOrderStatusIf(ctx context.Context, id int64, from, to string) (bool, error) {
	res, err := r.conn(ctx).ExecContext(ctx,
		`UPDATE orders SET status = $3 WHERE id = $1 AND status = $2`, id, from, to)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n > 0, err
}

// MarkOrderPaid: pending -> paid. Idempotent untuk callback ganda.
func (r *repository) MarkOrderPaid(ctx context.Context, id int64) (bool, error) {
	res, err := r.conn(ctx).ExecContext(ctx,
		`UPDATE orders
		    SET status = 'paid', paid_at = now(), amount_paid = total_price, change_amount = 0
		  WHERE id = $1 AND status = 'pending'`, id)
	if err != nil {
		return false, err
	}
	n, err := res.RowsAffected()
	return n > 0, err
}

func (r *repository) SetPaymentURL(ctx context.Context, id int64, url string) error {
	_, err := r.conn(ctx).ExecContext(ctx, `UPDATE orders SET payment_url = $2 WHERE id = $1`, id, url)
	return err
}

func (r *repository) InsertOrderItem(ctx context.Context, item entity.OrderItem) (int64, error) {
	query := `INSERT INTO order_items (order_id, product_id, quantity, price_at_order)
		VALUES ($1,$2,$3,$4)
		RETURNING id`

	err := r.conn(ctx).QueryRowContext(ctx, query,
		item.OrderId,
		item.ProductId,
		item.Quantity,
		item.PriceAtOrder,
	).Scan(&item.Id)
	if err != nil {
		return 0, err
	}
	return item.Id, nil
}

func (r *repository) GetOrderItems(ctx context.Context, orderID int64) ([]entity.OrderItem, error) {
	query := `SELECT id, order_id, product_id, quantity, price_at_order
		FROM order_items WHERE order_id = $1 ORDER BY id`

	rows, err := r.conn(ctx).QueryContext(ctx, query, orderID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var items []entity.OrderItem
	for rows.Next() {
		var item entity.OrderItem
		if err := rows.Scan(&item.Id, &item.OrderId, &item.ProductId, &item.Quantity, &item.PriceAtOrder); err != nil {
			return nil, err
		}
		items = append(items, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return items, nil
}
func (r *repository) ListOrdersByUserID(ctx context.Context, userID int64) ([]entity.Order, error) {
	query := `SELECT ` + orderColumns + `
        FROM orders
        WHERE user_id = $1
        ORDER BY created_at DESC`

	rows, err := r.conn(ctx).QueryContext(ctx, query, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	orders := make([]entity.Order, 0)

	for rows.Next() {
		var order entity.Order
		if err := scanOrder(rows, &order); err != nil {
			return nil, err
		}
		orders = append(orders, order)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return orders, nil
}
func (r *repository) ConfirmOrderReceived(ctx context.Context,orderID, userID int64) (bool, error) {
    query := `
        UPDATE orders
        SET received_confirmed_at = NOW()
        WHERE id = $1
          AND user_id = $2
          AND status = 'shipped'
          AND received_confirmed_at IS NULL
    `

    result, err := r.conn(ctx).ExecContext(ctx, query, orderID, userID)
    if err != nil {
        return false, err
    }

    affected, err := result.RowsAffected()
    if err != nil {
        return false, err
    }

    return affected > 0, nil
}