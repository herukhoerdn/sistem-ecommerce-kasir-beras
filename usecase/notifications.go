
package usecase

import (
	"context"
	"database/sql"
	"errors"

	"github.com/toko-beras/entity"
)

// GetNotifications mengambil notifikasi dengan batas 50 data.
func (u *usecase) GetNotifications(ctx context.Context,onlyUnread bool) ([]entity.Notification, error) {

	return u.repo.GetNotifications(ctx, onlyUnread, 50)
}

// MarkNotificationRead menandai notifikasi sudah dibaca.
func (u *usecase) MarkNotificationRead(ctx context.Context,id int64) error {

	if id <= 0 {
		return ErrInvalidNotificationID
	}

	err := u.repo.MarkNotificationRead(ctx, id)

	if errors.Is(err, sql.ErrNoRows) {
		return ErrNotificationNotFound
	}

	return err
}
