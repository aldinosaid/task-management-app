import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, CheckCircle2, Info, X } from 'lucide-react';

export interface ToastItem {
    id: string;
    type: 'success' | 'error' | 'info';
    message: string;
}

interface Props {
    toasts: ToastItem[];
    onDismiss: (id: string) => void;
}

export const ToastStack: React.FC<Props> = ({ toasts, onDismiss }) => {
    return (
        <div
            aria-live="polite"
            className="pointer-events-none fixed top-4 right-4 z-50 flex w-full max-w-sm flex-col gap-2.5"
        >
            <AnimatePresence mode="popLayout">
                {toasts.map((toast) => {
                    const styles =
                        toast.type === 'success'
                            ? {
                                  border: 'border-emerald-200/90',
                                  iconBg: 'bg-emerald-100 text-emerald-600',
                                  icon: <CheckCircle2 className="h-4 w-4" />,
                              }
                            : toast.type === 'error'
                              ? {
                                    border: 'border-red-200/90',
                                    iconBg: 'bg-red-100 text-red-600',
                                    icon: <AlertCircle className="h-4 w-4" />,
                                }
                              : {
                                    border: 'border-blue-200/90',
                                    iconBg: 'bg-blue-100 text-blue-600',
                                    icon: <Info className="h-4 w-4" />,
                                };

                    return (
                        <motion.div
                            key={toast.id}
                            layout
                            initial={{ opacity: 0, y: -12, scale: 0.96 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, x: 24, scale: 0.95 }}
                            transition={{ duration: 0.2 }}
                            className={`pointer-events-auto flex items-center gap-3 rounded-xl border ${styles.border} bg-white/95 px-3.5 py-3 shadow-lg backdrop-blur`}
                        >
                            <div
                                className={`flex h-7 w-7 shrink-0 items-center justify-center rounded-lg ${styles.iconBg}`}
                            >
                                {styles.icon}
                            </div>
                            <p className="flex-1 text-sm font-medium text-slate-800">
                                {toast.message}
                            </p>
                            <button
                                type="button"
                                onClick={() => onDismiss(toast.id)}
                                aria-label="Dismiss notification"
                                className="rounded-lg p-1 text-slate-400 transition hover:bg-slate-100 hover:text-slate-600"
                            >
                                <X className="h-4 w-4" />
                            </button>
                        </motion.div>
                    );
                })}
            </AnimatePresence>
        </div>
    );
};
