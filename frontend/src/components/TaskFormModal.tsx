import React, { useEffect, useId, useRef, useState } from 'react';
import { Loader2, X } from 'lucide-react';
import { taskService } from '../api/services';
import type { Task, TaskStatus } from '../types';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    statuses: TaskStatus[];
    editingTask: Task | null;
    defaultStatusId?: string;
    onSaved: () => Promise<void>;
}

export const TaskFormModal: React.FC<Props> = ({
    isOpen,
    onClose,
    statuses,
    editingTask,
    defaultStatusId,
    onSaved,
}) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    const [title, setTitle] = useState('');
    const [description, setDescription] = useState('');
    const [statusId, setStatusId] = useState('');
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (isOpen) {
            setTitle(editingTask?.task_title ?? '');
            setDescription(editingTask?.task_description ?? '');
            setStatusId(
                editingTask?.task_status_id ||
                defaultStatusId ||
                statuses[0]?.id ||
                ''
            );
            setErrorMsg('');
            if (!dialog.open) {
                dialog.showModal();
            }
        } else if (dialog.open) {
            dialog.close();
        }
    }, [isOpen, editingTask, defaultStatusId, statuses]);

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!title.trim() || !statusId) return;

        setSaving(true);
        setErrorMsg('');
        try {
            if (editingTask) {
                await taskService.update(editingTask.id, {
                    task_status_id: statusId,
                    task_title: title.trim(),
                    task_description: description.trim(),
                    task_position: editingTask.task_position,
                });
            } else {
                await taskService.create({
                    task_status_id: statusId,
                    task_title: title.trim(),
                    task_description: description.trim(),
                });
            }
            await onSaved();
            onClose();
        } catch {
            setErrorMsg('Failed to save task. Please try again.');
        } finally {
            setSaving(false);
        }
    };

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onClose={onClose}
            className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-left shadow-xl"
        >
            <div className="p-6">
                <div className="mb-4 flex items-center justify-between">
                    <h1 id={titleId} className="text-lg font-semibold text-slate-900">
                        {editingTask ? 'Edit Task' : 'Add New Task'}
                    </h1>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close dialog"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {errorMsg && (
                    <div className="mb-4 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                        <label
                            htmlFor="task-title"
                            className="mb-1.5 block text-sm font-medium text-slate-700"
                        >
                            Title
                        </label>
                        <input
                            id="task-title"
                            type="text"
                            required
                            autoFocus
                            maxLength={200}
                            value={title}
                            onChange={(e) => setTitle(e.target.value)}
                            placeholder="Enter task title"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="task-status"
                            className="mb-1.5 block text-sm font-medium text-slate-700"
                        >
                            Status
                        </label>
                        <select
                            id="task-status"
                            value={statusId}
                            onChange={(e) => setStatusId(e.target.value)}
                            required
                            className="w-full rounded-xl border border-slate-300 bg-white px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                        >
                            {statuses.map((st) => (
                                <option key={st.id} value={st.id}>
                                    {st.task_status_name}
                                </option>
                            ))}
                        </select>
                    </div>

                    <div>
                        <label
                            htmlFor="task-desc"
                            className="mb-1.5 block text-sm font-medium text-slate-700"
                        >
                            Description (Optional)
                        </label>
                        <textarea
                            id="task-desc"
                            rows={4}
                            maxLength={5000}
                            value={description}
                            onChange={(e) => setDescription(e.target.value)}
                            placeholder="Enter task description"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2 text-sm focus:border-blue-500 focus:outline-none"
                        />
                    </div>

                    <div className="flex items-center justify-end gap-2 pt-2">
                        <button
                            type="button"
                            onClick={onClose}
                            className="rounded-xl border border-slate-200 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
                        >
                            Cancel
                        </button>
                        <button
                            type="submit"
                            disabled={saving}
                            className="inline-flex items-center gap-2 rounded-xl bg-blue-600 px-4 py-2 text-sm font-semibold text-white hover:bg-blue-700 disabled:opacity-60"
                        >
                            {saving && <Loader2 className="h-4 w-4 animate-spin" />}
                            {editingTask ? 'Save Changes' : 'Create Task'}
                        </button>
                    </div>
                </form>
            </div>
        </dialog>
    );
};