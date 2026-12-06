package handler

import (
	"crypto/sha512"
	"crypto/subtle"
	"encoding/hex"
	"log"
	"net/http"
	"strconv"
	"strings"
)

type midtransNotification struct {
	OrderId           string `json:"order_id"`
	StatusCode        string `json:"status_code"`
	GrossAmount       string `json:"gross_amount"`
	SignatureKey      string `json:"signature_key"`
	TransactionStatus string `json:"transaction_status"`
	FraudStatus       string `json:"fraud_status"`
}

func (h *handler) MidtransNotificationHandler(w http.ResponseWriter, r *http.Request) {
	var notification midtransNotification

	if err := decodeJSON(w, r, &notification); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	serverKey := strings.TrimSpace(h.cfg.MidtransSignatureKey)
	if serverKey == "" {
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "konfigurasi pembayaran belum lengkap",
		})
		return
	}

	orderIDText := strings.TrimSpace(notification.OrderId)
	statusCode := strings.TrimSpace(notification.StatusCode)
	grossAmountText := strings.TrimSpace(notification.GrossAmount)
	receivedSignature := strings.ToLower(strings.TrimSpace(notification.SignatureKey))

	rawSignature := orderIDText + statusCode + grossAmountText + serverKey
	hash := sha512.Sum512([]byte(rawSignature))
	expectedSignature := hex.EncodeToString(hash[:])

	signatureValid := subtle.ConstantTimeCompare([]byte(receivedSignature), []byte(expectedSignature)) == 1

	log.Printf("Order ID: %q", orderIDText)
	log.Printf("Status Code: %q", statusCode)
	log.Printf("Signature valid: %t", signatureValid)

	if !signatureValid {
		writeJSON(w, http.StatusForbidden, map[string]string{
			"error": "signature tidak valid",
		})
		return
	}

	if !strings.HasPrefix(orderIDText, "ORD-") {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ignored"})
		return
	}

	orderID, err := strconv.ParseInt(strings.TrimPrefix(orderIDText, "ORD-"), 10, 64)
	if err != nil || orderID <= 0 {
		writeJSON(w, http.StatusOK, map[string]string{"status": "ignored"})
		return
	}

	// order, err := h.uc.GetOrderByID(r.Context(), orderID)
	// if err != nil {
	// 	writeJSON(w, http.StatusInternalServerError, map[string]string{
	// 		"error": "gagal memeriksa pesanan",
	// 	})
	// 	return
	// }
	order, err := h.uc.GetOrderByID(r.Context(), orderID)
	if err != nil {
		log.Printf("Webhook GetOrderByID error: %v", err)

		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "gagal memeriksa pesanan",
		})
		return
	}

	amount, err := strconv.ParseFloat(grossAmountText, 64)
	if err != nil || amount != order.TotalPrice {
		writeJSON(w, http.StatusForbidden, map[string]string{
			"error": "nominal pembayaran tidak sesuai",
		})
		return
	}

	var success bool

	switch notification.TransactionStatus {
	case "settlement":
		success = statusCode == "200" &&
			(notification.FraudStatus == "" || notification.FraudStatus == "accept")
	case "capture":
		success = statusCode == "200" && notification.FraudStatus == "accept"
	case "expire", "cancel", "deny":
		success = false
	default:
		writeJSON(w, http.StatusOK, map[string]string{"status": "ignored"})
		return
	}

	// if err := h.uc.HandlePaymentResult(r.Context(), orderID, success); err != nil {
	// 	writeJSON(w, http.StatusInternalServerError, map[string]string{
	// 		"error": "gagal memproses notifikasi pembayaran",
	// 	})
	// 	return
	// }
	if err := h.uc.HandlePaymentResult(r.Context(), orderID, success); err != nil {
		log.Printf("Webhook HandlePaymentResult error: %v", err)

		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"error": "gagal memproses notifikasi pembayaran",
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{"status": "ok"})
}

// func (h *handler) MidtransNotificationHandler(w http.ResponseWriter, r *http.Request) {
// 	var notification midtransNotification

// 	if err := decodeJSON(w, r, &notification); err != nil {
// 		writeBadRequest(w, err.Error())
// 		return
// 	}
// 	if h.cfg.MidtransServerKey == "" {
// 		writeJSON(w, http.StatusInternalServerError, map[string]string{
// 			"error": "konfigurasi pembayaran belum lengkap",
// 		})
// 		return
// 	}
// 	serverKey := strings.TrimSpace(h.cfg.MidtransServerKey)

