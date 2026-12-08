package api

import (
	"net/http"
	"os"
	"sync"

	"github.com/gorilla/mux"
	"github.com/toko-beras/config"
	"github.com/toko-beras/gateway"
	apphandler "github.com/toko-beras/handler"
	"github.com/toko-beras/repository"
	"github.com/toko-beras/usecase"
)

var (
	router    *mux.Router
	initOnce  sync.Once
	initError error
)

func Handler(w http.ResponseWriter, r *http.Request) {
	initOnce.Do(func() {
		db, err := config.InitDB()
		if err != nil {
			initError = err
			return
		}

		repo := repository.NewRepository(db)

		serverKey := os.Getenv("MIDTRANS_SERVER_KEY")
		signatureKey := os.Getenv("MIDTRANS_SIGNATURE_KEY")
		jwtSecret := os.Getenv("JWT_SECRET")

		if serverKey == "" || jwtSecret == "" {
			initError = http.ErrNotSupported
			return
		}

		paymentGateway := gateway.NewMidtransGateway(serverKey, false)
		uc := usecase.NewUsecase(repo, paymentGateway)

		router = mux.NewRouter()

		handlerConfig := apphandler.Config{
			JWTSecret:            jwtSecret,
			MidtransServerKey:    serverKey,
			MidtransSignatureKey: signatureKey,
			AssetsDir:            "./toko_beras_fe",
		}

		apphandler.InitRoute(router, uc, handlerConfig)
	})

	if initError != nil {
		http.Error(w, "Inisialisasi server gagal", http.StatusInternalServerError)
		return
	}

	router.ServeHTTP(w, r)
}
