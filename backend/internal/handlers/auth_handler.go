package handlers

import (
	"encoding/json"
	"errors"
	"net/http"
	"time"

	"github.com/go-playground/validator/v10"
	"github.com/golang-jwt/jwt/v5"
	"golang.org/x/crypto/bcrypt"

	"task-management-backend/internal/repository"
)

func writeJSON(w http.ResponseWriter, status int, payload any) {
	w.Header().Set("Content-Type", "application/json")
	w.WriteHeader(status)
	_ = json.NewEncoder(w).Encode(payload)
}

type AuthHandler struct {
	repo           *repository.AuthRepo
	jwtSecret      string
	jwtExpiresHour int
	validate       *validator.Validate
}

func NewAuthHandler(repo *repository.AuthRepo, jwtSecret string, jwtExpiresHour int) *AuthHandler {
	return &AuthHandler{
		repo:           repo,
		jwtSecret:      jwtSecret,
		jwtExpiresHour: jwtExpiresHour,
		validate:       validator.New(),
	}
}

type registerRequest struct {
	UserName     string `json:"user_name" validate:"required,min=2,max=100"`
	UserEmail    string `json:"user_email" validate:"required,email,max=150"`
	UserPassword string `json:"user_password" validate:"required,min=6,max=72"`
}

type loginRequest struct {
	UserEmail    string `json:"user_email" validate:"required,email"`
	UserPassword string `json:"user_password" validate:"required"`
}

func (authHandler *AuthHandler) generateToken(userID string) (string, error) {
	now := time.Now()
	claims := jwt.MapClaims{
		"sub": userID,
		"iat": now.Unix(),
		"exp": now.Add(time.Duration(authHandler.jwtExpiresHour) * time.Hour).Unix(),
	}
	token := jwt.NewWithClaims(jwt.SigningMethodHS256, claims)
	return token.SignedString([]byte(authHandler.jwtSecret))
}

func (authHandler *AuthHandler) Register(w http.ResponseWriter, r *http.Request) {
	var req registerRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_json", "message": "malformed request body"})
		return
	}
	if err := authHandler.validate.Struct(req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "validation_failed", "message": err.Error()})
		return
	}

	hashed, err := bcrypt.GenerateFromPassword([]byte(req.UserPassword), bcrypt.DefaultCost)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to process password"})
		return
	}

	user, err := authHandler.repo.CreateUser(r.Context(), req.UserName, req.UserEmail, string(hashed))
	if err != nil {
		if errors.Is(err, repository.ErrEmailExists) {
			writeJSON(w, http.StatusConflict, map[string]string{"error": "email_exists", "message": err.Error()})
			return
		}
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to register user"})
		return
	}

	token, err := authHandler.generateToken(user.ID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to generate token"})
		return
	}

	writeJSON(w, http.StatusCreated, map[string]any{
		"user":  user,
		"token": token,
	})
}

func (authHandler *AuthHandler) Login(w http.ResponseWriter, r *http.Request) {
	var req loginRequest
	if err := json.NewDecoder(r.Body).Decode(&req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "invalid_json", "message": "malformed request body"})
		return
	}
	if err := authHandler.validate.Struct(req); err != nil {
		writeJSON(w, http.StatusBadRequest, map[string]string{"error": "validation_failed", "message": err.Error()})
		return
	}

	user, err := authHandler.repo.GetByEmail(r.Context(), req.UserEmail)
	if err != nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid_credentials", "message": "invalid email or password"})
		return
	}

	if err := bcrypt.CompareHashAndPassword([]byte(user.UserPasswordHash), []byte(req.UserPassword)); err != nil {
		writeJSON(w, http.StatusUnauthorized, map[string]string{"error": "invalid_credentials", "message": "invalid email or password"})
		return
	}

	token, err := authHandler.generateToken(user.ID)
	if err != nil {
		writeJSON(w, http.StatusInternalServerError, map[string]string{"error": "server_error", "message": "failed to generate token"})
		return
	}

	writeJSON(w, http.StatusOK, map[string]any{
		"user":  user,
		"token": token,
	})
}