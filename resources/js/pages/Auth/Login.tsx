import { Form, Head, Link, usePage } from '@inertiajs/react';

import AlertBanner from '@/components/AlertBanner';
import type { SharedPageProps } from '@/types/auth';

interface LoginFormValues {
    email: string;
    password: string;
    remember?: string | boolean;
}

export default function Login() {
    const page = usePage<SharedPageProps>();
    const flashStatus = typeof page.flash?.status === 'string' ? page.flash.status : null;
    const bannerStatus = page.props.status ?? flashStatus;

    return (
        <div className="flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[#FDFDFC] px-4 py-10 font-sans text-[#1b1b18]">
            <Head title="Inloggen — KantoorSchoon" />

            <main className="flex w-full max-w-md flex-col gap-6">
                <div className="flex flex-col items-center gap-2 text-center">
                    <div className="flex items-center gap-2.5">
                        <span
                            aria-hidden="true"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F53003] text-sm font-bold text-white"
                        >
                            KS
                        </span>
                        <span className="text-xl font-semibold tracking-tight text-[#1b1b18]">KantoorSchoon</span>
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">Inloggen</h1>
                    <p className="text-sm text-[#5c5b57]">
                        Log in met je zakelijke account van je schoonmaakorganisatie.
                    </p>
                </div>

                {bannerStatus ? <AlertBanner variant="success" message={bannerStatus} /> : null}

                <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs">
                    <Form<LoginFormValues>
                        action="/login"
                        method="post"
                        noValidate
                        transform={(data) => ({
                            email: data.email ?? '',
                            password: data.password ?? '',
                            remember: Boolean(data.remember),
                        })}
                        className="flex flex-col gap-4"
                    >
                        {({ errors, processing }) => (
                            <>
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="email" className="text-sm font-medium text-[#1b1b18]">
                                        E-mailadres
                                    </label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        autoComplete="email"
                                        autoFocus
                                        aria-invalid={Boolean(errors.email)}
                                        aria-describedby={errors.email ? 'email-error' : undefined}
                                        placeholder="naam@organisatie.nl"
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.email ? (
                                        <p id="email-error" role="alert" className="text-xs font-medium text-red-700">
                                            {errors.email}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="password" className="text-sm font-medium text-[#1b1b18]">
                                        Wachtwoord
                                    </label>
                                    <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        autoComplete="current-password"
                                        aria-invalid={Boolean(errors.password)}
                                        aria-describedby={errors.password ? 'password-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.password ? (
                                        <p
                                            id="password-error"
                                            role="alert"
                                            className="text-xs font-medium text-red-700"
                                        >
                                            {errors.password}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex items-center gap-2.5 pt-1">
                                    <input
                                        id="remember"
                                        name="remember"
                                        type="checkbox"
                                        value="1"
                                        className="h-4 w-4 rounded border-stone-300 text-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                                    />
                                    <label htmlFor="remember" className="text-sm text-[#5c5b57]">
                                        Ingelogd blijven
                                    </label>
                                </div>

                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="mt-2 inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2f2f2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {processing ? 'Bezig met inloggen...' : 'Inloggen'}
                                </button>
                            </>
                        )}
                    </Form>
                </div>

                <p className="text-center text-sm text-[#5c5b57]">
                    Nieuw bij KantoorSchoon?{' '}
                    <Link
                        href="/register"
                        className="font-medium text-[#1b1b18] underline decoration-[#1b1b18]/30 underline-offset-4 transition hover:decoration-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                    >
                        Organisatie registreren
                    </Link>
                </p>
            </main>
        </div>
    );
}
