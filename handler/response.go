package handler

import (
	"encoding/json"
	"errors"
	"log"
	"net/http"
	"strconv"

	"github.com/gorilla/mux"
	"github.com/toko-beras/usecase"
)

func writeJSON(w http.ResponseWriter, status int, v any) {
	w.Header().Set("Content-Type", "application/json; charset=utf-8")
	w.WriteHeader(status)
	if v == nil {
		return
	}
	if err := json.NewEncoder(w).Encode(v); err != nil {
		log.Printf("gagal menulis respons: %v", err)
	}
}

func writeError(w http.ResponseWriter, err error) {
	log.Println("error server:", err)

	switch {
	case errors.Is(err, usecase.ErrInsufficientPayment):
		writeJSON(w, http.StatusBadRequest, map[string]string{
			"error": err.Error(),
		})

	case errors.Is(err, usecase.ErrInsufficientStock):
		writeJSON(w, http.StatusBadRequest, map[string]string{
			"error": err.Error(),
		})

	default:
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "terjadi kesalahan sistem,silahkan coba lagi",
		})
	}
}
func writeBadRequest(w http.ResponseWriter, msg string) {
	writeJSON(w, http.StatusBadRequest, map[string]string{"error": msg})
}

// statusFromError memetakan error usecase ke status HTTP dan pesan untuk pengguna.
// func statusFromError(err error) (int, string) {
// 	switch {
// 	// 400: input tidak valid
// 	case errors.Is(err, usecase.ErrInvalidUserData),
// 		errors.Is(err, usecase.ErrInvalidEmail),
// 		errors.Is(err, usecase.ErrInvalidUserID),
// 		errors.Is(err, usecase.ErrInvalidCategoryID),
// 		errors.Is(err, usecase.ErrInvalidCategoryName),
// 		errors.Is(err, usecase.ErrInvalidNotificationID),
// 		errors.Is(err, usecase.ErrEmptyOrder),
// 		errors.Is(err, usecase.ErrInvalidQuantity),
// 		errors.Is(err, usecase.ErrCustomerDataRequired),
// 		errors.Is(err, usecase.ErrInvalidStatus):
// 		return http.StatusBadRequest, err.Error()

// 	// 401
// 	case errors.Is(err, usecase.ErrInvalidCredentials):
// 		return http.StatusUnauthorized, err.Error()

// 	// 404: data tidak ada
// 	case errors.Is(err, usecase.ErrUserNotFound),
// 		errors.Is(err, usecase.ErrCategoryNotFound),
// 		errors.Is(err, usecase.ErrNotificationNotFound),
// 		errors.Is(err, usecase.ErrOrderNotFound),
// 		errors.Is(err, usecase.ErrProductNotFound):
// 		return http.StatusNotFound, err.Error()

// 	// 409: bertentangan dengan kondisi data saat ini
// 	case errors.Is(err, usecase.ErrEmailAlreadyUsed),
// 		errors.Is(err, usecase.ErrCategoryInUse),
// 		errors.Is(err, usecase.ErrInsufficientStock), // pesan memuat nama produk
// 		errors.Is(err, usecase.ErrInvalidStatusTransition):
// 		return http.StatusConflict, err.Error()

// 	// 502: gateway pembayaran gagal (detail gateway tidak ditampilkan)
// 	case errors.Is(err, usecase.ErrPaymentGateway):
// 		return http.StatusBadGateway, "pembayaran belum dapat dibuat, silakan coba lagi"
// 	}
// 	return http.StatusInternalServerError, "terjadi kesalahan pada server"
// }

// parseID membaca variabel path bertipe angka positif, misalnya /orders/{id}.
func parseID(r *http.Request, name string) (int64, error) {
	id, err := strconv.ParseInt(mux.Vars(r)[name], 10, 64)
	if err != nil || id <= 0 {
		return 0, errors.New("id tidak valid")
	}
	return id, nil
}

func decodeJSON(w http.ResponseWriter, r *http.Request, dst any) error {
	r.Body = http.MaxBytesReader(w, r.Body, 1<<20)
	if err := json.NewDecoder(r.Body).Decode(dst); err != nil {
		return errors.New("format JSON tidak valid")
	}
	return nil
}

func emptyIfNil[T any](s []T) []T {
	if s == nil {
		return []T{}
	}
	return s
}
