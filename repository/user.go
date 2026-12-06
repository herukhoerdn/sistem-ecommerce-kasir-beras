package repository

import (
	"context"
	"database/sql"

	"github.com/toko-beras/entity"
)

func (r *repository) InsertUser(ctx context.Context, user entity.User) (int64, error) {
	query := `INSERT INTO users (name, email, password, address, role)
		VALUES ($1,$2,$3,$4,$5) RETURNING id`

	err := r.conn(ctx).QueryRowContext(ctx, query,
		user.Name,
		user.Email,
		user.Password,
		user.Address,
		user.Role,
	).Scan(&user.Id)

	if err != nil {
		return 0, err
	}
	return user.Id, nil
}

func (r *repository) GetUserByEmail(ctx context.Context, email string) (*entity.User, error) {
	var user entity.User

	query := `SELECT id, name, email, password, address, created_at, role FROM users WHERE email = $1`

	err := r.conn(ctx).QueryRowContext(ctx, query, email).Scan(
		&user.Id,
		&user.Name,
		&user.Email,
		&user.Password,
		&user.Address,
		&user.CreatedAt,
		&user.Role,
	)
	if err != nil {
		return nil, err
	}

	return &user, nil
}

func (r *repository) GetUserByID(ctx context.Context, id int64) (*entity.User, error) {
	var user entity.User

	query := `SELECT id, name, email, password, address, created_at, role FROM users WHERE id = $1`

	err := r.conn(ctx).QueryRowContext(ctx, query, id).Scan(
		&user.Id,
		&user.Name,
		&user.Email,
		&user.Password,
		&user.Address,
		&user.CreatedAt,
		&user.Role,
	)
	if err != nil {
		return nil, err
	}

	return &user, nil
}

func (r *repository) UpdateUser(ctx context.Context, user entity.User) error {
	query := `UPDATE users SET name = $2,address = $3 WHERE id = $1`
	result, err := r.conn(ctx).ExecContext(ctx, query,
		user.Id,
		user.Name,
		user.Address,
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
