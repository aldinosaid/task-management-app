package handlers

import (
	"encoding/json"
	"errors"
	"net/http"

	"github.com/go-chi/chi/v5"
	"github.com/go-playground/validator/v10"

	"task-management-backend/internal/middleware"
	"task-management-backend/internal/repository"
)

type TaskHandler struct {
	repo     *repository.TaskRepo
	validate *validator.Validate
}

func NewTaskHandler(repo *repository.TaskRepo) *TaskHandler {
	return &TaskHandler{
		repo:     repo,
		validate: validator.New(),
	}
}

type taskRequest struct {
	TaskStatusID    string `json:"task_status_id" validate:"required"`
	TaskTitle       string `json:"task_title" validate:"required,min=1,max=200"`
	TaskDescription string `json:"task_description" validate:"max=5000"`
	TaskPosition    int    `json:"task_position" validate:"min=0"`
}

func (h *TaskHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	statusID := r.URL.Query().Get("task_status_id")
	search := r.URL.Query().Get("search")

	tasks, err := h.repo.List(r.Context(), userID, statusID, search)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to fetch tasks"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": tasks})
}

func (h *TaskHandler) GetByID(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	taskID := chi.URLParam(r, "id")

	task, err := h.repo.GetByID(r.Context(), userID, taskID)
	if err != nil {
		if errors.Is(err, repository.ErrTaskNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found", "message": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to fetch task"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": task})
}

func (h *TaskHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	var req taskRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_json", "message": "malformed request body"})
		return
	}
	if err := h.validate.Struct(req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "validation_failed", "message": err.Error()})
		return
	}

	task, err := h.repo.Create(r.Context(), userID, req.TaskStatusID, req.TaskTitle, req.TaskDescription, req.TaskPosition)
	if err != nil {
		if errors.Is(err, repository.ErrInvalidStatusRef) {
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_status", "message": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to create task"})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": task})
}

func (h *TaskHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	taskID := chi.URLParam(r, "id")

	var req taskRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_json", "message": "malformed request body"})
		return
	}
	if err := h.validate.Struct(req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "validation_failed", "message": err.Error()})
		return
	}

	task, err := h.repo.Update(r.Context(), userID, taskID, req.TaskStatusID, req.TaskTitle, req.TaskDescription, req.TaskPosition)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrTaskNotFound):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found", "message": err.Error()})
		case errors.Is(err, repository.ErrInvalidStatusRef):
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_status", "message": err.Error()})
		default:
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to update task"})
		}
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": task})
}

func (h *TaskHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	taskID := chi.URLParam(r, "id")

	if err := h.repo.Delete(r.Context(), userID, taskID); err != nil {
		if errors.Is(err, repository.ErrTaskNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found", "message": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to delete task"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "task deleted"})
}

func (h *TaskHandler) ListAuditLogs(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	taskID := chi.URLParam(r, "id")

	logs, err := h.repo.ListAuditLogs(r.Context(), userID, taskID)
	if err != nil {
		if errors.Is(err, repository.ErrTaskNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found", "message": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to fetch audit logs"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": logs})
}