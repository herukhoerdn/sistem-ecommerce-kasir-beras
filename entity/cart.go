package entity

import "time"

type Cart struct {
	Id        int64     `db:"id"`
	UserId    int64     `db:"user_id"`
	CreatedAt time.Time `db:"created_at"`
}
