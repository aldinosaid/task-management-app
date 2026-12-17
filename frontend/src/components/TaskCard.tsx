import React from 'react';
import { motion } from 'framer-motion';
import { History, Pencil, Trash2 } from 'lucide-react';
import type { Task, TaskStatus } from '../types';

interface Props {
    task: Task;
    statuses: TaskStatus[];
    onEdit: (task: Task) => void;
    onDelete: (taskId: string) => void;
    onQuickStatusChange: (task: Task, newStatusId: string) => void;
    onOpenHistory: (task: Task) => void;
}

export const TaskCard: React.FC<Props> = ({
    task,
    statuses,
    onEdit,
    onDelete,
    onQuickStatusChange,
    onOpenHistory,
}) => {
    const activeColor = task.task_status_color || '#64748b';

    return (
        <motion.div
            layout
            initial={{ opacity: 0, y: 10 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, scale: 0.96 }}
            transition={{ duration: 0.2 }}
            className="flex flex-col justify-between rounded-xl border border-slate-200 bg-white p-4 shadow-sm transition hover:shadow-md"
        >
            <div>
                <div className="mb-2 flex items-start justify-between gap-2">
                    <span
                        className="inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium"
                        style={{
                            backgroundColor: `${activeColor}20`,
                            color: activeColor,
                        }}
                    >
                        {task.task_status_name || 'Status'}
                    </span>

                    <div className="flex items-center gap-1">
                        <button
                            onClick={() => onOpenHistory(task)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-slate-800"
                            title="Riwayat perubahan"
                        >
                            <History className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => onEdit(task)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-slate-100 hover:text-blue-600"
                            title="Edit task"
                        >
                            <Pencil className="h-4 w-4" />
                        </button>
                        <button
                            onClick={() => onDelete(task.id)}
                            className="rounded-lg p-1.5 text-slate-500 hover:bg-red-50 hover:text-red-600"
                            title="Hapus task"
                        >
                            <Trash2 className="h-4 w-4" />
                        </button>
                    </div>
                </div>

                <h3 className="text-base font-semibold text-slate-900">{task.task_title}</h3>
                {task.task_description && (
                    <p className="mt-1.5 whitespace-pre-line text-sm text-slate-600">
                        {task.task_description}
                    </p>
                )}
            </div>

            <div className="mt-4 border-t border-slate-100 pt-3">
                <label className="mb-1 block text-[11px] font-medium uppercase tracking-wider text-slate-400">
                    Ubah Status Cepat
                </label>
                <select
                    value={task.task_status_id}
                    onChange={(e) => onQuickStatusChange(task, e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-slate-50 px-2.5 py-1.5 text-sm text-slate-700 focus:border-blue-500 focus:bg-white focus:outline-none"
                >
                    {statuses.map((st) => (
                        <option key={st.id} value={st.id}>
                            {st.task_status_name}
                        </option>
                    ))}
                </select>
            </div>
        </motion.div>
    );
};