package gateway

import (
	"context"
	"errors"
	"fmt"
	"os"

	"github.com/midtrans/midtrans-go"
	"github.com/midtrans/midtrans-go/snap"
	"github.com/toko-beras/usecase"
)

type MidtransGateway struct {
	client snap.Client
}

// NewMidtransGateway membuat koneksi ke Midtrans.
func NewMidtransGateway(serverKey string, isProduction bool) *MidtransGateway {
	client := snap.Client{}

	// Pilih lingkungan Midtrans.
	environment := midtrans.Sandbox
	if isProduction {
		environment = midtrans.Production
	}

	// Inisialisasi client menggunakan Server Key.
	client.New(serverKey, environment)

	return &MidtransGateway{
		client: client,
	}
}

// CreateTransaction membuat transaksi dan mengembalikan URL pembayaran.
func (g *MidtransGateway) CreateTransaction(ctx context.Context, req usecase.PaymentRequest) (string, error) {

	if req.GrossAmount <= 0 {
		return "", errors.New("jumlah pembayaran tidak valid")
	}

	// Membuat ID transaksi dengan format ORD-{id}.
	orderID := fmt.Sprintf("ORD-%d", req.OrderId)

	// Menyiapkan data transaksi untuk Midtrans.
	snapRequest := &snap.Request{
		TransactionDetails: midtrans.TransactionDetails{
			OrderID:  orderID,
			GrossAmt: req.GrossAmount,
		},

		CustomerDetail: &midtrans.CustomerDetails{
			FName: req.CustomerName,
			Phone: req.CustomerPhone,
		},

		CreditCard: &snap.CreditCardDetails{
			Secure: true,
		},

		Callbacks: &snap.Callbacks{
			Finish: os.Getenv("FRONTEND_URL"),
		},
	}

	// Meneruskan context agar request mengikuti context dari aplikasi.
	g.client.Options.SetContext(ctx)

	// Meminta Midtrans membuat URL pembayaran.
	paymentURL, err := g.client.CreateTransactionUrl(snapRequest)
	if err != nil {
		return "", fmt.Errorf("gagal membuat transaksi Midtrans: %w", err)
	}

	return paymentURL, nil
}
