package entity

import "time"

type Notification struct {
	Id        int64
	OrderId   int64
	Message   string
	IsRead    bool
	CreatedAt time.Time
}
