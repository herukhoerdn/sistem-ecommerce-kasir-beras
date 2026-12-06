package entity

type OrderItem struct {
	Id           int64   `db:"id"`
	OrderId      int64   `db:"order_id"`
	ProductId    int64   `db:"product_id"`
	Quantity     float64 `db:"quantity"`
	PriceAtOrder float64 `db:"price_at_order"`
}
