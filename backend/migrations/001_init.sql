CREATE EXTENSION IF NOT EXISTS "pgcrypto";

-- Users Table
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_name VARCHAR(100) NOT NULL,
    user_email VARCHAR(150) UNIQUE NOT NULL,
    user_password_hash TEXT NOT NULL,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Task Statuses Table
CREATE TABLE task_statuses (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_status_name VARCHAR(60) NOT NULL,
    task_status_slug VARCHAR(60) NOT NULL,
    task_status_position INT NOT NULL DEFAULT 0,
    task_status_is_completed BOOLEAN NOT NULL DEFAULT FALSE,
    task_status_color VARCHAR(20) NOT NULL DEFAULT '#64748b',
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    UNIQUE (user_id, task_status_slug)
);

-- Tasks Table
CREATE TABLE tasks (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    task_status_id UUID NOT NULL REFERENCES task_statuses(id) ON DELETE RESTRICT,
    task_title VARCHAR(200) NOT NULL,
    task_description TEXT NOT NULL DEFAULT '',
    task_position INT NOT NULL DEFAULT 0,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Task History / Audit Logs Table
CREATE TABLE task_audit_logs (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    task_id UUID NOT NULL REFERENCES tasks(id) ON DELETE CASCADE,
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    audit_action VARCHAR(50) NOT NULL, -- 'created', 'updated', 'status_changed', 'deleted'
    old_task_status_id UUID REFERENCES task_statuses(id) ON DELETE SET NULL,
    new_task_status_id UUID REFERENCES task_statuses(id) ON DELETE SET NULL,
    audit_notes TEXT,
    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indexing for the performance query & sorting
CREATE INDEX idx_task_statuses_user_pos ON task_statuses(user_id, task_status_position ASC);
CREATE INDEX idx_tasks_user_status ON tasks(user_id, task_status_id);
CREATE INDEX idx_tasks_status_pos ON tasks(task_status_id, task_position ASC);
CREATE INDEX idx_audit_task_id ON task_audit_logs(task_id);