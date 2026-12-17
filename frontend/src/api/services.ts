import { apiClient } from './client';
import type { Task, TaskAuditLog, TaskStatus, User } from '../types';

interface AuthResponse {
    user: User;
    token: string;
}

export const authService = {
    async register(payload: { user_name: string; user_email: string; user_password: string }): Promise<AuthResponse> {
        const { data } = await apiClient.post<AuthResponse>('/auth/register', payload);
        return data;
    },
    async login(payload: { user_email: string; user_password: string }): Promise<AuthResponse> {
        const { data } = await apiClient.post<AuthResponse>('/auth/login', payload);
        return data;
    },
};

export const statusService = {
    async list(): Promise<TaskStatus[]> {
        const { data } = await apiClient.get<{ data: TaskStatus[] | null }>('/statuses');
        return data.data ?? [];
    },
    async create(payload: {
        task_status_name: string;
        task_status_color?: string;
        task_status_is_completed?: boolean;
    }): Promise<TaskStatus> {
        const { data } = await apiClient.post<{ data: TaskStatus }>('/statuses', payload);
        return data.data;
    },
    async update(
        id: string,
        payload: {
            task_status_name: string;
            task_status_color: string;
            task_status_is_completed: boolean;
        }
    ): Promise<TaskStatus> {
        const { data } = await apiClient.patch<{ data: TaskStatus }>(`/statuses/${id}`, payload);
        return data.data;
    },
    async reorder(orderedIds: string[]): Promise<TaskStatus[]> {
        const { data } = await apiClient.patch<{ data: TaskStatus[] }>('/statuses/reorder', {
            ordered_ids: orderedIds,
        });
        return data.data;
    },
    async remove(id: string, reassignToStatusId?: string): Promise<void> {
        await apiClient.delete(`/statuses/${id}`, {
            params: reassignToStatusId ? { reassign_to_status_id: reassignToStatusId } : undefined,
        });
    },
};

export const taskService = {
    async list(params?: { task_status_id?: string; search?: string }): Promise<Task[]> {
        const { data } = await apiClient.get<{ data: Task[] | null }>('/tasks', { params });
        return data.data ?? [];
    },
    async create(payload: {
        task_status_id: string;
        task_title: string;
        task_description: string;
        task_position?: number;
    }): Promise<Task> {
        const { data } = await apiClient.post<{ data: Task }>('/tasks', payload);
        return data.data;
    },
    async update(
        id: string,
        payload: {
            task_status_id: string;
            task_title: string;
            task_description: string;
            task_position?: number;
        }
    ): Promise<Task> {
        const { data } = await apiClient.put<{ data: Task }>(`/tasks/${id}`, payload);
        return data.data;
    },
    async remove(id: string): Promise<void> {
        await apiClient.delete(`/tasks/${id}`);
    },
    async getAuditLogs(taskId: string): Promise<TaskAuditLog[]> {
        const { data } = await apiClient.get<{ data: TaskAuditLog[] | null }>(`/tasks/${taskId}/audit-logs`);
        return data.data ?? [];
    },
};