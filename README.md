# Task Management App

A full-stack Task Management web application built with **React + TypeScript (Vite)**, **Go (Chi Router)**, and **PostgreSQL 16**, fully containerized with **Docker Compose**.

---

## Key Features

### Frontend
- **Kanban / Column-based Task Board** — Displays tasks grouped by customizable workflow statuses with title, description, and color-coded status badges.
- **Full Task Management** — Create, edit, delete, quick-switch task status, filter by status, and live-search across task titles and descriptions.
- **Dynamic Workflow Statuses** — Create custom statuses with custom colors, rename inline, reorder columns, and safely delete statuses with automatic task reassignment.
- **Responsive UI** — Built with Tailwind CSS v4 for seamless desktop, tablet, and mobile layouts, using accessible native HTML `<dialog>` modals.
- **Smooth Animations *(Bonus)*** — Animated task layout transitions and enter/exit effects powered by `framer-motion`.

### Backend
- **RESTful API** — Clean layered architecture (`cmd` → `handlers` → `repository` → `models` / `db`) using Go and `chi/v5`.
- **JWT Authentication** — Token-based user registration and login (`HS256` JWT + `bcrypt` password hashing), with automatic default status seeding (`To Do`, `In Progress`, `Completed`) for new users.
- **Validation & Structured Error Handling** — Request payload validation with `go-playground/validator/v10` and consistent JSON error responses.
- **Rate Limiting & Structured Logging *(Bonus)*** — Per-IP rate limiting (`100 req/min` via `httprate`) and structured JSON request logging via Go's standard `log/slog`.

### Database
- **PostgreSQL 16 Schema** — Normalized relational schema (`users`, `task_statuses`, `tasks`, `task_audit_logs`) using UUID primary keys (`pgcrypto`).
- **Data Integrity & Performance Indexing** — Strict foreign key constraints (`ON DELETE CASCADE`, `ON DELETE RESTRICT`, `ON DELETE SET NULL`), unique user-scoped status slugs, transactional writes, and composite B-Tree indexes for sorting and filtering.
- **Task History / Audit Logs *(Bonus)*** — Automatic audit trail recording task creation, detail edits, and status transitions (`old_task_status_id` → `new_task_status_id`) viewable directly from each task card.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Frontend** | React 19, TypeScript, Vite 8, Tailwind CSS v4, Framer Motion, Axios, Lucide Icons |
| **Backend** | Go (`chi/v5`, `pgx/v5`, `golang-jwt/jwt/v5`, `validator/v10`, `httprate`, `bcrypt`, `log/slog`) |
| **Database** | PostgreSQL 16 |
| **DevOps** | Docker, Docker Compose, Nginx (multi-stage production builds) |

---

## Project Structure

```text
task-management-app/
├── backend/
│   ├── cmd/api/main.go             # Application entrypoint, router & graceful shutdown
│   ├── internal/
│   │   ├── config/                 # Environment configuration loader
│   │   ├── db/                     # PostgreSQL connection pool (pgxpool)
│   │   ├── handlers/               # HTTP handlers & request validation
│   │   ├── middleware/             # JWT authentication & slog request logger
│   │   ├── models/                 # Domain structs
│   │   └── repository/             # Transactional SQL queries & audit logging
│   ├── migrations/001_init.sql     # Database schema & performance indexes
│   └── Dockerfile
├── frontend/
│   ├── src/
│   │   ├── api/                    # Axios client & typed API services
│   │   ├── components/             # AuthPage, TaskCard, Modals (Task, Status, AuditLog)
│   │   ├── types/                  # TypeScript interfaces
│   │   └── App.tsx                 # Main dashboard & board view
│   └── Dockerfile
├── docker-compose.yml
└── .env.example
```

---

## Getting Started

### Option 1: Run Everything with Docker Compose (Recommended)

1. **Clone the repository**
   ```bash
   git clone https://github.com/aldinosaid/task-management-app.git
   cd task-management-app
   ```

2. **Create your `.env` file**
   ```bash
   cp .env.example .env
   ```
   *(Optional)* Generate a secure `JWT_SECRET` and set it inside `.env`:
   ```bash
   openssl rand -hex 32
   ```

3. **Build and start all services**
   ```bash
   docker compose up -d --build
   ```
   PostgreSQL will automatically initialize the schema from `backend/migrations/001_init.sql` on first startup.

4. **Open the application**
   - **Frontend Web App:** http://localhost:3000
   - **Backend Health Check:** http://localhost:8080/health

---

### Option 2: Local Development (with Frontend Hot-Reload)

If you want instant Hot Module Replacement (HMR) while editing the frontend:

1. Start PostgreSQL and the Go Backend via Docker:
   ```bash
   docker compose up -d db backend
   ```
2. Run the Vite dev server locally:
   ```bash
   cd frontend
   npm install
   npm run dev
   ```
3. Open http://localhost:5173 in your browser.

---

## REST API Endpoints

Base URL: `http://localhost:8080`

### Public Endpoints
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/health` | Health check (`{"status":"ok"}`) |
| `POST` | `/api/auth/register` | Register a new user & seed default task statuses |
| `POST` | `/api/auth/login` | Authenticate user & receive JWT token |

### Protected Endpoints (`Authorization: Bearer <token>`)
| Method | Endpoint | Description |
| :--- | :--- | :--- |
| `GET` | `/api/statuses` | List all statuses ordered by position |
| `POST` | `/api/statuses` | Create a custom task status |
| `PATCH` | `/api/statuses/reorder` | Reorder statuses (`{"ordered_ids": [...]}`) |
| `PATCH` | `/api/statuses/{id}` | Update status name, color, or completion flag |
| `DELETE` | `/api/statuses/{id}` | Delete status (supports `?reassign_to_status_id=<uuid>`) |
| `GET` | `/api/tasks` | List tasks (supports `?task_status_id=<uuid>&search=<keyword>`) |
| `POST` | `/api/tasks` | Create a new task (records `created` audit log) |
| `GET` | `/api/tasks/{id}` | Get a single task by ID |
| `PUT` | `/api/tasks/{id}` | Update task details or status (records `updated` / `status_changed` audit log) |
| `DELETE` | `/api/tasks/{id}` | Delete a task |
| `GET` | `/api/tasks/{id}/audit-logs` | Retrieve chronological change history for a task |

---

## Database Design Highlights

- **`users`** — Stores user profile and `bcrypt` password hash with a unique index on `user_email`.
- **`task_statuses`** — Per-user workflow columns with `UNIQUE (user_id, task_status_slug)` and composite index `(user_id, task_status_position ASC)`.
- **`tasks`** — Linked to `users` (`ON DELETE CASCADE`) and `task_statuses` (`ON DELETE RESTRICT` to prevent accidental orphan tasks), indexed on `(user_id, task_status_id)` and `(task_status_id, task_position ASC)`.
- **`task_audit_logs`** — Tracks every task mutation along with `old_task_status_id` and `new_task_status_id` (`ON DELETE SET NULL`), indexed on `(task_id)`.
