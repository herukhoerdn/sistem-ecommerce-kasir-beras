
package repository

import (
	"context"
	"database/sql"

	"github.com/toko-beras/entity"
)

// InsertNotification menambahkan notifikasi.
func (r *repository) InsertNotification(ctx context.Context,orderID int64,message string) error {

	query := `INSERT INTO notifications (order_id, message) VALUES ($1, $2)`

	_, err := r.conn(ctx).ExecContext(
		ctx,
		query,
		orderID,
		message,
	)

	return err
}

// GetNotifications mengambil daftar notifikasi.
func (r *repository) GetNotifications(ctx context.Context,onlyUnread bool,limit int) ([]entity.Notification, error) {

	query := `SELECT id, order_id, message, is_read, created_at FROM notifications`

	if onlyUnread {
		query += ` WHERE is_read = FALSE`
	}

	query += ` ORDER BY created_at DESC LIMIT $1`

	rows, err := r.conn(ctx).QueryContext(ctx, query, limit)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []entity.Notification

	for rows.Next() {
		var notification entity.Notification

		err := rows.Scan(
			&notification.Id,
			&notification.OrderId,
			&notification.Message,
			&notification.IsRead,
			&notification.CreatedAt,
		)
		if err != nil {
			return nil, err
		}

		list = append(list, notification)
	}

	if err := rows.Err(); err != nil {
		return nil, err
	}

	return list, nil
}

// MarkNotificationRead menandai notifikasi sudah dibaca.
func (r *repository) MarkNotificationRead(ctx context.Context,id int64) error {

	query := `UPDATE notifications SET is_read = TRUE WHERE id = $1`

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
