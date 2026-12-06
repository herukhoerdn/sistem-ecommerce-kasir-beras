package usecase

import (
	"context"
	"errors"

	"github.com/toko-beras/entity"
	"github.com/toko-beras/repository"
)

const (
	RoleCustomer = "customer"
	RoleAdmin    = "admin"
	RoleCashier  = "cashier"
)

var (
	// User
	ErrInvalidUserData    = errors.New("nama, email, password wajib diisi; password 8-72 karakter")
	ErrInvalidEmail       = errors.New("format email tidak valid")
	ErrEmailAlreadyUsed   = errors.New("email sudah digunakan")
	ErrInvalidCredentials = errors.New("email atau password salah")
	ErrInvalidUserID      = errors.New("id user tidak valid")
	ErrUserNotFound       = errors.New("user tidak ditemukan")

	// Category
	ErrInvalidCategoryID   = errors.New("id kategori tidak valid")
	ErrInvalidCategoryName = errors.New("nama kategori tidak valid")
	ErrCategoryNotFound    = errors.New("kategori tidak ditemukan")
	ErrCategoryInUse       = errors.New("kategori masih digunakan oleh produk")

	// Notification
	ErrInvalidNotificationID = errors.New("id notifikasi tidak valid")
	ErrNotificationNotFound  = errors.New("notifikasi tidak ditemukan")
)

type ProductUpdateInput struct {
	Name              *string
	Slug              *string
	Description       *string
	ImageURL          *string
	ProductionProcess *string
	Price             *float64
	Stock             *float64
	CategoryID        *int64
	Unit              *string
}

type usecase struct {
	repo    repository.Repository
	gateway PaymentGateway // adapter Midtrans, dibuat di langkah handler
}
type Usecase interface {
	//User
	Register(ctx context.Context, user entity.User) (int64, error)
	Login(ctx context.Context, email, password string) (*entity.User, error)
	GetUserByID(ctx context.Context, id int64) (*entity.User, error)
	UpdateUser(ctx context.Context, user entity.User) error

	//Category
	InsertCategory(ctx context.Context, category entity.Category) (int64, error)
	GetCategories(ctx context.Context) ([]entity.Category, error)
	UpdateCategory(ctx context.Context, category entity.Category) error
	DeleteCategory(ctx context.Context, id int64) error

	//Product
	InsertProduct(ctx context.Context, product entity.Product) (int64, error)
	GetProducts(ctx context.Context) ([]entity.Product, error)
	GetProductBySlug(ctx context.Context, slug string) (*entity.Product, error)
	SearchProducts(ctx context.Context, params entity.ProductSearchParams) ([]entity.Product, error)
	UpdateProduct(ctx context.Context, product entity.Product) error
	UpdateStock(ctx context.Context, productID int64, stock float64) error
	DeleteProduct(ctx context.Context, id int64) error
	GetProductByID(ctx context.Context, id int64) (entity.Product, error)
	PatchProduct(ctx context.Context, id int64, req ProductUpdateInput) error
	//Order
	CreateOrder(ctx context.Context, in CreateOrderInput) (*CreateOrderResult, error)
	HandlePaymentResult(ctx context.Context, orderID int64, success bool) error
	GetOrderByID(ctx context.Context, id int64) (*entity.Order, error)
	GetOrderItems(ctx context.Context, orderID int64) ([]entity.OrderItem, error)
	ListOrders(ctx context.Context, status string) ([]entity.Order, error)
	UpdateOrderStatus(ctx context.Context, orderID int64, status string) error
	// CreatePOSOrder(ctx context.Context, in CreatePOSOrderInput) (*CreatePOSOrderResult, error)
	CreatePOSOrder(ctx context.Context, cashierID int64, in CreatePOSOrderInput) (*CreatePOSOrderResult, error)
	//Notification
	GetNotifications(ctx context.Context, onlyUnread bool) ([]entity.Notification, error)
	MarkNotificationRead(ctx context.Context, id int64) error
	
	//melihat status pesanan order
	ListMyOrders(ctx context.Context, userID int64) ([]entity.Order, error)
	ConfirmOrderReceived(ctx context.Context, orderID, userID int64) error
}

func NewUsecase(r repository.Repository, gw PaymentGateway) Usecase {
	return &usecase{repo: r, gateway: gw}
}
