package handler

import (
	"database/sql"
	"net/http"
	"strconv"
	"strings"

	"github.com/gorilla/mux"
	"github.com/toko-beras/entity"
	"github.com/toko-beras/usecase"
)

// Request untuk tambah dan ubah produk.
type productRequest struct {
	Name              string  `json:"name"`
	Slug              string  `json:"slug"`
	Description       string  `json:"description"`
	ImageURL          string  `json:"image_url"`
	ProductionProcess string  `json:"production_process"`
	Price             float64 `json:"price"`
	Stock             float64 `json:"stock"`
	CategoryID        *int64  `json:"category_id"`
	Unit              string  `json:"unit"`
}

// update products
type productUpdateRequest struct {
	Name              *string  `json:"name"`
	Slug              *string  `json:"slug"`
	Description       *string  `json:"description"`
	ImageURL          *string  `json:"image_url"`
	ProductionProcess *string  `json:"production_process"`
	Price             *float64 `json:"price"`
	Stock             *float64 `json:"stock"`
	CategoryID        *int64   `json:"category_id"`
	Unit              *string  `json:"unit"`
}

// Request untuk memperbarui stok.
type updateStockRequest struct {
	Stock float64 `json:"stock"`
}

type categoryRequest struct {
	Name string `json:"name"`
}

// GET /api/products
func (h *handler) GetProductsHandler(w http.ResponseWriter, r *http.Request) {
	query := r.URL.Query()
	q := strings.TrimSpace(query.Get("q"))

	var categoryID sql.NullInt64

	if value := query.Get("category_id"); value != "" {
		id, err := strconv.ParseInt(value, 10, 64)
		if err != nil || id <= 0 {
			writeBadRequest(w, "category_id tidak valid")
			return
		}

		categoryID = sql.NullInt64{Int64: id, Valid: true}
	}

	var limit int64
	if value := query.Get("limit"); value != "" {
		n, err := strconv.ParseInt(value, 10, 64)
		if err != nil || n < 0 {
			writeBadRequest(w, "limit tidak valid")
			return
		}
		limit = n
	}

	var offset int64
	if value := query.Get("offset"); value != "" {
		n, err := strconv.ParseInt(value, 10, 64)
		if err != nil || n < 0 {
			writeBadRequest(w, "offset tidak valid")
			return
		}
		offset = n
	}

	params := entity.ProductSearchParams{
		Query:      q,
		CategoryID: categoryID,
		Limit:      limit,
		Offset:     offset,
	}

	products, err := h.uc.SearchProducts(r.Context(), params)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, emptyIfNil(products))
}

func (h *handler) GetProductBySlugHandler(w http.ResponseWriter, r *http.Request) {
	slug := strings.TrimSpace(mux.Vars(r)["slug"])

	if slug == "" {
		writeBadRequest(w, "slug tidak boleh kosong")
		return
	}

	product, err := h.uc.GetProductBySlug(r.Context(), slug)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, product)
}

// GET /api/categories
func (h *handler) GetCategoriesHandler(w http.ResponseWriter, r *http.Request) {
	categories, err := h.uc.GetCategories(r.Context())
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, emptyIfNil(categories))
}

// POST /api/admin/products
func (h *handler) CreateProductHandler(w http.ResponseWriter, r *http.Request) {
	var req productRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	product := entity.Product{
		Name:              req.Name,
		Slug:              req.Slug,
		Description:       req.Description,
		ImageURL:          req.ImageURL,
		ProductionProcess: req.ProductionProcess,
		Price:             req.Price,
		Stock:             req.Stock,
		Unit:              req.Unit,
	}

	if req.CategoryID != nil {
		product.CategoryId = sql.NullInt64{
			Int64: *req.CategoryID,
			Valid: true,
		}
	}

	id, err := h.uc.InsertProduct(r.Context(), product)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]interface{}{
		"message":    "produk berhasil ditambahkan",
		"product_id": id,
	})
}

func (h *handler) UpdateProductHandler(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	var req productUpdateRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	input := usecase.ProductUpdateInput{
		Name:              req.Name,
		Slug:              req.Slug,
		Description:       req.Description,
		ImageURL:          req.ImageURL,
		ProductionProcess: req.ProductionProcess,
		Price:             req.Price,
		Stock:             req.Stock,
		CategoryID:        req.CategoryID,
		Unit:              req.Unit,
	}

	if err := h.uc.PatchProduct(r.Context(), id, input); err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "produk berhasil diperbarui",
	})
}

// DELETE /api/admin/products/{id}
func (h *handler) DeleteProductHandler(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	if err := h.uc.DeleteProduct(r.Context(), id); err != nil {
		writeError(w, err)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}

// PUT /api/admin/products/{id}/stock
func (h *handler) UpdateStockHandler(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	var req updateStockRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	if err := h.uc.UpdateStock(r.Context(), id, req.Stock); err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "stok produk berhasil diperbarui",
	})
}

// POST /api/admin/categories
func (h *handler) CreateCategoryHandler(w http.ResponseWriter, r *http.Request) {
	var req categoryRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	category := entity.Category{
		Name: req.Name,
	}

	id, err := h.uc.InsertCategory(r.Context(), category)
	if err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusCreated, map[string]interface{}{
		"message":     "kategori berhasil ditambahkan",
		"category_id": id,
	})
}

// PUT /api/admin/categories/{id}
func (h *handler) UpdateCategoryHandler(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	var req categoryRequest

	if err := decodeJSON(w, r, &req); err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	category := entity.Category{
		Id:   id,
		Name: req.Name,
	}

	if err := h.uc.UpdateCategory(r.Context(), category); err != nil {
		writeError(w, err)
		return
	}

	writeJSON(w, http.StatusOK, map[string]string{
		"message": "kategori berhasil diperbarui",
	})
}

// DELETE /api/admin/categories/{id}
func (h *handler) DeleteCategoryHandler(w http.ResponseWriter, r *http.Request) {
	id, err := parseID(r, "id")
	if err != nil {
		writeBadRequest(w, err.Error())
		return
	}

	if err := h.uc.DeleteCategory(r.Context(), id); err != nil {
		writeError(w, err)
		return
	}

	w.WriteHeader(http.StatusNoContent)
}
