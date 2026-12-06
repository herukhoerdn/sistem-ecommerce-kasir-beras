package entity

type CartItem struct {
	Id         int64   `db:"id"`
	CartId     int64   `db:"cart_id"`
	ProductId  int64   `db:"product_id"`
	Quantity   float64 `db:"quantity"`
	PriceAtAdd float64 `db:"price_at_add"`
}
