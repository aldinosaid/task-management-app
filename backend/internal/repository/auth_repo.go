package repository

import (
	"context"
	"errors"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"task-management-backend/internal/models"
)

var (
	ErrEmailExists  = errors.New("email already registered")
	ErrUserNotFound = errors.New("user not found")
)

type AuthRepo struct {
	db *pgxpool.Pool
}

func NewAuthRepo(db *pgxpool.Pool) *AuthRepo {
	return &AuthRepo{db: db}
}

func (authRepo *AuthRepo) CreateUser(ctx context.Context, name, email, passwordHash string) (*models.User, error) {
	tx, err := authRepo.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var user models.User
	err = tx.QueryRow(ctx, `
		INSERT INTO users (user_name, user_email, user_password_hash)
		VALUES ($1, $2, $3)
		RETURNING id, user_name, user_email, user_password_hash, created_at, updated_at
	`, strings.TrimSpace(name), strings.ToLower(strings.TrimSpace(email)), passwordHash).Scan(
		&user.ID, &user.UserName, &user.UserEmail, &user.UserPasswordHash, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrEmailExists
		}
		return nil, err
	}

	// Seed default task statuses for new user
	defaultStatuses := []struct {
		name      string
		slug      string
		pos       int
		completed bool
		color     string
	}{
		{"To Do", "to-do", 1, false, "#64748b"},
		{"In Progress", "in-progress", 2, false, "#3b82f6"},
		{"Completed", "completed", 3, true, "#22c55e"},
	}

	for _, st := range defaultStatuses {
		_, err := tx.Exec(ctx, `
			INSERT INTO task_statuses (user_id, task_status_name, task_status_slug, task_status_position, task_status_is_completed, task_status_color)
			VALUES ($1, $2, $3, $4, $5, $6)
		`, user.ID, st.name, st.slug, st.pos, st.completed, st.color)
		if err != nil {
			return nil, err
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return &user, nil
}

func (authRepo *AuthRepo) GetByEmail(ctx context.Context, email string) (*models.User, error) {
	var user models.User
	err := authRepo.db.QueryRow(ctx, `
		SELECT id, user_name, user_email, user_password_hash, created_at, updated_at
		FROM users
		WHERE user_email = $1
	`, strings.ToLower(strings.TrimSpace(email))).Scan(
		&user.ID, &user.UserName, &user.UserEmail, &user.UserPasswordHash, &user.CreatedAt, &user.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrUserNotFound
		}
		return nil, err
	}
	return &user, nil
}