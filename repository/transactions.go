package repository

import (
	"context"
	"database/sql"
	"errors"

	"github.com/toko-beras/entity"
)

// ---------- Transaction lewat context ----------
// Semua method repository memakai r.conn(ctx): di dalam WithTransaction
// otomatis memakai tx, di luar itu memakai r.db biasa.

type txKey struct{}

type DBTX interface {
	ExecContext(ctx context.Context, query string, args ...any) (sql.Result, error)
	QueryContext(ctx context.Context, query string, args ...any) (*sql.Rows, error)
	QueryRowContext(ctx context.Context, query string, args ...any) *sql.Row
}

func (r *repository) conn(ctx context.Context) DBTX {
	if tx, ok := ctx.Value(txKey{}).(*sql.Tx); ok {
		return tx
	}
	return r.db
}

func (r *repository) WithTransaction(ctx context.Context, fn func(ctx context.Context) error) error {
	if _, ok := ctx.Value(txKey{}).(*sql.Tx); ok {
		return fn(ctx) // sudah di dalam transaction
	}
	tx, err := r.db.BeginTx(ctx, nil)
	if err != nil {
		return err
	}
	defer tx.Rollback() // tidak berdampak setelah Commit

	if err := fn(context.WithValue(ctx, txKey{}, tx)); err != nil {
		return err
	}
	return tx.Commit()
}

// ---------- Stok produk ----------

// GetProductForUpdate mengunci baris produk sampai transaction selesai.
func (r *repository) GetProductForUpdate(ctx context.Context, id int64) (*entity.Product, error) {
	var p entity.Product
	err := r.conn(ctx).QueryRowContext(ctx,
		`SELECT id, name, price, stock FROM products WHERE id = $1 FOR UPDATE`, id).
		Scan(&p.Id, &p.Name, &p.Price, &p.Stock)
	if err != nil {
		return nil, err // sql.ErrNoRows ditangani di usecase
	}
	return &p, nil
}

func (r *repository) DecreaseStock(ctx context.Context, productId int64, qty float64) error {
	res, err := r.conn(ctx).ExecContext(ctx,
		`UPDATE products SET stock = stock - $2 WHERE id = $1 AND stock >= $2`, productId, qty)
	if err != nil {
		return err
	}
	if n, _ := res.RowsAffected(); n == 0 {
		return errors.New("stok tidak cukup")
	}
	return nil
}

func (r *repository) IncreaseStock(ctx context.Context, productId int64, qty float64) error {
	_, err := r.conn(ctx).ExecContext(ctx,
		`UPDATE products SET stock = stock + $2 WHERE id = $1`, productId, qty)
	return err
}