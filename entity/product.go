package entity

import (
	"database/sql"
	"time"
)

type Product struct {
	Id                int64         `db:"id"`
	Name              string        `db:"name"`
	Slug              string        `db:"slug"`
	Description       string        `db:"description"`
	ImageURL          string        `db:"image_url"`
	ProductionProcess string        `db:"production_process"`
	Price             float64       `db:"price"`
	Stock             float64           `db:"stock"`
	CategoryId        sql.NullInt64 `db:"category_id"`
	SearchVector      string        `db:"search_vector"`
	CreatedAt         time.Time     `db:"created_at"`
	Unit              string        `db:"unit"`
}
