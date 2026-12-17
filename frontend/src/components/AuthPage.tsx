import React, { useState } from 'react';
import { Eye, EyeOff, Loader2 } from 'lucide-react';
import appLogo from '../assets/task-management-logo.png';
import { authService } from '../api/services';
import type { User } from '../types';

interface Props {
    onAuthSuccess: (user: User, token: string) => void;
}

export const AuthPage: React.FC<Props> = ({ onAuthSuccess }) => {
    const [mode, setMode] = useState<'login' | 'register'>('login');
    const [name, setName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [showPassword, setShowPassword] = useState(false);
    const [loading, setLoading] = useState(false);
    const [errorMsg, setErrorMsg] = useState('');

    const handleSubmit = async (e: React.FormEvent) => {
        e.preventDefault();
        setErrorMsg('');
        setLoading(true);

        try {
            const res =
                mode === 'login'
                    ? await authService.login({
                        user_email: email.trim(),
                        user_password: password,
                    })
                    : await authService.register({
                        user_name: name.trim(),
                        user_email: email.trim(),
                        user_password: password,
                    });

            localStorage.setItem('token', res.token);
            localStorage.setItem('user', JSON.stringify(res.user));
            onAuthSuccess(res.user, res.token);
        } catch (err: unknown) {
            const message =
                (err as { response?: { data?: { message?: string } } })?.response?.data?.message ||
                (mode === 'login'
                    ? 'Invalid email or password.'
                    : 'Failed to register account. Make sure email is not registered.');
            setErrorMsg(message);
        } finally {
            setLoading(false);
        }
    };

    const toggleMode = () => {
        setMode((prev) => (prev === 'login' ? 'register' : 'login'));
        setErrorMsg('');
    };

    return (
        <div className="flex min-h-screen items-center justify-center bg-slate-50 px-4 py-12">
            <div className="w-full max-w-md rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
                <div className="mb-6 flex flex-col items-center text-center">
                    <img
                        src={appLogo}
                        alt="Task Management App logo"
                        className="mb-3 h-14 w-14 rounded-xl object-contain shadow-sm"
                    />
                    <h1 className="text-2xl font-bold text-slate-900">
                        {mode === 'login' ? 'Sign in to Task Management App' : 'Create New Account'}
                    </h1>
                    <p className="mt-1 text-sm text-slate-500">
                        {mode === 'login'
                            ? 'Manage your daily task progress neatly'
                            : 'Register for free and get automatic workflow status'}
                    </p>
                </div>

                {errorMsg && (
                    <div className="mb-4 rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
                        {errorMsg}
                    </div>
                )}

                <form onSubmit={handleSubmit} className="space-y-4">
                    {mode === 'register' && (
                        <div>
                            <label
                                htmlFor="full-name"
                                className="mb-1.5 block text-sm font-medium text-slate-700"
                            >
                                Full Name
                            </label>
                            <input
                                id="full-name"
                                name="full-name"
                                type="text"
                                autoComplete="name"
                                required
                                minLength={2}
                                value={name}
                                onChange={(e) => setName(e.target.value)}
                                placeholder="e.g., John Doe"
                                className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                            />
                        </div>
                    )}

                    <div>
                        <label
                            htmlFor="email"
                            className="mb-1.5 block text-sm font-medium text-slate-700"
                        >
                            Email
                        </label>
                        <input
                            id="email"
                            name="email"
                            type="email"
                            autoComplete="username"
                            spellCheck={false}
                            required
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            placeholder="your-email@example.com"
                            className="w-full rounded-xl border border-slate-300 px-3.5 py-2.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                        />
                    </div>

                    <div>
                        <label
                            htmlFor="password"
                            className="mb-1.5 block text-sm font-medium text-slate-700"
                        >
                            Password
                        </label>
                        <div className="relative">
                            <input
                                id="password"
                                name="password"
                                type={showPassword ? 'text' : 'password'}
                                autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                                required
                                minLength={6}
                                value={password}
                                onChange={(e) => setPassword(e.target.value)}
                                placeholder="Password must be at least 6 characters"
                                className="w-full rounded-xl border border-slate-300 py-2.5 pr-10 pl-3.5 text-sm text-slate-900 focus:border-blue-500 focus:outline-none"
                            />
                            <button
                                type="button"
                                onClick={() => setShowPassword((prev) => !prev)}
                                aria-label={showPassword ? 'Hide password' : 'Show password'}
                                className="absolute inset-y-0 right-2 flex items-center px-2 text-slate-400 hover:text-slate-600"
                            >
                                {showPassword ? (
                                    <EyeOff className="h-4 w-4" />
                                ) : (
                                    <Eye className="h-4 w-4" />
                                )}
                            </button>
                        </div>
                    </div>

                    <button
                        type="submit"
                        disabled={loading}
                        className="mt-2 inline-flex w-full items-center justify-center gap-2 rounded-xl bg-blue-600 px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-blue-700 disabled:opacity-60"
                    >
                        {loading && <Loader2 className="h-4 w-4 animate-spin" />}
                        {mode === 'login' ? 'Sign In' : 'Register Now'}
                    </button>
                </form>

                <div className="mt-6 text-center text-sm text-slate-600">
                    {mode === 'login' ? 'Don\'t have an account?' : 'Already have an account?'}{' '}
                    <button
                        type="button"
                        onClick={toggleMode}
                        className="font-semibold text-blue-600 hover:underline"
                    >
                        {mode === 'login' ? 'Sign up here' : 'Sign in here'}
                    </button>
                </div>
            </div>
        </div>
    );
};