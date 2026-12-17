import React, { useState } from 'react';
import { ArrowDown, ArrowUp, Plus, Trash2, X } from 'lucide-react';
import type { TaskStatus } from '../types';
import { statusService } from '../api/services';
import { AlertBanner } from './AlertBanner';

interface Props {
    isOpen: boolean;
    onClose: () => void;
    statuses: TaskStatus[];
    onUpdated: () => Promise<void>;
}

export const StatusManagerModal: React.FC<Props> = ({ isOpen, onClose, statuses, onUpdated }) => {
    const [newName, setNewName] = useState('');
    const [newColor, setNewColor] = useState('#3b82f6');
    const [newCompleted, setNewCompleted] = useState(false);
    const [saving, setSaving] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    if (!isOpen) return null;

    const handleAdd = async (e: React.FormEvent) => {
        e.preventDefault();
        if (!newName.trim()) return;
        setSaving(true);
        setErrorMsg('');
        try {
            await statusService.create({
                task_status_name: newName.trim(),
                task_status_color: newColor,
                task_status_is_completed: newCompleted,
            });
            setNewName('');
            setNewCompleted(false);
            await onUpdated();
        } catch {
            setErrorMsg('Failed to add new status.');
        } finally {
            setSaving(false);
        }
    };

    const handleMove = async (index: number, direction: -1 | 1) => {
        const targetIndex = index + direction;
        if (targetIndex < 0 || targetIndex >= statuses.length) return;
        const reordered = [...statuses];
        const [moved] = reordered.splice(index, 1);
        reordered.splice(targetIndex, 0, moved);

        setSaving(true);
        setErrorMsg('');
        try {
            await statusService.reorder(reordered.map((s) => s.id));
            await onUpdated();
        } catch {
            setErrorMsg('Failed to reorder status.');
        } finally {
            setSaving(false);
        }
    };

    const handleRenameBlur = async (st: TaskStatus, nextName: string) => {
        const trimmed = nextName.trim();
        if (!trimmed || trimmed === st.task_status_name) return;
        setSaving(true);
        setErrorMsg('');
        try {
            await statusService.update(st.id, {
                task_status_name: trimmed,
                task_status_color: st.task_status_color,
                task_status_is_completed: st.task_status_is_completed,
            });
            await onUpdated();
        } catch {
            setErrorMsg('Failed to rename status.');
        } finally {
            setSaving(false);
        }
    };

    const handleDelete = async (st: TaskStatus) => {
        const fallback = statuses.find((s) => s.id !== st.id);
        setSaving(true);
        setErrorMsg('');
        try {
            await statusService.remove(st.id, fallback?.id);
            await onUpdated();
        } catch {
            setErrorMsg('Failed to delete status (at least one status must remain).');
        } finally {
            setSaving(false);
        }
    };

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-lg rounded-xl bg-white p-6 shadow-xl">
                <div className="mb-4 flex items-center justify-between">
                    <h2 className="text-lg font-semibold text-slate-900">Status Configuration</h2>
                    <button
                        type="button"
                        onClick={onClose}
                        aria-label="Close status configuration"
                        className="rounded-lg p-1 text-slate-500 hover:bg-slate-100"
                    >
                        <X className="h-5 w-5" />
                    </button>
                </div>

                <AlertBanner
                    message={errorMsg}
                    onDismiss={() => setErrorMsg('')}
                    className="mb-3"
                />

                <form onSubmit={handleAdd} className="mb-5 flex flex-wrap gap-2">
                    <input
                        type="text"
                        placeholder="New status name (e.g: QA Review)"
                        value={newName}
                        onChange={(e) => setNewName(e.target.value)}
                        className="min-w-[180px] flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-blue-500 focus:outline-none"
                    />
                    <input
                        type="color"
                        value={newColor}
                        onChange={(e) => setNewColor(e.target.value)}
                        className="h-10 w-12 cursor-pointer rounded-lg border border-slate-300 p-1"
                        title="Status color"
                    />
                    <label className="flex items-center gap-1.5 text-xs text-slate-600">
                        <input
                            type="checkbox"
                            checked={newCompleted}
                            onChange={(e) => setNewCompleted(e.target.checked)}
                        />
                        Completed
                    </label>
                    <button
                        type="submit"
                        disabled={saving}
                        className="inline-flex items-center gap-1 rounded-lg bg-blue-600 px-3 py-2 text-sm font-medium text-white hover:bg-blue-700 disabled:opacity-50"
                    >
                        <Plus className="h-4 w-4" /> Add
                    </button>
                </form>

                <div className="max-h-72 space-y-2 overflow-y-auto">
                    {statuses.map((st, idx) => (
                        <div
                            key={st.id}
                            className="flex items-center justify-between gap-2 rounded-lg border border-slate-200 p-2.5"
                        >
                            <span className="w-6 text-center text-xs font-semibold text-slate-400">
                                #{st.task_status_position}
                            </span>
                            <span
                                className="h-3.5 w-3.5 shrink-0 rounded-full"
                                style={{ backgroundColor: st.task_status_color }}
                            />
                            <input
                                type="text"
                                defaultValue={st.task_status_name}
                                onBlur={(e) => handleRenameBlur(st, e.target.value)}
                                disabled={saving}
                                className="flex-1 rounded border border-transparent px-2 py-1 text-sm font-medium text-slate-800 hover:border-slate-300 focus:border-blue-500 focus:outline-none"
                            />
                            <div className="flex items-center gap-1">
                                <button
                                    type="button"
                                    disabled={saving || idx === 0}
                                    onClick={() => handleMove(idx, -1)}
                                    className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                    title="Move Up"
                                >
                                    <ArrowUp className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    disabled={saving || idx === statuses.length - 1}
                                    onClick={() => handleMove(idx, 1)}
                                    className="rounded p-1 text-slate-600 hover:bg-slate-100 disabled:opacity-30"
                                    title="Move Down"
                                >
                                    <ArrowDown className="h-4 w-4" />
                                </button>
                                <button
                                    type="button"
                                    disabled={saving || statuses.length <= 1}
                                    onClick={() => handleDelete(st)}
                                    className="rounded p-1 text-red-600 hover:bg-red-50 disabled:opacity-30"
                                    title="Delete Status"
                                >
                                    <Trash2 className="h-4 w-4" />
                                </button>
                            </div>
                        </div>
                    ))}
                </div>
            </div>
        </div>
    );
};