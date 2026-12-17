package repository

import (
	"context"
	"errors"
	"strconv"
	"strings"

	"github.com/jackc/pgx/v5"
	"github.com/jackc/pgx/v5/pgxpool"

	"task-management-backend/internal/models"
)

var (
	ErrTaskNotFound      = errors.New("task not found")
	ErrInvalidStatusRef  = errors.New("task_status_id not found or does not belong to user")
)

type TaskRepo struct {
	db *pgxpool.Pool
}

func NewTaskRepo(db *pgxpool.Pool) *TaskRepo {
	return &TaskRepo{db: db}
}

func (r *TaskRepo) ensureValidStatus(ctx context.Context, tx pgx.Tx, userID, statusID string) error {
	var exists bool
	err := tx.QueryRow(ctx, `
		SELECT EXISTS(SELECT 1 FROM task_statuses WHERE id = $1 AND user_id = $2)
	`, statusID, userID).Scan(&exists)
	if err != nil {
		return err
	}
	if !exists {
		return ErrInvalidStatusRef
	}
	return nil
}

func (r *TaskRepo) List(ctx context.Context, userID, statusID, search string) ([]models.Task, error) {
	query := `
		SELECT t.id, t.user_id, t.task_status_id,
		       s.task_status_name, s.task_status_color,
		       t.task_title, t.task_description, t.task_position,
		       t.created_at, t.updated_at
		FROM tasks t
		JOIN task_statuses s ON s.id = t.task_status_id
		WHERE t.user_id = $1
	`
	args := []any{userID}
	argIdx := 2

	if strings.TrimSpace(statusID) != "" {
		query += ` AND t.task_status_id = $` + strconv.Itoa(argIdx)
		args = append(args, strings.TrimSpace(statusID))
		argIdx++
	}

	if strings.TrimSpace(search) != "" {
		pattern := "%" + strings.TrimSpace(search) + "%"
		query += ` AND (t.task_title ILIKE $` + strconv.Itoa(argIdx) + ` OR t.task_description ILIKE $` + strconv.Itoa(argIdx) + `)`
		args = append(args, pattern)
		argIdx++
	}

	query += ` ORDER BY s.task_status_position ASC, t.task_position ASC, t.created_at DESC`

	rows, err := r.db.Query(ctx, query, args...)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var tasks []models.Task
	for rows.Next() {
		var t models.Task
		if err := rows.Scan(
			&t.ID, &t.UserID, &t.TaskStatusID,
			&t.TaskStatusName, &t.TaskStatusColor,
			&t.TaskTitle, &t.TaskDescription, &t.TaskPosition,
			&t.CreatedAt, &t.UpdatedAt,
		); err != nil {
			return nil, err
		}
		tasks = append(tasks, t)
	}
	return tasks, rows.Err()
}

func (r *TaskRepo) GetByID(ctx context.Context, userID, taskID string) (*models.Task, error) {
	var t models.Task
	err := r.db.QueryRow(ctx, `
		SELECT t.id, t.user_id, t.task_status_id,
		       s.task_status_name, s.task_status_color,
		       t.task_title, t.task_description, t.task_position,
		       t.created_at, t.updated_at
		FROM tasks t
		JOIN task_statuses s ON s.id = t.task_status_id
		WHERE t.id = $1 AND t.user_id = $2
	`, taskID, userID).Scan(
		&t.ID, &t.UserID, &t.TaskStatusID,
		&t.TaskStatusName, &t.TaskStatusColor,
		&t.TaskTitle, &t.TaskDescription, &t.TaskPosition,
		&t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrTaskNotFound
		}
		return nil, err
	}
	return &t, nil
}

