package repository

import (
	"context"
	"errors"
	"fmt"
	"regexp"
	"strings"
	"time"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgconn"
	"github.com/jackc/pgx/v5/pgxpool"

	"task-management-backend/internal/models"
)

var (
	ErrStatusNotFound      = errors.New("status not found")
	ErrStatusSlugDuplicate = errors.New("status with similar name already exists")
	ErrCannotDeleteLast    = errors.New("cannot delete the last remaining status")
	ErrReassignRequired    = errors.New("reassign_to_status_id is required when tasks exist in this status")
)

var nonAlnumRegex = regexp.MustCompile(`[^a-z0-9]+`)

func slugify(s string) string {
	slug := nonAlnumRegex.ReplaceAllString(strings.ToLower(strings.TrimSpace(s)), "-")
	slug = strings.Trim(slug, "-")
	if slug == "" {
		slug = fmt.Sprintf("status-%d", time.Now().UnixNano())
	}
	return slug
}

type StatusRepo struct {
	db *pgxpool.Pool
}

func NewStatusRepo(db *pgxpool.Pool) *StatusRepo {
	return &StatusRepo{db: db}
}

func (r *StatusRepo) List(ctx context.Context, userID string) ([]models.TaskStatus, error) {
	rows, err := r.db.Query(ctx, `
		SELECT id, user_id, task_status_name, task_status_slug, task_status_position,
		       task_status_is_completed, task_status_color, created_at, updated_at
		FROM task_statuses
		WHERE user_id = $1
		ORDER BY task_status_position ASC, created_at ASC
	`, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var list []models.TaskStatus
	for rows.Next() {
		var st models.TaskStatus
		if err := rows.Scan(
			&st.ID, &st.UserID, &st.TaskStatusName, &st.TaskStatusSlug, &st.TaskStatusPosition,
			&st.TaskStatusIsCompleted, &st.TaskStatusColor, &st.CreatedAt, &st.UpdatedAt,
		); err != nil {
			return nil, err
		}
		list = append(list, st)
	}
	return list, rows.Err()
}

func (r *StatusRepo) Create(ctx context.Context, userID, name, color string, isCompleted bool) (*models.TaskStatus, error) {
	if strings.TrimSpace(color) == "" {
		color = "#64748b"
	}

	var nextPos int
	err := r.db.QueryRow(ctx, `
		SELECT COALESCE(MAX(task_status_position), 0) + 1
		FROM task_statuses
		WHERE user_id = $1
	`, userID).Scan(&nextPos)
	if err != nil {
		return nil, err
	}

	var st models.TaskStatus
	err = r.db.QueryRow(ctx, `
		INSERT INTO task_statuses (user_id, task_status_name, task_status_slug, task_status_position, task_status_is_completed, task_status_color)
		VALUES ($1, $2, $3, $4, $5, $6)
		RETURNING id, user_id, task_status_name, task_status_slug, task_status_position,
		          task_status_is_completed, task_status_color, created_at, updated_at
	`, userID, strings.TrimSpace(name), slugify(name), nextPos, isCompleted, color).Scan(
		&st.ID, &st.UserID, &st.TaskStatusName, &st.TaskStatusSlug, &st.TaskStatusPosition,
		&st.TaskStatusIsCompleted, &st.TaskStatusColor, &st.CreatedAt, &st.UpdatedAt,
	)
	if err != nil {
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrStatusSlugDuplicate
		}
		return nil, err
	}
	return &st, nil
}

func (r *StatusRepo) Update(ctx context.Context, userID, statusID, name, color string, isCompleted bool) (*models.TaskStatus, error) {
	if strings.TrimSpace(color) == "" {
		color = "#64748b"
	}

	var st models.TaskStatus
	err := r.db.QueryRow(ctx, `
		UPDATE task_statuses
		SET task_status_name = $1,
		    task_status_slug = $2,
		    task_status_color = $3,
		    task_status_is_completed = $4,
		    updated_at = NOW()
		WHERE id = $5 AND user_id = $6
		RETURNING id, user_id, task_status_name, task_status_slug, task_status_position,
		          task_status_is_completed, task_status_color, created_at, updated_at
	`, strings.TrimSpace(name), slugify(name), color, isCompleted, statusID, userID).Scan(
		&st.ID, &st.UserID, &st.TaskStatusName, &st.TaskStatusSlug, &st.TaskStatusPosition,
		&st.TaskStatusIsCompleted, &st.TaskStatusColor, &st.CreatedAt, &st.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrStatusNotFound
		}
		var pgErr *pgconn.PgError
		if errors.As(err, &pgErr) && pgErr.Code == "23505" {
			return nil, ErrStatusSlugDuplicate
		}
		return nil, err
	}
	return &st, nil
}

func (r *StatusRepo) Reorder(ctx context.Context, userID string, orderedIDs []string) ([]models.TaskStatus, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	for idx, id := range orderedIDs {
		tag, err := tx.Exec(ctx, `
			UPDATE task_statuses
			SET task_status_position = $1, updated_at = NOW()
			WHERE id = $2 AND user_id = $3
		`, idx+1, id, userID)
		if err != nil {
			return nil, err
		}
		if tag.RowsAffected() == 0 {
			return nil, ErrStatusNotFound
		}
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return r.List(ctx, userID)
}

func (r *StatusRepo) Delete(ctx context.Context, userID, statusID, reassignToID string) error {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	var totalCount int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM task_statuses WHERE user_id = $1`, userID).Scan(&totalCount); err != nil {
		return err
	}
	if totalCount <= 1 {
		return ErrCannotDeleteLast
	}

	var taskCount int
	if err := tx.QueryRow(ctx, `SELECT COUNT(*) FROM tasks WHERE task_status_id = $1 AND user_id = $2`, statusID, userID).Scan(&taskCount); err != nil {
		return err
	}

	if taskCount > 0 {
		if strings.TrimSpace(reassignToID) == "" || reassignToID == statusID {
			return ErrReassignRequired
		}
		var targetExists bool
		if err := tx.QueryRow(ctx, `SELECT EXISTS(SELECT 1 FROM task_statuses WHERE id = $1 AND user_id = $2)`, reassignToID, userID).Scan(&targetExists); err != nil {
			return err
		}
		if !targetExists {
			return ErrInvalidStatusRef
		}

		if _, err := tx.Exec(ctx, `
			UPDATE tasks
			SET task_status_id = $1, updated_at = NOW()
			WHERE task_status_id = $2 AND user_id = $3
		`, reassignToID, statusID, userID); err != nil {
			return err
		}
	}

	tag, err := tx.Exec(ctx, `DELETE FROM task_statuses WHERE id = $1 AND user_id = $2`, statusID, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrStatusNotFound
	}

	return tx.Commit(ctx)
}