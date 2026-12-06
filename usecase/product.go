package usecase

import (
	"context"
	"database/sql"
	"errors"
	"fmt"
	"log"
	"regexp"
	"strings"

	"github.com/toko-beras/entity"
)

var ErrProductNotFound = errors.New("produk tidak ditemukan")

const (
	defaultSearchLimit = 20
	maxSearchLimit     = 100
)

// prepareProduct: isi nilai otomatis sebelum divalidasi.
func prepareProduct(product *entity.Product) {
	product.Name = strings.TrimSpace(product.Name)

	if strings.TrimSpace(product.Slug) == "" {
		product.Slug = generateSlug(product.Name)
	}
	if strings.TrimSpace(product.Unit) == "" {
		product.Unit = "kg"
	}
}

func validateProduct(product entity.Product) error {
	if product.Name == "" {
		return errors.New("masukkan nama produk")
	}
	if product.Slug == "" {
		return errors.New("slug tidak bisa dibuat, periksa nama produk")
	}
	if !product.CategoryId.Valid || product.CategoryId.Int64 <= 0 {
		return errors.New("pilih kategori produk")
	}
	if product.Price <= 0 {
		return errors.New("harga harus lebih dari 0")
	}
	// stok 0 SENGAJA diizinkan: produk stok habis tetap tampil di katalog
	if product.Stock < 0 {
		return errors.New("stok tidak boleh negatif")
	}
	return nil
}

func (u *usecase) InsertProduct(ctx context.Context, product entity.Product) (int64, error) {
	prepareProduct(&product)
	slug, err := u.generateUniqueSlug(ctx, product.Slug)
	if err != nil {
		return 0, err
	}

	product.Slug = slug
	if err := validateProduct(product); err != nil {
		return 0, err
	}

	id, err := u.repo.InsertProduct(ctx, product)
	if err != nil {
		log.Println("Error insert product:", err)
		return 0, err
	}
	return id, nil
}

func (u *usecase) GetProducts(ctx context.Context) ([]entity.Product, error) {
	products, err := u.repo.GetProducts(ctx)
	if err != nil {
		log.Println("Error get products:", err)
		return nil, err
	}
	return products, nil
}

func (u *usecase) GetProductBySlug(ctx context.Context, slug string) (*entity.Product, error) {
	slug = strings.TrimSpace(slug)
	if slug == "" {
		return nil, errors.New("slug tidak boleh kosong")
	}

	product, err := u.repo.GetProductBySlug(ctx, slug)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return nil, ErrProductNotFound
		}
		log.Println("Error get product by slug:", err)
		return nil, err
	}
	return product, nil
}

func (u *usecase) GetProductByID(ctx context.Context, id int64) (entity.Product, error) {
	return u.repo.GetProductByID(ctx, id)
}

// SearchProducts: rapikan input pencarian sebelum diteruskan ke repository
// (yang memakai GIN index lewat search_vector).
func (u *usecase) SearchProducts(ctx context.Context, params entity.ProductSearchParams) ([]entity.Product, error) {
	params.Query = strings.TrimSpace(params.Query)

	if params.Limit <= 0 {
		params.Limit = defaultSearchLimit
	}
	if params.Limit > maxSearchLimit {
		params.Limit = maxSearchLimit
	}
	if params.Offset < 0 {
		params.Offset = 0
	}

	products, err := u.repo.SearchProducts(ctx, params)
	if err != nil {
		log.Println("Error search products:", err)
		return nil, err
	}

	return products, nil
}

func (u *usecase) UpdateProduct(ctx context.Context, product entity.Product) error {
	if product.Id <= 0 {
		return errors.New("id produk tidak valid")
	}

	// Ambil data produk lama untuk mempertahankan slug.
	oldProduct, err := u.repo.GetProductByID(ctx, product.Id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrProductNotFound
		}
		return err
	}
	product.Name = strings.TrimSpace(product.Name)

	// Jika slug kosong, gunakan slug produk sebelumnya.
	if strings.TrimSpace(product.Slug) == "" {
		product.Slug = oldProduct.Slug
	}
	if strings.TrimSpace(product.Unit) == "" {
		product.Unit = "kg"
	}
	if err := validateProduct(product); err != nil {
		return err
	}
	if err := u.repo.UpdateProduct(ctx, product); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrProductNotFound
		}
		log.Println("Error update product:", err)
		return err
	}

	return nil
}

func (u *usecase) UpdateStock(ctx context.Context, productID int64, stock float64) error {
	if productID <= 0 {
		return errors.New("id produk tidak valid")
	}
	if stock < 0 {
		return errors.New("stok tidak boleh negatif")
	}

	if err := u.repo.UpdateStock(ctx, productID, stock); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrProductNotFound
		}
		log.Println("Error update stock:", err)
		return err
	}
	return nil
}

func (u *usecase) DeleteProduct(ctx context.Context, id int64) error {
	if id <= 0 {
		return errors.New("id produk tidak valid")
	}

	if err := u.repo.DeleteProduct(ctx, id); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrProductNotFound
		}
		log.Println("Error delete product:", err)
		return err
	}
	return nil
}

var nonAlphanumeric = regexp.MustCompile(`[^a-z0-9]+`)

// "Beras Pandan Wangi 5kg" -> "beras-pandan-wangi-5kg"
func generateSlug(name string) string {
	slug := strings.ToLower(strings.TrimSpace(name))
	slug = nonAlphanumeric.ReplaceAllString(slug, "-")
	return strings.Trim(slug, "-")
}
func (u *usecase) generateUniqueSlug(ctx context.Context, slug string) (string, error) {
	originalSlug := slug
	counter := 2

	for {
		exists, err := u.repo.IsSlugExists(ctx, slug)
		if err != nil {
			return "", err
		}

		if !exists {
			return slug, nil
		}

		slug = fmt.Sprintf("%s-%d", originalSlug, counter)
		counter++
	}
}

func (u *usecase) PatchProduct(ctx context.Context, id int64, req ProductUpdateInput) error {
	if id <= 0 {
		return errors.New("id produk tidak valid")
	}

	product, err := u.repo.GetProductByID(ctx, id)
	if err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrProductNotFound
		}
		return err
	}

	if req.Name != nil {
		product.Name = *req.Name
	}
	if req.Slug != nil {
		product.Slug = *req.Slug
	}
	if req.Description != nil {
		product.Description = *req.Description
	}
	if req.ImageURL != nil {
		product.ImageURL = *req.ImageURL
	}
	if req.ProductionProcess != nil {
		product.ProductionProcess = *req.ProductionProcess
	}
	if req.Price != nil {
		product.Price = *req.Price
	}
	if req.Stock != nil {
		product.Stock = *req.Stock
	}
	if req.CategoryID != nil {
		product.CategoryId = sql.NullInt64{
			Int64: *req.CategoryID,
			Valid: true,
		}
	}
	if req.Unit != nil {
		product.Unit = *req.Unit
	}

	prepareProduct(&product)

	if err := validateProduct(product); err != nil {
		return err
	}

	if err := u.repo.UpdateProduct(ctx, product); err != nil {
		if errors.Is(err, sql.ErrNoRows) {
			return ErrProductNotFound
		}
		return err
	}

	return nil
}
