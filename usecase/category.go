
package usecase

import (
	"context"
	"database/sql"
	"errors"
	"strings"

	"github.com/toko-beras/entity"
)

func validateCategoryName(name string) (string, error) {
	name = strings.TrimSpace(name)

	if name == "" || len(name) > 100 {
		return "", ErrInvalidCategoryName
	}

	return name, nil
}

func (u *usecase) InsertCategory(ctx context.Context,category entity.Category) (int64, error) {

	name, err := validateCategoryName(category.Name)
	if err != nil {
		return 0, err
	}

	newCategory := entity.Category{
		Name: name,
	}

	return u.repo.InsertCategory(ctx, newCategory)
}

// GetCategories mengambil seluruh kategori.
func (u *usecase) GetCategories(
	ctx context.Context,
) ([]entity.Category, error) {

	return u.repo.GetCategories(ctx)
}

func (u *usecase) UpdateCategory(ctx context.Context,category entity.Category) error {

	if category.Id <= 0 {
		return ErrInvalidCategoryID
	}

	name, err := validateCategoryName(category.Name)
	if err != nil {
		return err
	}

	updatedCategory := entity.Category{
		Id:   category.Id,
		Name: name,
	}

	err = u.repo.UpdateCategory(ctx, updatedCategory)

	if errors.Is(err, sql.ErrNoRows) {
		return ErrCategoryNotFound
	}

	return err
}

func (u *usecase) DeleteCategory(ctx context.Context,id int64) error {

	if id <= 0 {
		return ErrInvalidCategoryID
	}

	count, err := u.repo.CountProductsByCategory(ctx, id)
	if err != nil {
		return err
	}

	if count > 0 {
		return ErrCategoryInUse
	}

	err = u.repo.DeleteCategory(ctx, id)

	if errors.Is(err, sql.ErrNoRows) {
		return ErrCategoryNotFound
	}

	return err
}
