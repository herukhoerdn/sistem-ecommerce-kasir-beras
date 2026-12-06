
package handler

import (
	"net/http"
	"strings"
)

type updateOrderStatusRequest struct {
	Status string `json:"status"`
}

func (h *handler) ListOrdersHandler(w http.ResponseWriter,r *http.Request) {
	status := strings.TrimSpace(r.URL.Query().Get("status"))

	orders, err := h.uc.ListOrders(r.Context(), status)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, emptyIfNil(orders))
}

func (h *handler) UpdateOrderStatusHandler(w http.ResponseWriter,r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	var req updateOrderStatusRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	req.Status = strings.TrimSpace(req.Status)
	if req.Status == "" {
		writeBadRequest(w, "status wajib diisi")
		return
	}

	if err := h.uc.UpdateOrderStatus(r.Context(), id, req.Status); err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "status pesanan berhasil diperbarui",
	})
}

func (h *handler) GetNotificationsHandler(w http.ResponseWriter,r *http.Request) {
	unread := r.URL.Query().Get("unread") == "true"

	notifications, err := h.uc.GetNotifications(r.Context(), unread)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, emptyIfNil(notifications))
}

func (h *handler) MarkNotificationReadHandler(w http.ResponseWriter,r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	if err := h.uc.MarkNotificationRead(r.Context(), id); err != nil {
		writeError(w, err)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
