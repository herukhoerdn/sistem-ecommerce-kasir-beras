// ini bukan dari representasi tabel database tapi untuk representasi input/kondisi pencarian — isinya dari kata kunci yang diketik user di kotak search
package entity

import "database/sql"

type ProductSearchParams struct {
	Query      string
	CategoryID sql.NullInt64
	Limit      int64
	Offset     int64
}
