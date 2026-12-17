package models

import "time"

type User struct {
	ID               string    `json:"id"`
	UserName         string    `json:"user_name"`
	UserEmail        string    `json:"user_email"`
	UserPasswordHash string    `json:"-"`
	CreatedAt        time.Time `json:"created_at"`
	UpdatedAt        time.Time `json:"updated_at"`
}

type TaskStatus struct {
	ID                    string    `json:"id"`
	UserID                string    `json:"user_id"`
	TaskStatusName        string    `json:"task_status_name"`
	TaskStatusSlug        string    `json:"task_status_slug"`
	TaskStatusPosition    int       `json:"task_status_position"`
	TaskStatusIsCompleted bool      `json:"task_status_is_completed"`
	TaskStatusColor       string    `json:"task_status_color"`
	CreatedAt             time.Time `json:"created_at"`
	UpdatedAt             time.Time `json:"updated_at"`
}

type Task struct {
	ID              string    `json:"id"`
	UserID          string    `json:"user_id"`
	TaskStatusID    string    `json:"task_status_id"`
	TaskStatusName  string    `json:"task_status_name,omitempty"`
	TaskStatusColor string    `json:"task_status_color,omitempty"`
	TaskTitle       string    `json:"task_title"`
	TaskDescription string    `json:"task_description"`
	TaskPosition    int       `json:"task_position"`
	CreatedAt       time.Time `json:"created_at"`
	UpdatedAt       time.Time `json:"updated_at"`
}

type TaskAuditLog struct {
	ID              string    `json:"id"`
	TaskID          string    `json:"task_id"`
	UserID          string    `json:"user_id"`
	AuditAction     string    `json:"audit_action"`
	OldTaskStatusID *string   `json:"old_task_status_id"`
	NewTaskStatusID *string   `json:"new_task_status_id"`
	AuditNotes      string    `json:"audit_notes"`
	CreatedAt       time.Time `json:"created_at"`
}