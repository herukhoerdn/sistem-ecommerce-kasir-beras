package handler

import (
	"net/http"

	"github.com/gorilla/mux"
	"github.com/toko-beras/usecase"
)

type Config struct {
	JWTSecret            string
	MidtransServerKey    string
	MidtransSignatureKey string
	AssetsDir            string
}

type handler struct {
	uc  usecase.Usecase
	cfg Config
}

func InitRoute(r *mux.Router, uc usecase.Usecase, cfg Config) {
	h := handler{uc: uc, cfg: cfg}

	api := r.PathPrefix("/api").Subrouter()

	// Publik (pelanggan)
	api.HandleFunc("/products", h.GetProductsHandler).Methods("GET")
	api.HandleFunc("/products/{slug}", h.GetProductBySlugHandler).Methods("GET")

	// api.HandleFunc("/orders", h.CreateOrderHandler).Methods("POST")
	api.HandleFunc("/orders/{id:[0-9]+}", h.GetOrderHandler).Methods("GET")
	api.HandleFunc("/orders/{id:[0-9]+}/items", h.GetOrderItemsHandler).Methods("GET")

	// Webhook Midtrans
	// Publik karena dipanggil oleh server Midtrans.
	api.HandleFunc("/payments/midtrans/notifications", h.MidtransNotificationHandler).Methods("POST")

	//  Autentikasi
	api.HandleFunc("/register", h.RegisterHandler).Methods("POST")
	api.HandleFunc("/login", h.LoginHandler).Methods("POST")

	//Admin (wajib JWT dengan role admin)
	// Admin: hanya role admin
	admin := api.PathPrefix("/admin").Subrouter()
	admin.Use(h.roleAuth("admin"))

	admin.HandleFunc("/orders", h.ListOrdersHandler).Methods("GET")
	admin.HandleFunc("/orders/{id:[0-9]+}/status", h.UpdateOrderStatusHandler).Methods("PUT")
	admin.HandleFunc("/notifications", h.GetNotificationsHandler).Methods("GET")
	admin.HandleFunc("/notifications/{id:[0-9]+}/read", h.MarkNotificationReadHandler).Methods("PUT")

	// Kasir: role cashier dan admin
	cashier := api.PathPrefix("/cashier").Subrouter()
	cashier.Use(h.roleAuth("cashier", "admin"))
	// Endpoint POS akan ditambahkan setelah handler POS dibuat.

	admin.HandleFunc("/orders", h.ListOrdersHandler).Methods("GET")
	admin.HandleFunc("/orders/{id:[0-9]+}/status", h.UpdateOrderStatusHandler).Methods("PUT")

	// Manajemen produk dan kategori
	// Aktifkan setelah handler terkait dibuat.
	admin.HandleFunc("/products", h.CreateProductHandler).Methods("POST")
	admin.HandleFunc("/products/{id:[0-9]+}", h.UpdateProductHandler).Methods("PATCH")
	admin.HandleFunc("/products/{id:[0-9]+}", h.DeleteProductHandler).Methods("DELETE")
	admin.HandleFunc("/products/{id:[0-9]+}/stock", h.UpdateStockHandler).Methods("PUT")
	api.HandleFunc("/categories", h.GetCategoriesHandler).Methods("GET")
	admin.HandleFunc("/categories", h.CreateCategoryHandler).Methods("POST")
	admin.HandleFunc("/categories/{id:[0-9]+}", h.UpdateCategoryHandler).Methods("PUT")
	admin.HandleFunc("/categories/{id:[0-9]+}", h.DeleteCategoryHandler).Methods("DELETE")

	// Static file untuk gambar produk
	r.PathPrefix("/uploads/").Handler(http.StripPrefix("/uploads/", http.FileServer(http.Dir("./uploads"))))
	// Frontend
	r.PathPrefix("/").Handler(http.FileServer(http.Dir(cfg.AssetsDir)))

	// Middleware CORS
	r.Use(corsMiddleware)
	// Kasir: role cashier dan admin
	cashier.HandleFunc("/transactions", h.CreatePOSOrder).Methods("POST")
	admin.HandleFunc("/products/upload-image", h.UploadProductImageHandler).Methods("POST")

	// Pelanggan: wajib JWT dengan role customer
	customer := api.PathPrefix("/customer").Subrouter()
	customer.Use(h.roleAuth("customer"))
	customer.HandleFunc("/orders/my", h.ListMyOrdersHandler).Methods("GET")
	customer.HandleFunc("/orders/{id:[0-9]+}/confirm-received", h.ConfirmOrderReceivedHandler).Methods("POST")
	customer.HandleFunc("/orders", h.CreateOrderHandler).Methods("POST")
}
