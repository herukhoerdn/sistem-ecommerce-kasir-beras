package handler

import (
	"net/http"
	"strings"

	"github.com/toko-beras/usecase"
)

type createPOSOrderRequest struct {
	CustomerName  string                   `json:"customer_name"`
	CustomerPhone string                   `json:"customer_phone"`
	AmountPaid    float64                  `json:"amount_paid"`
	Items         []createOrderItemRequest `json:"items"`
}

func (h *handler) CreatePOSOrder(w http.ResponseWriter, r *http.Request) {
	var req createPOSOrderRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	// ID kasir diambil dari JWT melalui context.
	cashierID, ok := r.Context().Value(userIDContextKey).(int64)
	if !ok || cashierID <= 0 {
		writeJSON(w, http.StatusUnauthorized, map[string]string{
			"error": "identitas kasir tidak valid",
		})
		return
	}

	items := make([]usecase.OrderItemInput, 0, len(req.Items))

	for _, item := range req.Items {
		items = append(items, usecase.OrderItemInput{
			ProductId: item.ProductId,
			Quantity:  item.Quantity,
		})
	}

	input := usecase.CreatePOSOrderInput{
		CustomerName:  req.CustomerName,
		CustomerPhone: strings.TrimSpace(req.CustomerPhone),
		AmountPaid:    req.AmountPaid,
		Items:         items,
	}

	result, err := h.uc.CreatePOSOrder(r.Context(), cashierID, input)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusCreated, result)
}
