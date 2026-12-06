package config

import (
	"database/sql"
	"log"
	"testing"

	_ "github.com/lib/pq"
)

func TestOpenConnectionDb(t *testing.T) {
	dsn := "postgres://pqgo:password@localhost/pqgo?sslmode=disable"
	db, err := sql.Open("postgres", dsn)
	if err != nil {
		log.Fatal(err)
	}
	defer db.Close()
}
