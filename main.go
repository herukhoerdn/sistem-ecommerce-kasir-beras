package main

import (
	"log"
	"net/http"
	"os"

	"github.com/gorilla/mux"
	"github.com/joho/godotenv"
	"github.com/toko-beras/config"
	"github.com/toko-beras/gateway"
	"github.com/toko-beras/handler"
	"github.com/toko-beras/repository"
	"github.com/toko-beras/usecase"
)

func main() {
	if err := godotenv.Load(); err != nil {
		log.Println("File .env tidak ditemukan")
	}
	db, err := config.InitDB()
	if err != nil {
		log.Fatalf("Gagal menginisialisasi database: %v", err)
	}
	defer db.Close()

	repo := repository.NewRepository(db)

	serverKey := os.Getenv("MIDTRANS_SERVER_KEY")
	signatureKey := os.Getenv("MIDTRANS_SIGNATURE_KEY")

	if serverKey == "" {
		log.Fatal("MIDTRANS_SERVER_KEY belum diatur")
	}
	log.Println("Midtrans Server Key berhasil dimuat")

	paymentGateway := gateway.NewMidtransGateway(serverKey, false)
	uc := usecase.NewUsecase(repo, paymentGateway)
	router := mux.NewRouter()

	handlerConfig := handler.Config{
		JWTSecret:            os.Getenv("JWT_SECRET"),
		MidtransServerKey:    serverKey,
		MidtransSignatureKey: signatureKey,
		AssetsDir:            "./toko_beras_fe",
	}
	jwtSecret := os.Getenv("JWT_SECRET")
	if jwtSecret == "" {
		log.Fatal("JWT_SECRET belum diatur")
	}
	router.PathPrefix("/uploads/").Handler(
		http.StripPrefix(
			"/uploads/",
			http.FileServer(http.Dir("./uploads")),
		),
	)

	handler.InitRoute(router, uc, handlerConfig)
	port := os.Getenv("PORT")
	if port == "" {
		port = "8080"
	}

	log.Println("Server berjalan di port :" + port)
	log.Fatal(http.ListenAndServe(":"+port, router))
}
