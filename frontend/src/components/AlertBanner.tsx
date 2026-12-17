import React from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { AlertCircle, X } from 'lucide-react';

interface Props {
    message: string;
    onDismiss?: () => void;
    className?: string;
}

export const AlertBanner: React.FC<Props> = ({
    message,
    onDismiss,
    className = 'mb-4',
}) => {
    return (
        <AnimatePresence initial={false}>
            {message && (
                <motion.div
                    initial={{ opacity: 0, y: -6, scale: 0.98 }}
                    animate={{ opacity: 1, y: 0, scale: 1 }}
                    exit={{ opacity: 0, y: -6, scale: 0.98 }}
                    transition={{ duration: 0.16 }}
                    role="alert"
                    className={`flex items-start gap-2.5 rounded-xl border border-red-200/80 bg-gradient-to-r from-red-50 to-rose-50/70 px-3.5 py-2.5 text-sm text-red-800 shadow-2xs ${className}`}
                >
                    <div className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-red-100 text-red-600">
                        <AlertCircle className="h-3.5 w-3.5" />
                    </div>
                    <p className="flex-1 leading-snug font-medium">{message}</p>
                    {onDismiss && (
                        <button
                            type="button"
                            onClick={onDismiss}
                            aria-label="Dismiss error"
                            className="rounded-md p-0.5 text-red-400 transition hover:bg-red-100 hover:text-red-700"
                        >
                            <X className="h-4 w-4" />
                        </button>
                    )}
                </motion.div>
            )}
        </AnimatePresence>
    );
};
