export interface User {
    id: string;
    user_name: string;
    user_email: string;
    created_at: string;
    updated_at: string;
}

export interface TaskStatus {
    id: string;
    user_id: string;
    task_status_name: string;
    task_status_slug: string;
    task_status_position: number;
    task_status_is_completed: boolean;
    task_status_color: string;
    created_at: string;
    updated_at: string;
}

export interface Task {
    id: string;
    user_id: string;
    task_status_id: string;
    task_status_name?: string;
    task_status_color?: string;
    task_title: string;
    task_description: string;
    task_position: number;
    created_at: string;
    updated_at: string;
}

export interface TaskAuditLog {
    id: string;
    task_id: string;
    user_id: string;
    audit_action: 'created' | 'updated' | 'status_changed' | 'deleted' | string;
    old_task_status_id: string | null;
    new_task_status_id: string | null;
    audit_notes: string;
    created_at: string;
}