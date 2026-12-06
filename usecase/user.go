package usecase

import (
	"context"
	"database/sql"
	"errors"
	"net/mail"
	"strings"

	"github.com/lib/pq"
	"github.com/toko-beras/entity"
	"golang.org/x/crypto/bcrypt"
)

func (u *usecase) Register(ctx context.Context, user entity.User) (int64, error) {
	name := strings.TrimSpace(user.Name)
	email := strings.ToLower(strings.TrimSpace(user.Email))
	password := user.Password
	if name == "" || len(password) < 8 || len(password) > 72 {
		return 0, ErrInvalidUserData
	}
	// Validasi format email
	addr, err := mail.ParseAddress(email)
	if err != nil || addr.Address != email {
		return 0, ErrInvalidEmail
	}
	_, err = u.repo.GetUserByEmail(ctx, email)

	if err == nil {
		return 0, ErrEmailAlreadyUsed
	}
	if !errors.Is(err, sql.ErrNoRows) {
		return 0, err
	}
	var address *string

	if user.Address != nil {
		trimmedAddress := strings.TrimSpace(*user.Address)

		if trimmedAddress != "" {
			address = &trimmedAddress
		}
	}
	// Hash password.
	hashedPassword, err := bcrypt.GenerateFromPassword([]byte(password), bcrypt.DefaultCost)
	if err != nil {
		return 0, err
	}
	// Data pelanggan yang akan disimpan.
	newUser := entity.User{
		Name:     name,
		Email:    email,
		Password: string(hashedPassword),
		Role:     RoleCustomer,
		Address:  address,
	}

	id, err := u.repo.InsertUser(ctx, newUser)
	if err != nil {
		// Menangani email duplikat akibat pendaftaran bersamaan.
		var pqErr *pq.Error
		if errors.As(err, &pqErr) && pqErr.Code == "23505" {
			return 0, ErrEmailAlreadyUsed
		}

		return 0, err
	}

	return id, nil
}

func (u *usecase) Login(ctx context.Context, email, password string) (*entity.User, error) {
	email = strings.ToLower(strings.TrimSpace(email))

	if email == "" || password == "" {
		return nil, ErrInvalidCredentials
	}

	user, err := u.repo.GetUserByEmail(ctx, email)

	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrInvalidCredentials
	}
	if err != nil {
		return nil, err
	}

	// Membandingkan password dengan hash di database.
	err = bcrypt.CompareHashAndPassword(
		[]byte(user.Password),
		[]byte(password),
	)
	if err != nil {
		return nil, ErrInvalidCredentials
	}
	user.Password = ""
	
	return user, nil
}

func (u *usecase) GetUserByID(ctx context.Context, id int64) (*entity.User, error) {
	if id <= 0 {
		return nil, ErrInvalidUserID
	}

	user, err := u.repo.GetUserByID(ctx, id)
	if errors.Is(err, sql.ErrNoRows) {
		return nil, ErrUserNotFound
	}
	if err != nil {
		return nil, err
	}

	user.Password = ""

	return user, nil
}

func (u *usecase) UpdateUser(ctx context.Context, user entity.User) error {
	if user.Id <= 0 {
		return ErrInvalidUserID
	}

	name := strings.TrimSpace(user.Name)

	if name == "" {
		return ErrInvalidUserData
	}

	oldUser, err := u.repo.GetUserByID(ctx, user.Id)

	if errors.Is(err, sql.ErrNoRows) {
		return ErrUserNotFound
	}

	if err != nil {
		return err
	}

	var address *string

	if user.Address != nil {
		trimmedAddress := strings.TrimSpace(*user.Address)

		if trimmedAddress != "" {
			address = &trimmedAddress
		}
	}
	oldUser.Name = name
	oldUser.Address = address

	return u.repo.UpdateUser(ctx, *oldUser)
}
