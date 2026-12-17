import React, { useEffect, useId, useRef, useState } from 'react';
import { Clock, Loader2, X } from 'lucide-react';
import { taskService } from '../api/services';
import type { Task, TaskAuditLog, TaskStatus } from '../types';

interface Props {
    task: Task | null;
    statuses: TaskStatus[];
    onClose: () => void;
}

export const AuditLogModal: React.FC<Props> = ({ task, statuses, onClose }) => {
    const dialogRef = useRef<HTMLDialogElement>(null);
    const titleId = useId();

    const [logs, setLogs] = useState<TaskAuditLog[]>([]);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    useEffect(() => {
        const dialog = dialogRef.current;
        if (!dialog) return;

        if (task) {
            if (!dialog.open) {
                dialog.showModal();
            }
            setLoading(true);
            setErrorMsg('');
            taskService
                .getAuditLogs(task.id)
                .then((data) => setLogs(data))
                .catch(() => setErrorMsg('Failed to load activity logs.'))
                .finally(() => setLoading(false));
        } else if (dialog.open) {
            dialog.close();
        }
    }, [task]);

    const getStatusName = (id: string | null) => {
        if (!id) return '-';
        return statuses.find((s) => s.id === id)?.task_status_name || 'Deleted status';
    };

    const formatDate = (iso: string) =>
        new Intl.DateTimeFormat('en-US', {
            dateStyle: 'medium',
            timeStyle: 'short',
        }).format(new Date(iso));

    return (
        <dialog
            ref={dialogRef}
            aria-labelledby={titleId}
            onClose={onClose}
            className="m-auto w-full max-w-lg rounded-2xl border border-slate-200 bg-white p-0 text-left shadow-xl"
        >
            <div className="p-6">
                <div className="mb-4 flex items-start justify-between gap-3">
                    <div>
                        <h1 id={titleId} className="text-lg font-semibold text-slate-900">
                            Activity Log
                        </h1>
                        {task && (
                            <p className="mt-0.5 text-sm text-slate-500">{task.task_title}</p>
                        )}
                    </div>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close activity log"
                        className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                {loading ? (
                    <div className="flex items-center justify-center py-10 text-slate-500">
                        <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                        Loading...
                    </div>
                ) : errorMsg ? (
                    <div className="rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">
                        {errorMsg}
                    </div>
                ) : logs.length === 0 ? (
                    <p className="py-8 text-center text-sm text-slate-500">
                        No activity log for this task.
                    </p>
                ) : (
                    <div className="max-h-80 space-y-3 overflow-y-auto pr-1">
                        {logs.map((log) => (
                            <div
                                key={log.id}
                                className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-sm"
                            >
                                <div className="flex items-center justify-between gap-2">
                                    <span className="font-semibold capitalize text-slate-800">
                                        {log.audit_action.replace('_', ' ')}
                                    </span>
                                    <span className="inline-flex items-center gap-1 text-xs text-slate-500">
                                        <Clock className="h-3.5 w-3.5" />
                                        {formatDate(log.created_at)}
                                    </span>
                                </div>

                                {log.audit_notes && (
                                    <p className="mt-1 text-slate-600">{log.audit_notes}</p>
                                )}

                                {(log.old_task_status_id || log.new_task_status_id) && (
                                    <div className="mt-2 text-xs text-slate-500">
                                        {log.old_task_status_id ? (
                                            <>
                                                <span className="font-medium text-slate-700">
                                                    {getStatusName(log.old_task_status_id)}
                                                </span>{' '}
                                                →{' '}
                                                <span className="font-medium text-blue-600">
                                                    {getStatusName(log.new_task_status_id)}
                                                </span>
                                            </>
                                        ) : (
                                            <>
                                                Initial Status:{' '}
                                                <span className="font-medium text-blue-600">
                                                    {getStatusName(log.new_task_status_id)}
                                                </span>
                                            </>
                                        )}
                                    </div>
                                )}
                            </div>
                        ))}
                    </div>
                )}
            </div>
        </dialog>
    );
};