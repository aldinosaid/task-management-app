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

type StatusHandler struct {
	repo     *repository.StatusRepo
	validate *validator.Validate
}

func NewStatusHandler(repo *repository.StatusRepo) *StatusHandler {
	return &StatusHandler{
		repo:     repo,
		validate: validator.New(),
	}
}

type statusRequest struct {
	TaskStatusName        string `json:"task_status_name" validate:"required,min=1,max=60"`
	TaskStatusColor       string `json:"task_status_color" validate:"omitempty,max=20"`
	TaskStatusIsCompleted bool   `json:"task_status_is_completed"`
}

type reorderStatusRequest struct {
	OrderedIDs []string `json:"ordered_ids" validate:"required,min=1"`
}

func (statusHandler *StatusHandler) List(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	statuses, err := statusHandler.repo.List(r.Context(), userID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to fetch statuses"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": statuses})
}

func (statusHandler *StatusHandler) Create(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	var req statusRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_json", "message": "malformed request body"})
		return
	}
	if err := statusHandler.validate.Struct(req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "validation_failed", "message": err.Error()})
		return
	}

	status, err := statusHandler.repo.Create(r.Context(), userID, req.TaskStatusName, req.TaskStatusColor, req.TaskStatusIsCompleted)
	if err != nil {
		if errors.Is(err, repository.ErrStatusSlugDuplicate) {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "duplicate_status", "message": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to create status"})
		return
	}
	writeJSON(w, http.StatusCreated, map[string]any{"data": status})
}

func (statusHandler *StatusHandler) Update(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	statusID := chi.URLParam(r, "id")

	var req statusRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_json", "message": "malformed request body"})
		return
	}
	if err := statusHandler.validate.Struct(req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "validation_failed", "message": err.Error()})
		return
	}

	status, err := statusHandler.repo.Update(r.Context(), userID, statusID, req.TaskStatusName, req.TaskStatusColor, req.TaskStatusIsCompleted)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrStatusNotFound):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found", "message": err.Error()})
		case errors.Is(err, repository.ErrStatusSlugDuplicate):
			writeJSON(w, http.StatusConflict, map[string]string{"error": "duplicate_status", "message": err.Error()})
		default:
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to update status"})
		}
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": status})
}

func (statusHandler *StatusHandler) Reorder(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	var req reorderStatusRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_json", "message": "malformed request body"})
		return
	}
	if err := statusHandler.validate.Struct(req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "validation_failed", "message": err.Error()})
		return
	}

	statuses, err := statusHandler.repo.Reorder(r.Context(), userID, req.OrderedIDs)
	if err != nil {
		if errors.Is(err, repository.ErrStatusNotFound) {
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found", "message": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to reorder statuses"})
		return
	}
	writeJSON(w, http.StatusOK, map[string]any{"data": statuses})
}

func (statusHandler *StatusHandler) Delete(w http.ResponseWriter, r *http.Request) {
	userID := middleware.GetUserID(r)
	statusID := chi.URLParam(r, "id")
	reassignToID := r.URL.Query().Get("reassign_to_status_id")

	err := statusHandler.repo.Delete(r.Context(), userID, statusID, reassignToID)
	if err != nil {
		switch {
		case errors.Is(err, repository.ErrStatusNotFound):
			writeJSON(w, http.StatusNotFound, map[string]string{"error": "not_found", "message": err.Error()})
		case errors.Is(err, repository.ErrCannotDeleteLast),
			errors.Is(err, repository.ErrReassignRequired),
			errors.Is(err, repository.ErrInvalidStatusRef):
			writeJSON(w, http.StatusBadRequest, map[string]string{"error": "bad_request", "message": err.Error()})
		default:
			writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to delete status"})
		}
		return
	}
	writeJSON(w, http.StatusOK, map[string]string{"message": "status deleted"})
}