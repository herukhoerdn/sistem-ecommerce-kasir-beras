package repository

import (
	"context"
	"database/sql"
	"fmt"

	"github.com/toko-beras/entity"
)

func (r *repository) InsertProduct(ctx context.Context, product entity.Product) (int64, error) {
	query := `INSERT INTO products (name, slug, description, image_url, production_process, price, stock, category_id, unit)
		VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9) RETURNING id`

	err := r.conn(ctx).QueryRowContext(ctx, query,
		product.Name,
		product.Slug,
		product.Description,
		product.ImageURL,
		product.ProductionProcess,
		product.Price,
		product.Stock,
		product.CategoryId,
		product.Unit,
	).Scan(&product.Id)

	if err != nil {
		return 0, err
	}
	return product.Id, nil
}

func (r *repository) GetProducts(ctx context.Context) ([]entity.Product, error) {
	var products []entity.Product

	query := `SELECT id, name, slug, description, image_url, production_process,
		price, stock, category_id, unit, created_at
		FROM products`

	rows, err := r.conn(ctx).QueryContext(ctx, query)
	if err != nil {
		return products, err
	}
	defer rows.Close()

	for rows.Next() {
		var product entity.Product

		if err := rows.Scan(
			&product.Id,
			&product.Name,
			&product.Slug,
			&product.Description,
			&product.ImageURL,
			&product.ProductionProcess,
			&product.Price,
			&product.Stock,
			&product.CategoryId,
			&product.Unit,
			&product.CreatedAt,
		); err != nil {
			return products, err
		}

		products = append(products, product)
	}

	if err := rows.Err(); err != nil {
		return products, err
	}

	return products, nil
}

func (r *repository) GetProductBySlug(ctx context.Context, slug string) (*entity.Product, error) {
	var product entity.Product

	query := `SELECT id, name, slug, description, image_url, production_process,
		price, stock, category_id, unit, created_at
		FROM products WHERE slug = $1`

	err := r.conn(ctx).QueryRowContext(ctx, query, slug).Scan(
		&product.Id,
		&product.Name,
		&product.Slug,
		&product.Description,
		&product.ImageURL,
		&product.ProductionProcess,
		&product.Price,
		&product.Stock,
		&product.CategoryId,
		&product.Unit,
		&product.CreatedAt,
	)
	if err != nil {
		return nil, err
	}

	return &product, nil
}
func (r *repository) GetProductByID(ctx context.Context, id int64) (entity.Product, error) {
	var product entity.Product

	query := ` SELECT id, name, slug, description, image_url, production_process, price, stock, category_id, unit FROM products WHERE id = $1 `

	err := r.conn(ctx).QueryRowContext(ctx, query, id).Scan(
		&product.Id,
		&product.Name,
		&product.Slug,
		&product.Description,
		&product.ImageURL,
		&product.ProductionProcess,
		&product.Price,
		&product.Stock,
		&product.CategoryId,
		&product.Unit,
	)

	if err != nil {
		return entity.Product{}, err
	}

	return product, nil
}

// SearchProducts memakai GIN index via search_vector, bukan ILIKE.
func (r *repository) SearchProducts(ctx context.Context, params entity.ProductSearchParams) ([]entity.Product, error) {
	var products []entity.Product

	query := `SELECT id, name, slug, description, image_url, production_process, price, stock, category_id, unit, created_at
		FROM products WHERE 1=1`

	args := []interface{}{}
	argPos := 1

	// Jika kata kunci tersedia, gunakan pencarian Full Text Search.
	if params.Query != "" {
		query += fmt.Sprintf(" AND search_vector @@ plainto_tsquery('indonesian', $%d)", argPos)
		args = append(args, params.Query)
		argPos++
	}

	// Filter berdasarkan kategori jika category_id tersedia.
	if params.CategoryID.Valid {
		query += fmt.Sprintf(" AND category_id = $%d", argPos)
		args = append(args, params.CategoryID.Int64)
		argPos++
	}

	query += fmt.Sprintf(" ORDER BY price LIMIT $%d OFFSET $%d", argPos, argPos+1)
	args = append(args, params.Limit, params.Offset)

	rows, err := r.conn(ctx).QueryContext(ctx, query, args...)
	if err != nil {
		return products, err
	}
	defer rows.Close()

	for rows.Next() {
		var product entity.Product

		if err := rows.Scan(
			&product.Id,
			&product.Name,
			&product.Slug,
			&product.Description,
			&product.ImageURL,
			&product.ProductionProcess,
			&product.Price,
			&product.Stock,
			&product.CategoryId,
			&product.Unit,
			&product.CreatedAt,
		); err != nil {
			return products, err
		}

		products = append(products, product)
	}

	if err := rows.Err(); err != nil {
		return products, err
	}

	return products, nil
}

func (r *repository) UpdateProduct(ctx context.Context, product entity.Product) error {
	query := `UPDATE products SET name = $2, slug = $3, description = $4, image_url = $5, production_process = $6, price = $7, stock = $8,
		category_id = $9, unit = $10 WHERE id = $1`

	result, err := r.conn(ctx).ExecContext(ctx, query,
		product.Id,
		product.Name,
		product.Slug,
		product.Description,
		product.ImageURL,
		product.ProductionProcess,
		product.Price,
		product.Stock,
		product.CategoryId,
		product.Unit,
	)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return sql.ErrNoRows
	}

	return nil
}

func (r *repository) UpdateStock(ctx context.Context, productID int64, stock float64) error {
	query := "UPDATE products SET stock = $2 WHERE id = $1"
	result, err := r.conn(ctx).ExecContext(ctx, query, productID, stock)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return sql.ErrNoRows
	}

	return nil
}

func (r *repository) DeleteProduct(ctx context.Context, id int64) error {
	query := "DELETE FROM products WHERE id = $1"
	result, err := r.conn(ctx).ExecContext(ctx, query, id)
	if err != nil {
		return err
	}

	rowsAffected, err := result.RowsAffected()
	if err != nil {
		return err
	}
	if rowsAffected == 0 {
		return sql.ErrNoRows
	}

	return nil
}
func (r *repository) IsSlugExists(ctx context.Context, slug string) (bool, error) {
	var exists bool

	err := r.db.QueryRowContext(ctx,
		`SELECT EXISTS(SELECT 1 FROM products WHERE slug = $1)`,
		slug,
	).Scan(&exists)

	return exists, err
}
