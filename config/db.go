package config

import (
    "database/sql"
    "log"
    "net"
    "net/url"
    "os"
    "time"
)

func InitDB() *sql.DB {
    host := os.Getenv("DB_HOST")
    port := os.Getenv("DB_PORT")
    user := os.Getenv("DB_USER")
    password := os.Getenv("DB_PASSWORD")
    dbName := os.Getenv("DB_NAME")
    sslMode := os.Getenv("DB_SSLMODE")

    if host == "" {
        host = "localhost"
    }
    if port == "" {
        port = "5432"
    }
    if user == "" {
        user = "postgres"
    }
    if dbName == "" {
        dbName = "toko_beras"
    }
    if sslMode == "" {
        sslMode = "disable"
    }

    if password == "" {
        log.Fatal("DB_PASSWORD belum diatur")
    }

    dsn := url.URL{
        Scheme: "postgres",
        User:   url.UserPassword(user, password),
        Host:   net.JoinHostPort(host, port),
        Path:   dbName,
    }

    query := url.Values{}
    query.Set("sslmode", sslMode)
    dsn.RawQuery = query.Encode()

    db, err := sql.Open("postgres", dsn.String())
    if err != nil {
        log.Fatalf("error init db: %v", err)
    }

    if err = db.Ping(); err != nil {
        log.Fatalf("tidak bisa konek ke database: %v", err)
    }

    db.SetMaxIdleConns(10)
    db.SetMaxOpenConns(100)
    db.SetConnMaxIdleTime(5 * time.Minute)
    db.SetConnMaxLifetime(60 * time.Minute)

    return db
}