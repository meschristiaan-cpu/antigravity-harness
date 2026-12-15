import { Head, Link, useForm, usePage } from '@inertiajs/react';
import { type FormEvent } from 'react';

import type { SharedPageProps } from '../../types/kanban';

export default function Login() {
    const { props } = usePage<SharedPageProps>();
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        email: '',
        password: '',
        remember: false,
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/login', {
            onFinish: () => reset('password'),
        });
    };

    const nonFieldError = Object.entries(errors).find(
        ([key, value]) => key !== 'email' && key !== 'password' && key !== 'remember' && Boolean(value),
    )?.[1];

    return (
        <>
            <Head title="Log in — Kanban" />

            <div className="flex min-h-screen flex-col bg-[#f8f8f7] px-4 py-10 text-[#1b1b18] sm:px-6">
                <div className="mx-auto flex w-full max-w-md flex-1 flex-col justify-center">
                    <div className="mb-6 flex items-center justify-between">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2 rounded-lg text-sm font-semibold text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            <span
                                aria-hidden="true"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1b1b18] text-xs font-semibold text-white"
                            >
                                K
                            </span>
                            <span>Kanban</span>
                        </Link>
                        <Link
                            href="/"
                            className="rounded-md text-xs font-medium text-[#706f6c] transition hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            ← Back to home
                        </Link>
                    </div>

                    <main className="rounded-2xl border border-[#e5e5e0] bg-white p-6 shadow-sm sm:p-8">
                        <h1 className="text-xl font-semibold tracking-tight text-[#1b1b18]">
                            Log in to your workspace
                        </h1>
                        <p className="mt-1.5 text-sm text-[#706f6c]">
                            Access your personal Kanban boards and task columns.
                        </p>

                        {props.status && (
                            <div
                                role="status"
                                className="mt-4 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-xs font-medium text-emerald-800"
                            >
                                {props.status}
                            </div>
                        )}

                        {nonFieldError && (
                            <div
                                role="alert"
                                className="mt-4 rounded-lg border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs font-medium text-red-700"
                            >
                                {nonFieldError}
                            </div>
                        )}

                        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                            <div>
                                <label htmlFor="email" className="block text-sm font-medium text-[#1b1b18]">
                                    Email
                                </label>
                                <input
                                    id="email"
                                    name="email"
                                    type="email"
                                    autoComplete="email"
                                    value={data.email}
                                    onChange={(event) => {
                                        setData('email', event.target.value);
                                        if (errors.email) {
                                            clearErrors('email');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.email)}
                                    aria-describedby={errors.email ? 'login-email-error' : undefined}
                                    placeholder="you@example.com"
                                    className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                                />
                                {errors.email && (
                                    <p
                                        id="login-email-error"
                                        role="alert"
                                        className="mt-1.5 text-xs font-medium text-red-600"
                                    >
                                        {errors.email}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label htmlFor="password" className="block text-sm font-medium text-[#1b1b18]">
                                    Password
                                </label>
                                <input
                                    id="password"
                                    name="password"
                                    type="password"
                                    autoComplete="current-password"
                                    value={data.password}
                                    onChange={(event) => {
                                        setData('password', event.target.value);
                                        if (errors.password) {
                                            clearErrors('password');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.password)}
                                    aria-describedby={errors.password ? 'login-password-error' : undefined}
                                    placeholder="••••••••"
                                    className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                                />
                                {errors.password && (
                                    <p
                                        id="login-password-error"
                                        role="alert"
                                        className="mt-1.5 text-xs font-medium text-red-600"
                                    >
                                        {errors.password}
                                    </p>
                                )}
                            </div>

                            <div className="flex items-center gap-2">
                                <input
                                    id="remember"
                                    name="remember"
                                    type="checkbox"
                                    checked={data.remember}
                                    onChange={(event) => setData('remember', event.target.checked)}
                                    className="h-4 w-4 rounded border-[#d8d8d2] text-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18] focus:ring-offset-1"
                                />
                                <label htmlFor="remember" className="text-sm text-[#706f6c]">
                                    Remember me
                                </label>
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="inline-flex w-full items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {processing ? 'Logging in...' : 'Log in'}
                            </button>
                        </form>

                        <p className="mt-6 border-t border-[#f0f0ec] pt-5 text-center text-sm text-[#706f6c]">
                            Need an account?{' '}
                            <Link
                                href="/register"
                                className="font-medium text-[#1b1b18] underline underline-offset-4 hover:text-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none"
                            >
                                Create account
                            </Link>
                        </p>
                    </main>
                </div>
            </div>
        </>
    );
}
