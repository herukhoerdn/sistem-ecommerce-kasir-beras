package config

import (
	"database/sql"
	"log"
	"time"
)

func InitDB() *sql.DB {
	dsn := "postgres://postgres:heru12345@localhost:5432/toko_beras?sslmode=disable"
	db, err := sql.Open("postgres", dsn) // dsn == destination
	if err != nil {
		log.Fatalf("error init db: %v\n", err)
	}
	// Tes koneksi
	if err = db.Ping(); err != nil {
		log.Fatalf("tidak bisa konek ke database: %v\n", err)
	}

	db.SetMaxIdleConns(10)
	db.SetMaxOpenConns(100)
	db.SetConnMaxIdleTime(5 * time.Minute)
	db.SetConnMaxLifetime(60 * time.Minute)

	return db
}
