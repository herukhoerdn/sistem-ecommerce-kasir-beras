package repository

import (
	"context"
	"database/sql"

	"github.com/toko-beras/entity"
)

type repository struct {
	db *sql.DB
}

type Repository interface {
	// User
	InsertUser(ctx context.Context, user entity.User) (int64, error)
	GetUserByEmail(ctx context.Context, email string) (*entity.User, error)
	GetUserByID(ctx context.Context, id int64) (*entity.User, error)
	UpdateUser(ctx context.Context, user entity.User) error

	// Category
	InsertCategory(ctx context.Context, category entity.Category) (int64, error)
	GetCategories(ctx context.Context) ([]entity.Category, error)
	UpdateCategory(ctx context.Context, category entity.Category) error
	DeleteCategory(ctx context.Context, id int64) error

	// Product
	InsertProduct(ctx context.Context, product entity.Product) (int64, error)
	GetProductBySlug(ctx context.Context, slug string) (*entity.Product, error)
	SearchProducts(ctx context.Context, params entity.ProductSearchParams) ([]entity.Product, error)
	UpdateProduct(ctx context.Context, product entity.Product) error
	UpdateStock(ctx context.Context, productID int64, stock float64) error
	DeleteProduct(ctx context.Context, id int64) error
	GetProducts(ctx context.Context) ([]entity.Product, error)
	GetProductByID(ctx context.Context, id int64) (entity.Product, error)
	// Cart
	InsertCart(ctx context.Context, userID int64) (int64, error)
	GetCartByUserID(ctx context.Context, userID int64) (*entity.Cart, error)
	InsertCartItem(ctx context.Context, item entity.CartItem) (int64, error)
	GetCartItems(ctx context.Context, cartID int64) ([]entity.CartItem, error)
	DeleteCartItem(ctx context.Context, id int64) error

	// Order
	InsertOrder(ctx context.Context, order entity.Order) (int64, error)
	GetOrderByID(ctx context.Context, id int64) (*entity.Order, error)
	UpdateOrderStatusIf(ctx context.Context, id int64, from, to string) (bool, error)
	InsertOrderItem(ctx context.Context, item entity.OrderItem) (int64, error)
	GetOrderItems(ctx context.Context, orderID int64) ([]entity.OrderItem, error)
	ListOrders(ctx context.Context, status string) ([]entity.Order, error)
	MarkOrderPaid(ctx context.Context, id int64) (bool, error)
	SetPaymentURL(ctx context.Context, id int64, url string) error
	//Melihat status pesanan order
	ListOrdersByUserID(ctx context.Context, userID int64) ([]entity.Order, error)
	ConfirmOrderReceived(ctx context.Context, orderID, userID int64) (bool, error)

	// Notifications
	InsertNotification(ctx context.Context, orderId int64, message string) error
	GetNotifications(ctx context.Context, onlyUnread bool, limit int) ([]entity.Notification, error)
	MarkNotificationRead(ctx context.Context, id int64) error

	// Transaction
	WithTransaction(ctx context.Context, fn func(ctx context.Context) error) error
	// Product (stok, dipakai order)
	GetProductForUpdate(ctx context.Context, id int64) (*entity.Product, error)
	DecreaseStock(ctx context.Context, productID int64, qty float64) error
	IncreaseStock(ctx context.Context, productID int64, qty float64) error
	// Category
	CountProductsByCategory(ctx context.Context, id int64) (int, error)
	//Insert Name Products same
	IsSlugExists(ctx context.Context, slug string) (bool, error)
}

func NewRepository(db *sql.DB) Repository {
	return &repository{db: db}
}
