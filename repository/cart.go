package repository

import (
	"context"

	"github.com/toko-beras/entity"
)

func (r *repository) InsertCart(ctx context.Context, userID int64) (int64, error) {
    query := `INSERT INTO cart (user_id)
              VALUES ($1)
              RETURNING id`

    var cartID int64

    err := r.conn(ctx).QueryRowContext(ctx, query, userID).Scan(&cartID)
    if err != nil {
        return 0, err
    }

    return cartID, nil

}

func (r *repository) GetCartByUserID(ctx context.Context, userID int64) (*entity.Cart, error) {
	query := `SELECT id, user_id, created_at FROM cart WHERE user_id = $1`

	cart := entity.Cart{}

	err := r.conn(ctx).QueryRowContext(ctx,query,cart).Scan(&cart.Id, &cart.UserId, &cart.CreatedAt)
	if err != nil {
		return nil, err
	}
	return &cart, nil
}

func (r *repository) InsertCartItem(ctx context.Context, item entity.CartItem) (int64, error) {
	query := `INSERT INTO cart_items (cart_id,product_id,quantity,price_at_add) VALUES  ($1,$2,$3,$4) RETURNING id`

	err := r.conn(ctx).QueryRowContext(ctx, query,
		item.CartId,
		item.ProductId,
		item.Quantity,
		item.PriceAtAdd,
	).Scan(&item.Id)
	if err != nil {
		return 0, err
	}
	return item.Id, nil

}


func (r *repository) GetCartItems(ctx context.Context, cartID int64) ([]entity.CartItem, error) {
	query := `SELECT id, cart_id, product_id, quantity, price_at_add FROM cart_items WHERE cart_id = $1`

	rows, err := r.conn(ctx).QueryContext(ctx, query, cartID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var cartItems []entity.CartItem

	for rows.Next() {
		var item entity.CartItem
		if err := rows.Scan(&item.Id, &item.CartId, &item.ProductId, &item.Quantity, &item.PriceAtAdd); err != nil {
			return nil, err
		}
		cartItems = append(cartItems, item)
	}
	if err := rows.Err(); err != nil {
		return nil, err
	}
	return cartItems, nil
}



func (r *repository) DeleteCartItem(ctx context.Context, id int64) error {
	query := `DELETE FROM cart_items WHERE id = $1`

	_, err := r.conn(ctx).ExecContext(ctx, query, id)
	if err != nil {
		return err
	}
	return nil
}
