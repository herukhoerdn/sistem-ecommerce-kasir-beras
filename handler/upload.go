package handler

import (
    "fmt"
    "net/http"
    "os"
    "path/filepath"
    "strings"
    "time"
)

func (h *handler) UploadProductImageHandler(w http.ResponseWriter, r *http.Request) {
    const maxSize = 5 << 20 // 5 MB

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

    buffer := make([]byte, 512)
    n, err := file.Read(buffer)
    if err != nil {
        writeBadRequest(w, "Gagal membaca gambar")
        return
    }

    contentType := http.DetectContentType(buffer[:n])

    allowedTypes := map[string]bool{
        "image/jpeg": true,
        "image/png":  true,
        "image/webp": true,
    }

    if !allowedTypes[contentType] {
        writeBadRequest(w, "File yang diunggah bukan gambar yang valid")
        return
    }

    if _, err := file.Seek(0, 0); err != nil {
        writeBadRequest(w, "Gagal membaca ulang gambar")
        return
    }

    if err := os.MkdirAll("./uploads", 0755); err != nil {
        writeBadRequest(w, "Gagal menyiapkan folder gambar")
        return
    }

    filename := fmt.Sprintf(
        "product-%d%s",
        time.Now().UnixNano(),
        ext,
    )

    destination := filepath.Join("./uploads", filename)

    dst, err := os.Create(destination)
    if err != nil {
        writeBadRequest(w, "Gagal menyimpan gambar")
        return
    }
    defer dst.Close()

    if _, err := file.Seek(0, 0); err != nil {
        writeBadRequest(w, "Gagal membaca ulang gambar")
        return
    }

    if _, err := dst.ReadFrom(file); err != nil {
        os.Remove(destination)
        writeBadRequest(w, "Gagal menyimpan gambar")
        return
    }

    writeJSON(w, http.StatusOK, map[string]string{
        "message":  "gambar berhasil diunggah",
        "image_url": "/uploads/" + filename,
    })
}