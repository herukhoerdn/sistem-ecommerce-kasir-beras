package entity

import (
	"database/sql"
	"time"
)

type Order struct {
	Id              int64           `db:"id"`
	UserId          sql.NullInt64           `db:"user_id"`
	Status          string          `db:"status"`
	ShippingAddress sql.NullString  `db:"shipping_address"`
	PaymentMethod   string          `db:"payment_method"`
	TotalPrice      float64         `db:"total_price"`
	CreatedAt       time.Time       `db:"created_at"`
	CashierId       sql.NullInt64   `db:"cashier_id"`
	AmountPaid      sql.NullFloat64 `db:"amount_paid"`
	ChangeAmount    sql.NullFloat64 `db:"change_amount"`
	CustomerName    sql.NullString  `db:"customer_name"`
	CustomerPhone   sql.NullString  `db:"customer_phone"`
	PaymentUrl      sql.NullString  `db:"payment_url"`
	PaidAt          sql.NullTime    `db:"paid_at"`
}
