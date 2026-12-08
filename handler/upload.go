package handler

import (
	"bytes"
	"crypto/rand"
	"encoding/hex"
	"fmt"
	"io"
	"net/http"
	"os"
	"path/filepath"
	"strings"
	"time"
)

func (h *handler) UploadProductImageHandler(w http.ResponseWriter, r *http.Request) {
	const maxSize = 5 << 20 // 5 MB

	supabaseURL := strings.TrimRight(os.Getenv("SUPABASE_URL"), "/")
	serviceKey := os.Getenv("SUPABASE_SERVICE_ROLE_KEY")
	bucket := os.Getenv("SUPABASE_STORAGE_BUCKET")

	if supabaseURL == "" || serviceKey == "" || bucket == "" {
		http.Error(w, "Konfigurasi Supabase Storage belum lengkap", http.StatusInternalServerError)
		return
	}

	r.Body = http.MaxBytesReader(w, r.Body, maxSize)

	if err := r.ParseMultipartForm(maxSize); err != nil {
		writeBadRequest(w, "Ukuran gambar maksimal 5 MB")
		return
	}

	file, header, err := r.FormFile("image")
	if err != nil {
		writeBadRequest(w, "Pilih gambar terlebih dahulu")
		return
	}
	defer file.Close()

	ext := strings.ToLower(filepath.Ext(header.Filename))

	allowed := map[string]bool{
		".jpg":  true,
		".jpeg": true,
		".png":  true,
		".webp": true,
	}

	if !allowed[ext] {
		writeBadRequest(w, "Format gambar harus JPG, JPEG, PNG, atau WEBP")
		return
	}

	data, err := io.ReadAll(file)
	if err != nil {
		writeBadRequest(w, "Gagal membaca gambar")
		return
	}

	contentType := http.DetectContentType(data)

	allowedTypes := map[string]bool{
		"image/jpeg": true,
		"image/png":  true,
		"image/webp": true,
	}

	if !allowedTypes[contentType] {
		writeBadRequest(w, "File yang diunggah bukan gambar yang valid")
		return
	}

	// Sesuaikan ekstensi dengan tipe gambar sebenarnya.
	switch contentType {
	case "image/jpeg":
		ext = ".jpg"
	case "image/png":
		ext = ".png"
	case "image/webp":
		ext = ".webp"
	}

	// Membuat nama file unik.
	randomBytes := make([]byte, 16)
	if _, err := rand.Read(randomBytes); err != nil {
		http.Error(w, "Gagal membuat nama file", http.StatusInternalServerError)
		return
	}

	filename := fmt.Sprintf(
		"product-%d-%s%s",
		time.Now().UnixNano(),
		hex.EncodeToString(randomBytes),
		ext,
	)

	uploadURL := fmt.Sprintf(
		"%s/storage/v1/object/%s/%s",
		supabaseURL,
		bucket,
		filename,
	)

	req, err := http.NewRequest(
		http.MethodPost,
		uploadURL,
		bytes.NewReader(data),
	)
	if err != nil {
		http.Error(w, "Gagal menyiapkan upload gambar", http.StatusInternalServerError)
		return
	}

	req.Header.Set("Authorization", "Bearer "+serviceKey)
	req.Header.Set("apikey", serviceKey)
	req.Header.Set("Content-Type", contentType)
	req.Header.Set("x-upsert", "false")

	client := &http.Client{
		Timeout: 30 * time.Second,
	}

	resp, err := client.Do(req)
	if err != nil {
		http.Error(w, "Gagal mengunggah gambar ke Supabase", http.StatusBadGateway)
		return
	}
	defer resp.Body.Close()

	if resp.StatusCode < 200 || resp.StatusCode >= 300 {
		http.Error(w, "Supabase gagal menyimpan gambar", http.StatusBadGateway)
		return
	}

	imageURL := fmt.Sprintf(
		"%s/storage/v1/object/public/%s/%s",
		supabaseURL,
		bucket,
		filename,
	)

	writeJSON(w, http.StatusOK, map[string]string{
		"message":   "gambar berhasil diunggah",
		"image_url": imageURL,
	})
}
