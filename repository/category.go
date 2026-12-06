package repository

import (
	"context"
	"database/sql"

	"github.com/toko-beras/entity"
)

func (r *repository) InsertCategory(ctx context.Context, category entity.Category) (int64, error) {

	query := `INSERT INTO categories (name) VALUES ($1) RETURNING id`

	var categoryID int64

	err := r.conn(ctx).QueryRowContext(ctx,query,category.Name).Scan(&categoryID)

	if err != nil {
		return 0, err
	}

	return categoryID, nil
}
func (r *repository) GetCategories(ctx context.Context) ([]entity.Category, error) {

	query := `SELECT id, name FROM categories ORDER BY id`

	rows, err := r.conn(ctx).QueryContext(ctx, query)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var categoryItems []entity.Category

	for rows.Next() {
		var category entity.Category

		if err := rows.Scan(
			&category.Id,
			&category.Name,
		); err != nil {
			return nil, err
		}

		categoryItems = append(categoryItems, category)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return categoryItems, nil
}

// UpdateCategory memperbarui kategori.
func (r *repository) UpdateCategory(ctx context.Context, category entity.Category) error {

	query := `UPDATE categories SET name = $2 WHERE id = $1`

	result, err := r.conn(ctx).ExecContext(
		ctx,
		query,
		category.Id,
		category.Name,
	)
	if err != nil {
		return err
	}

	rows, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rows == 0 {
		return sql.ErrNoRows
	}

	return nil
}

// CountProductsByCategory menghitung produk berdasarkan kategori.
func (r *repository) CountProductsByCategory(ctx context.Context, id int64) (int, error) {

	var count int

	err := r.conn(ctx).QueryRowContext(
		ctx,
		`SELECT COUNT(*) FROM products WHERE category_id = $1`,
		id,
	).Scan(&count)

	return count, err
}

func (r *repository) DeleteCategory(ctx context.Context, id int64) error {

	query := `DELETE FROM categories WHERE id = $1`

	result, err := r.conn(ctx).ExecContext(ctx, query, id)
	if err != nil {
		return err
	}

	rows, err := result.RowsAffected()
	if err != nil {
		return err
	}

	if rows == 0 {
		return sql.ErrNoRows
	}

	return nil
}