// 	rawSignature := notification.OrderId +
// 		notification.StatusCode +
// 		notification.GrossAmount +
// 		serverKey
// 	hash := sha512.Sum512([]byte(rawSignature))
// 	log.Printf(
// 		"Server Key prefix: %s",
// 		serverKey[:14],
// 	)
// 	expectedSignature := hex.EncodeToString(hash[:])

// 	log.Printf("Order ID: %s", notification.OrderId)
// 	log.Printf("Status Code: %s", notification.StatusCode)
// 	log.Printf("Gross Amount: %s", notification.GrossAmount)
// 	log.Printf("Server Key tersedia: %t", h.cfg.MidtransServerKey != "")
// 	log.Printf("Panjang Server Key: %d", len(h.cfg.MidtransServerKey))
// 	log.Printf("Panjang Signature diterima: %d", len(notification.SignatureKey))
// 	log.Printf("Panjang Signature dihitung: %d", len(expectedSignature))

// 	signatureValid := subtle.ConstantTimeCompare(
// 		[]byte(strings.ToLower(notification.SignatureKey)),
// 		[]byte(expectedSignature),
// 	) == 1

// 	log.Printf("Signature valid: %t", signatureValid)

// 	if !signatureValid {
// 		writeJSON(w, http.StatusForbidden, map[string]string{
// 			"error": "signature tidak valid",
// 		})
// 		return
// 	}
// 	if subtle.ConstantTimeCompare(
// 		[]byte(strings.ToLower(notification.SignatureKey)),
// 		[]byte(expectedSignature),
// 	) != 1 {
// 		writeJSON(w, http.StatusForbidden, map[string]string{
// 			"error": "signature tidak valid",
// 		})
// 		return
// 	}

// 	if !strings.HasPrefix(notification.OrderId, "ORD-") {
// 		writeJSON(w, http.StatusOK, map[string]string{
// 			"status": "ignored",
// 		})
// 		return
// 	}

// 	orderIDText := strings.TrimPrefix(notification.OrderId, "ORD-")
// 	orderID, err := strconv.ParseInt(orderIDText, 10, 64)

// 	if err != nil || orderID <= 0 {
// 		writeJSON(w, http.StatusOK, map[string]string{
// 			"status": "ignored",
// 		})
// 		return
// 	}

// 	order, err := h.uc.GetOrderByID(r.Context(), orderID)
// 	if err != nil {
// 		writeJSON(w, http.StatusInternalServerError, map[string]string{
// 			"error": "gagal memeriksa pesanan",
// 		})
// 		return
// 	}
// 	grossAmount, err := strconv.ParseFloat(notification.GrossAmount, 64)
// 	if err != nil || grossAmount != order.TotalPrice {
// 		writeJSON(w, http.StatusForbidden, map[string]string{
// 			"error": "nominal pembayaran tidak sesuai",
// 		})
// 		return
// 	}

// 	var success bool

// 	switch notification.TransactionStatus {
// 	case "settlement":
// 		if notification.StatusCode == "200" &&
// 			(notification.FraudStatus == "" || notification.FraudStatus == "accept") {
// 			success = true
// 		} else {
// 			writeJSON(w, http.StatusOK, map[string]string{
// 				"status": "ignored",
// 			})
// 			return
// 		}

// 	case "capture":
// 		if notification.StatusCode == "200" &&
// 			notification.FraudStatus == "accept" {
// 			success = true
// 		} else {
// 			writeJSON(w, http.StatusOK, map[string]string{
// 				"status": "ignored",
// 			})
// 			return
// 		}

// 	case "expire", "cancel", "deny":
// 		success = false

// 	default:
// 		writeJSON(w, http.StatusOK, map[string]string{
// 			"status": "ignored",
// 		})
// 		return
// 	}

// 	// Teruskan hasil pembayaran ke usecase.
// 	if err := h.uc.HandlePaymentResult(r.Context(), orderID, success); err != nil {
// 		// HTTP 500 agar Midtrans
// 		writeJSON(w, http.StatusInternalServerError, map[string]string{
// 			"error": "gagal memproses notifikasi pembayaran",
// 		})
// 		return
// 	}

// 	writeJSON(w, http.StatusOK, map[string]string{
// 		"status": "ok",
// 	})
// }

// Memastikan format order ID yang dihasilkan sesuai pola ORD-{id}.
// func isValidOrderID(orderID string) bool {
// 	if !strings.HasPrefix(orderID, "ORD-") {
// 		return false
// 	}

// 	id := strings.TrimPrefix(orderID, "ORD-")
// 	parsedID, err := strconv.ParseInt(id, 10, 64)

// 	return err == nil && parsedID > 0
// }
