import { Head, Link, useForm } from '@inertiajs/react';
import { type FormEvent } from 'react';

export default function Register() {
    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        name: '',
        email: '',
        password: '',
        password_confirmation: '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/register', {
            onFinish: () => reset('password', 'password_confirmation'),
        });
    };

    return (
        <>
            <Head title="Create account — Kanban" />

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
                        <h1 className="text-xl font-semibold tracking-tight text-[#1b1b18]">Create your account</h1>
                        <p className="mt-1.5 text-sm text-[#706f6c]">
                            Start organizing your work with private Kanban boards.
                        </p>

                        <form noValidate onSubmit={handleSubmit} className="mt-6 space-y-4">
                            <div>
                                <label htmlFor="name" className="block text-sm font-medium text-[#1b1b18]">
                                    Name
                                </label>
                                <input
                                    id="name"
                                    name="name"
                                    type="text"
                                    autoComplete="name"
                                    value={data.name}
                                    onChange={(event) => {
                                        setData('name', event.target.value);
                                        if (errors.name) {
                                            clearErrors('name');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.name)}
                                    aria-describedby={errors.name ? 'register-name-error' : undefined}
                                    placeholder="Ada Lovelace"
                                    className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                                />
                                {errors.name && (
                                    <p
                                        id="register-name-error"
                                        role="alert"
                                        className="mt-1.5 text-xs font-medium text-red-600"
                                    >
                                        {errors.name}
                                    </p>
                                )}
                            </div>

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
                                    aria-describedby={errors.email ? 'register-email-error' : undefined}
                                    placeholder="ada@example.com"
                                    className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                                />
                                {errors.email && (
                                    <p
                                        id="register-email-error"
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
                                    autoComplete="new-password"
                                    value={data.password}
                                    onChange={(event) => {
                                        setData('password', event.target.value);
                                        if (errors.password) {
                                            clearErrors('password');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.password)}
                                    aria-describedby={errors.password ? 'register-password-error' : undefined}
                                    placeholder="At least 8 characters"
                                    className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                                />
                                {errors.password && (
                                    <p
                                        id="register-password-error"
                                        role="alert"
                                        className="mt-1.5 text-xs font-medium text-red-600"
                                    >
                                        {errors.password}
                                    </p>
                                )}
                            </div>

                            <div>
                                <label
                                    htmlFor="password_confirmation"
                                    className="block text-sm font-medium text-[#1b1b18]"
                                >
                                    Confirm password
                                </label>
                                <input
                                    id="password_confirmation"
                                    name="password_confirmation"
                                    type="password"
                                    autoComplete="new-password"
                                    value={data.password_confirmation}
                                    onChange={(event) => {
                                        setData('password_confirmation', event.target.value);
                                        if (errors.password_confirmation) {
                                            clearErrors('password_confirmation');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.password_confirmation)}
                                    aria-describedby={
                                        errors.password_confirmation ? 'register-password-confirm-error' : undefined
                                    }
                                    placeholder="Re-enter password"
                                    className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                                />
                                {errors.password_confirmation && (
                                    <p
                                        id="register-password-confirm-error"
                                        role="alert"
                                        className="mt-1.5 text-xs font-medium text-red-600"
                                    >
                                        {errors.password_confirmation}
                                    </p>
                                )}
                            </div>

                            <button
                                type="submit"
                                disabled={processing}
                                className="inline-flex w-full items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2.5 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {processing ? 'Creating account...' : 'Create account'}
                            </button>
                        </form>

                        <p className="mt-6 border-t border-[#f0f0ec] pt-5 text-center text-sm text-[#706f6c]">
                            Already have an account?{' '}
                            <Link
                                href="/login"
                                className="font-medium text-[#1b1b18] underline underline-offset-4 hover:text-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none"
                            >
                                Log in
                            </Link>
                        </p>
                    </main>
                </div>
            </div>
        </>
    );
}
