package handler

import (
	"context"
	"errors"
	"net/http"
	"strings"

	"github.com/golang-jwt/jwt/v5"
	"github.com/gorilla/mux"
)

type contextKey string

const userIDContextKey contextKey = "user_id"

func writeAuthError(w http.ResponseWriter, status int, msg string) {
	writeJSON(w, status, map[string]string{"error": msg})
}

// ambil token dari header "Authorization: Bearer <token>"
func extractBearerToken(r *http.Request) (string, bool) {
	parts := strings.SplitN(r.Header.Get("Authorization"), " ", 2)
	if len(parts) != 2 || parts[0] != "Bearer" || parts[1] == "" {
		return "", false
	}
	return parts[1], true
}

func (h *handler) parseToken(tokenString string) (jwt.MapClaims, error) {
	token, err := jwt.Parse(tokenString, func(t *jwt.Token) (interface{}, error) {
		if t.Method != jwt.SigningMethodHS256 {
			return nil, jwt.ErrSignatureInvalid
		}
		return []byte(h.cfg.JWTSecret), nil
	})
	if err != nil || !token.Valid {
		return nil, errors.New("token tidak valid")
	}

	claims, ok := token.Claims.(jwt.MapClaims)
	if !ok {
		return nil, errors.New("claims tidak valid")
	}
	return claims, nil
}

// cek apakah role termasuk yang diizinkan
func hasRole(role string, allowedRoles []string) bool {
	for _, allowed := range allowedRoles {
		if role == allowed {
			return true
		}
	}
	return false
}

// Middleware utama yang digunakan untuk memeriksa role pengguna. Middleware ini memeriksa token JWT, mengekstrak role, dan memeriksa apakah role tersebut termasuk daftar diizinkan
// type Middleware func(http.Handler) http.Handler
type Middleware = mux.MiddlewareFunc

func (h *handler) roleAuth(allowedRoles ...string) Middleware {
	return func(next http.Handler) http.Handler {
		return http.HandlerFunc(func(w http.ResponseWriter, r *http.Request) {
			userID, ok := h.authenticate(w, r, allowedRoles)
			if !ok {
				return
			}

			ctx := context.WithValue(r.Context(), userIDContextKey, userID)
			next.ServeHTTP(w, r.WithContext(ctx))
		})
	}
}
func (h *handler) authenticate(w http.ResponseWriter, r *http.Request, allowedRoles []string) (int64, bool) {
	if h.cfg.JWTSecret == "" {
		writeAuthError(w, http.StatusInternalServerError, "konfigurasi server belum lengkap")
		return 0, false
	}

	tokenString, ok := extractBearerToken(r)
	if !ok {
		writeAuthError(w, http.StatusUnauthorized, "token tidak ditemukan")
		return 0, false
	}

	claims, err := h.parseToken(tokenString)
	if err != nil {
		writeAuthError(w, http.StatusUnauthorized, "token tidak valid atau sudah kedaluwarsa")
		return 0, false
	}

	role, ok := claims["role"].(string)
	if !ok || !hasRole(role, allowedRoles) {
		writeAuthError(w, http.StatusForbidden, "akses ditolak")
		return 0, false
	}

	sub, ok := claims["sub"].(float64)
	if !ok || sub <= 0 {
		writeAuthError(w, http.StatusUnauthorized, "identitas pengguna tidak valid")
		return 0, false
	}

	return int64(sub), true
}
