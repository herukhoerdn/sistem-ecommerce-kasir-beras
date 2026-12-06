package usecase

import (
	"context"
	"errors"
)

// File ini berisi "kontrak": error, status, interface, dan struct input/output.
// Tidak ada logika bisnis di sini. Interface Usecase ada di usecase.go.

// ErrProductNotFound sudah ada di product_usecase.go.
var (
	ErrEmptyOrder              = errors.New("pesanan harus berisi minimal satu produk")
	ErrInvalidQuantity         = errors.New("jumlah produk harus lebih dari 0")
	ErrCustomerDataRequired    = errors.New("nama, no HP, alamat, dan metode bayar wajib diisi")
	ErrInsufficientStock       = errors.New("stok tidak mencukupi")
	ErrOrderNotFound           = errors.New("pesanan tidak ditemukan")
	ErrInvalidStatus           = errors.New("status tidak valid")
	ErrInvalidStatusTransition = errors.New("perubahan status tidak diizinkan")
	ErrPaymentGateway          = errors.New("gagal membuat transaksi pembayaran")
	ErrInvalidCashierID        = errors.New("id kasir tidak valid")
	ErrInsufficientPayment     = errors.New("uang pembayaran kurang")
	ErrOrderCannotConfirm      = errors.New("pesanan tidak dapat dikonfirmasi")
)

const (
	StatusPending    = "pending"
	StatusPaid       = "paid"
	StatusShipped    = "shipped"
	StatusSelesai    = "selesai"
	StatusDibatalkan = "dibatalkan"
)

// PaymentGateway diimplementasikan adapter Midtrans (langkah berikutnya).
type PaymentRequest struct {
	OrderId       int64
	GrossAmount   int64 // rupiah, bulat
	CustomerName  string
	CustomerPhone string
	PaymentMethod string
}

type PaymentGateway interface {
	CreateTransaction(ctx context.Context, req PaymentRequest) (paymentURL string, err error)
}

type OrderItemInput struct {
	ProductId int64
	Quantity  float64
}

type CreateOrderInput struct {
	UserId          int64
	CustomerName    string
	CustomerPhone   string
	ShippingAddress string
	PaymentMethod   string
	Items           []OrderItemInput
}

type CreateOrderResult struct {
	OrderId    int64
	TotalPrice float64
	PaymentURL string
}
