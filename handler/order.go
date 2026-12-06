package handler

import (
	"errors"
	"net/http"
	"strconv"

	"github.com/gorilla/mux"
	"github.com/toko-beras/usecase"
)

type createOrderRequest struct {
	CustomerName    string                   `json:"customer_name"`
	CustomerPhone   string                   `json:"customer_phone"`
	ShippingAddress string                   `json:"shipping_address"`
	PaymentMethod   string                   `json:"payment_method"`
	Items           []createOrderItemRequest `json:"items"`
}

type createOrderItemRequest struct {
	ProductId int64   `json:"product_id"`
	Quantity  float64 `json:"quantity"`
}

// POST /api/orders
func (h *handler) CreateOrderHandler(w http.ResponseWriter, r *http.Request) {
	var req createOrderRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	// Konversi item dari request menjadi input usecase.
	items := make([]usecase.OrderItemInput, 0, len(req.Items))

	for _, item := range req.Items {
		items = append(items, usecase.OrderItemInput{
			ProductId: item.ProductId,
			Quantity:  item.Quantity,
		})
	}
	userID, ok := r.Context().Value(userIDContextKey).(int64)
	if !ok || userID <= 0 {
		http.Error(w, "user tidak valid", http.StatusUnauthorized)
		return
	}

	input := usecase.CreateOrderInput{
		UserId:          userID,
		CustomerName:    req.CustomerName,
		CustomerPhone:   req.CustomerPhone,
		ShippingAddress: req.ShippingAddress,
		PaymentMethod:   req.PaymentMethod,
		Items:           items,
	}

	result, err := h.uc.CreateOrder(r.Context(), input)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"order_id":    result.OrderId,
		"total_price": result.TotalPrice,
		"payment_url": result.PaymentURL,
	})
}

// GET /api/orders/{id}
func (h *handler) GetOrderHandler(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	order, err := h.uc.GetOrderByID(r.Context(), id)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, order)
}

// GET /api/orders/{id}/items
func (h *handler) GetOrderItemsHandler(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	items, err := h.uc.GetOrderItems(r.Context(), id)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, emptyIfNil(items))
}

// GET /api/customer/orders/my
func (h *handler) ListMyOrdersHandler(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(userIDContextKey).(int64)
	if !ok || userID <= 0 {
		writeJSON(w, http.StatusUnauthorized, map[string]string{
			"message": "User tidak valid",
		})
		return
	}

	orders, err := h.uc.ListMyOrders(r.Context(), userID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"message": "Gagal mengambil pesanan",
		})
		return
	}

	writeJSON(w, http.StatusOK, orders)
}

// POST /api/customer/orders/{id}/confirm-received
func (h *handler) ConfirmOrderReceivedHandler(w http.ResponseWriter, r *http.Request) {
	userID, ok := r.Context().Value(userIDContextKey).(int64)
	if !ok || userID <= 0 {
		writeJSON(w, http.StatusUnauthorized, map[string]string{
			"message": "User tidak valid",
		})
		return
	}

	id, err := strconv.ParseInt(mux.Vars(r)["id"], 10, 64)
	if err != nil || id <= 0 {
		writeJSON(w, http.StatusBadRequest, map[string]string{
			"message": "ID pesanan tidak valid",
		})
		return
	}

	err = h.uc.ConfirmOrderReceived(r.Context(), id, userID)
	if err != nil {
		if errors.Is(err, usecase.ErrOrderCannotConfirm) {
			writeJSON(w, http.StatusConflict, map[string]string{
				"message": err.Error(),
			})
			return
		}

		writeJSON(w, http.StatusInternalServerError, map[string]string{
			"message": "Gagal mengonfirmasi penerimaan pesanan",
		})
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "Konfirmasi penerimaan pesanan berhasil dikirim",
	})
}
