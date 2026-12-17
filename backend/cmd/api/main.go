package main

import (
	"context"
	"encoding/json"
	"log/slog"
	"net/http"
	"os"
	"os/signal"
	"syscall"
	"time"

	"github.com/go-chi/chi/v5"
	"github.com/go-chi/cors"
	"github.com/go-chi/httprate"

	"task-management-backend/internal/config"
	"task-management-backend/internal/db"
	"task-management-backend/internal/handlers"
	"task-management-backend/internal/middleware"
	"task-management-backend/internal/repository"
)

func main() {
	logger := slog.New(slog.NewJSONHandler(os.Stdout, nil))
	cfg := config.Load()

	ctx := context.Background()
	pool, err := db.NewPool(ctx, cfg.DatabaseURL)
	if err != nil {
		logger.Error("failed to connect database", slog.String("error", err.Error()))
		os.Exit(1)
	}
	defer pool.Close()

	authRepo := repository.NewAuthRepo(pool)
	statusRepo := repository.NewStatusRepo(pool)
	taskRepo := repository.NewTaskRepo(pool)

	authHandler := handlers.NewAuthHandler(authRepo, cfg.JWTSecret, cfg.JWTExpiresHour)
	statusHandler := handlers.NewStatusHandler(statusRepo)
	taskHandler := handlers.NewTaskHandler(taskRepo)

	router := chi.NewRouter()
	router.Use(middleware.RequestLogger(logger))
	router.Use(httprate.LimitByIP(100, time.Minute))
	router.Use(cors.Handler(cors.Options{
		AllowedOrigins:   []string{cfg.CORSOrigin, "http://localhost:5173"},
		AllowedMethods:   []string{"GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"},
		AllowedHeaders:   []string{"Accept", "Authorization", "Content-Type"},
		AllowCredentials: true,
	}))

	router.Get("/health", func(w http.ResponseWriter, r *http.Request) {
		w.Header().Set("Content-Type", "application/json")
		_ = json.NewEncoder(w).Encode(map[string]string{"status": "ok"})
	})

	router.Route("/api", func(api chi.Router) {
		api.Post("/auth/register", authHandler.Register)
		api.Post("/auth/login", authHandler.Login)

		api.Group(func(protected chi.Router) {
			protected.Use(middleware.JWTAuth(cfg.JWTSecret))

			// Dynamic Task Statuses
			protected.Get("/statuses", statusHandler.List)
			protected.Post("/statuses", statusHandler.Create)
			protected.Patch("/statuses/reorder", statusHandler.Reorder)
			protected.Patch("/statuses/{id}", statusHandler.Update)
			protected.Delete("/statuses/{id}", statusHandler.Delete)

			// Tasks & Audit Log
			protected.Get("/tasks", taskHandler.List)
			protected.Post("/tasks", taskHandler.Create)
			protected.Get("/tasks/{id}", taskHandler.GetByID)
			protected.Put("/tasks/{id}", taskHandler.Update)
			protected.Delete("/tasks/{id}", taskHandler.Delete)
			protected.Get("/tasks/{id}/audit-logs", taskHandler.ListAuditLogs)
		})
	})

	srv := &http.Server{
		Addr:         ":" + cfg.Port,
		Handler:      router,
		ReadTimeout:  10 * time.Second,
		WriteTimeout: 15 * time.Second,
		IdleTimeout:  60 * time.Second,
	}

	go func() {
		logger.Info("server started", slog.String("port", cfg.Port))
		if err := srv.ListenAndServe(); err != nil && err != http.ErrServerClosed {
			logger.Error("server error", slog.String("error", err.Error()))
			os.Exit(1)
		}
	}()

	quit := make(chan os.Signal, 1)
	signal.Notify(quit, syscall.SIGINT, syscall.SIGTERM)
	<-quit

	shutdownCtx, cancel := context.WithTimeout(context.Background(), 10*time.Second)
	defer cancel()
	_ = srv.Shutdown(shutdownCtx)
}