func (r *TaskRepo) Create(ctx context.Context, userID, statusID, title, description string, position int) (*models.Task, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if err := r.ensureValidStatus(ctx, tx, userID, statusID); err != nil {
		return nil, err
	}

	var t models.Task
	err = tx.QueryRow(ctx, `
		INSERT INTO tasks (user_id, task_status_id, task_title, task_description, task_position)
		VALUES ($1, $2, $3, $4, $5)
		RETURNING id, user_id, task_status_id, task_title, task_description, task_position, created_at, updated_at
	`, userID, statusID, strings.TrimSpace(title), strings.TrimSpace(description), position).Scan(
		&t.ID, &t.UserID, &t.TaskStatusID, &t.TaskTitle, &t.TaskDescription, &t.TaskPosition, &t.CreatedAt, &t.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO task_audit_logs (task_id, user_id, audit_action, old_task_status_id, new_task_status_id, audit_notes)
		VALUES ($1, $2, 'created', NULL, $3, 'Task created')
	`, t.ID, userID, statusID)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return r.GetByID(ctx, userID, t.ID)
}

func (r *TaskRepo) Update(ctx context.Context, userID, taskID, statusID, title, description string, position int) (*models.Task, error) {
	tx, err := r.db.Begin(ctx)
	if err != nil {
		return nil, err
	}
	defer func() { _ = tx.Rollback(ctx) }()

	if err := r.ensureValidStatus(ctx, tx, userID, statusID); err != nil {
		return nil, err
	}

	var oldStatusID string
	err = tx.QueryRow(ctx, `
		SELECT task_status_id FROM tasks WHERE id = $1 AND user_id = $2
	`, taskID, userID).Scan(&oldStatusID)
	if err != nil {
		if errors.Is(err, pgx.ErrNoRows) {
			return nil, ErrTaskNotFound
		}
		return nil, err
	}

	var updated models.Task
	err = tx.QueryRow(ctx, `
		UPDATE tasks
		SET task_status_id = $1,
		    task_title = $2,
		    task_description = $3,
		    task_position = $4,
		    updated_at = NOW()
		WHERE id = $5 AND user_id = $6
		RETURNING id, user_id, task_status_id, task_title, task_description, task_position, created_at, updated_at
	`, statusID, strings.TrimSpace(title), strings.TrimSpace(description), position, taskID, userID).Scan(
		&updated.ID, &updated.UserID, &updated.TaskStatusID,
		&updated.TaskTitle, &updated.TaskDescription, &updated.TaskPosition,
		&updated.CreatedAt, &updated.UpdatedAt,
	)
	if err != nil {
		return nil, err
	}

	action := "updated"
	notes := "Task details updated"
	if oldStatusID != statusID {
		action = "status_changed"
		notes = "Task status updated"
	}

	_, err = tx.Exec(ctx, `
		INSERT INTO task_audit_logs (task_id, user_id, audit_action, old_task_status_id, new_task_status_id, audit_notes)
		VALUES ($1, $2, $3, $4, $5, $6)
	`, taskID, userID, action, oldStatusID, statusID, notes)
	if err != nil {
		return nil, err
	}

	if err := tx.Commit(ctx); err != nil {
		return nil, err
	}

	return r.GetByID(ctx, userID, taskID)
}

func (r *TaskRepo) Delete(ctx context.Context, userID, taskID string) error {
	tag, err := r.db.Exec(ctx, `
		DELETE FROM tasks WHERE id = $1 AND user_id = $2
	`, taskID, userID)
	if err != nil {
		return err
	}
	if tag.RowsAffected() == 0 {
		return ErrTaskNotFound
	}
	return nil
}

func (r *TaskRepo) ListAuditLogs(ctx context.Context, userID, taskID string) ([]models.TaskAuditLog, error) {
	if _, err := r.GetByID(ctx, userID, taskID); err != nil {
		return nil, err
	}

	rows, err := r.db.Query(ctx, `
		SELECT id, task_id, user_id, audit_action, old_task_status_id, new_task_status_id, COALESCE(audit_notes, ''), created_at
		FROM task_audit_logs
		WHERE task_id = $1 AND user_id = $2
		ORDER BY created_at DESC
	`, taskID, userID)
	if err != nil {
		return nil, err
	}
	defer rows.Close()

	var logs []models.TaskAuditLog
	for rows.Next() {
		var l models.TaskAuditLog
		if err := rows.Scan(
			&l.ID, &l.TaskID, &l.UserID, &l.AuditAction,
			&l.OldTaskStatusID, &l.NewTaskStatusID, &l.AuditNotes, &l.CreatedAt,
		); err != nil {
			return nil, err
		}
		logs = append(logs, l)
	}
	return logs, rows.Err()
}