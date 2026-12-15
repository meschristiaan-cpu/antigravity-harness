import { Head, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

import type { SharedPageProps } from '../types/kanban';

export default function Welcome() {
    const { props } = usePage<SharedPageProps>();
    const user = props.auth.user;
    const [loggingOut, setLoggingOut] = useState(false);

    const handleLogout = () => {
        setLoggingOut(true);
        router.post(
            '/logout',
            {},
            {
                onFinish: () => setLoggingOut(false),
            },
        );
    };

    return (
        <>
            <Head title="Kanban" />

            <div className="min-h-screen bg-[#FDFDFC] text-[#1b1b18]">
                <header className="border-b border-[#e5e5e0] bg-white/80 backdrop-blur-sm">
                    <div className="mx-auto flex max-w-6xl items-center justify-between gap-4 px-4 py-4 sm:px-6">
                        <Link
                            href="/"
                            className="inline-flex items-center gap-2.5 rounded-lg text-base font-semibold tracking-tight text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            <span
                                aria-hidden="true"
                                className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1b1b18] text-xs font-semibold text-white"
                            >
                                K
                            </span>
                            <span>Kanban</span>
                        </Link>

                        <nav aria-label="Primary" className="flex items-center gap-2.5">
                            {user ? (
                                <>
                                    <Link
                                        href="/boards"
                                        className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                                    >
                                        Go to Boards
                                    </Link>
                                    <button
                                        type="button"
                                        disabled={loggingOut}
                                        onClick={handleLogout}
                                        className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-3.5 py-2 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {loggingOut ? 'Logging out...' : 'Log out'}
                                    </button>
                                </>
                            ) : (
                                <>
                                    <Link
                                        href="/login"
                                        className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-3.5 py-2 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                                    >
                                        Log in
                                    </Link>
                                    <Link
                                        href="/register"
                                        className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-3.5 py-2 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                                    >
                                        Create account
                                    </Link>
                                </>
                            )}
                        </nav>
                    </div>
                </header>

                <main className="mx-auto max-w-6xl px-4 py-12 sm:px-6 lg:py-20">
                    <div className="grid items-center gap-10 lg:grid-cols-12 lg:gap-12">
                        <div className="lg:col-span-6">
                            <p className="inline-flex items-center gap-2 rounded-full border border-[#e5e5e0] bg-white px-3 py-1 text-xs font-medium text-[#706f6c]">
                                <span className="h-1.5 w-1.5 rounded-full bg-emerald-600" />
                                Personal task boards &amp; workflow lanes
                            </p>

                            <h1 className="mt-5 font-serif text-4xl leading-tight tracking-tight text-[#1b1b18] sm:text-5xl">
                                Move work from To Do to Done with calm clarity.
                            </h1>

                            <p className="mt-4 max-w-xl text-base leading-relaxed text-[#706f6c]">
                                Create focused Kanban boards, organize columns, and prioritize cards in your own private
                                workspace—fast, keyboard-accessible, and persisted cleanly in SQLite.
                            </p>

                            <div className="mt-8 flex flex-wrap items-center gap-3">
                                {user ? (
                                    <>
                                        <Link
                                            href="/boards"
                                            className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                                        >
                                            Go to Boards
                                        </Link>
                                        <button
                                            type="button"
                                            disabled={loggingOut}
                                            onClick={handleLogout}
                                            className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-5 py-2.5 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {loggingOut ? 'Logging out...' : 'Log out'}
                                        </button>
                                    </>
                                ) : (
                                    <>
                                        <Link
                                            href="/register"
                                            className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                                        >
                                            Create account
                                        </Link>
                                        <Link
                                            href="/login"
                                            className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-5 py-2.5 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                                        >
                                            Log in
                                        </Link>
                                    </>
                                )}
                            </div>

                            <dl className="mt-10 grid grid-cols-1 gap-4 border-t border-[#e5e5e0] pt-8 sm:grid-cols-3">
                                <div>
                                    <dt className="text-xs font-semibold tracking-wide text-[#1b1b18] uppercase">
                                        Instant setup
                                    </dt>
                                    <dd className="mt-1 text-xs leading-relaxed text-[#706f6c]">
                                        Every new board begins with To Do, In Progress, and Done lanes.
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs font-semibold tracking-wide text-[#1b1b18] uppercase">
                                        Accessible moves
                                    </dt>
                                    <dd className="mt-1 text-xs leading-relaxed text-[#706f6c]">
                                        Reorder within a lane or move across columns with one click.
                                    </dd>
                                </div>
                                <div>
                                    <dt className="text-xs font-semibold tracking-wide text-[#1b1b18] uppercase">
                                        Private by default
                                    </dt>
                                    <dd className="mt-1 text-xs leading-relaxed text-[#706f6c]">
                                        Strict account isolation keeps every board scoped to its owner.
                                    </dd>
                                </div>
                            </dl>
                        </div>

                        <div className="lg:col-span-6">
                            <div
                                aria-hidden="true"
                                className="rounded-2xl border border-[#e5e5e0] bg-[#f8f8f7] p-4 shadow-[0_12px_32px_-16px_rgba(27,27,24,0.12)] sm:p-5"
                            >
                                <div className="mb-3 flex items-center justify-between border-b border-[#e5e5e0] pb-3">
                                    <span className="text-sm font-semibold text-[#1b1b18]">Product Launch</span>
                                    <span className="rounded-full bg-white px-2.5 py-0.5 text-xs font-medium text-[#706f6c] ring-1 ring-[#e5e5e0]">
                                        3 lanes
                                    </span>
                                </div>

                                <div className="grid gap-3 sm:grid-cols-3">
                                    <div className="rounded-xl border border-[#e5e5e0] bg-white p-3">
                                        <div className="flex items-center justify-between">
                                            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1b1b18]">
                                                <span className="h-2 w-2 rounded-full bg-stone-500" />
                                                To Do
                                            </span>
                                            <span className="text-[11px] font-medium text-[#706f6c]">2</span>
                                        </div>
                                        <div className="mt-2.5 space-y-2">
                                            <div className="rounded-lg border border-[#e5e5e0] bg-[#FDFDFC] p-2.5">
                                                <p className="text-xs font-medium text-[#1b1b18]">
                                                    Draft onboarding copy
                                                </p>
                                                <p className="mt-1 text-[11px] text-[#706f6c]">
                                                    Empty state &amp; tips
                                                </p>
                                            </div>
                                            <div className="rounded-lg border border-[#e5e5e0] bg-[#FDFDFC] p-2.5">
                                                <p className="text-xs font-medium text-[#1b1b18]">
                                                    Audit keyboard focus
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-[#e5e5e0] bg-white p-3">
                                        <div className="flex items-center justify-between">
                                            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1b1b18]">
                                                <span className="h-2 w-2 rounded-full bg-sky-600" />
                                                In Progress
                                            </span>
                                            <span className="text-[11px] font-medium text-[#706f6c]">1</span>
                                        </div>
                                        <div className="mt-2.5 space-y-2">
                                            <div className="rounded-lg border border-[#e5e5e0] bg-[#FDFDFC] p-2.5">
                                                <p className="text-xs font-medium text-[#1b1b18]">
                                                    Build board workspace
                                                </p>
                                                <p className="mt-1 text-[11px] text-[#706f6c]">
                                                    Columns, modals &amp; moves
                                                </p>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="rounded-xl border border-[#e5e5e0] bg-white p-3">
                                        <div className="flex items-center justify-between">
                                            <span className="flex items-center gap-1.5 text-xs font-semibold text-[#1b1b18]">
                                                <span className="h-2 w-2 rounded-full bg-emerald-600" />
                                                Done
                                            </span>
                                            <span className="text-[11px] font-medium text-[#706f6c]">1</span>
                                        </div>
                                        <div className="mt-2.5 space-y-2">
                                            <div className="rounded-lg border border-[#e5e5e0] bg-[#FDFDFC] p-2.5">
                                                <p className="text-xs font-medium text-[#1b1b18]">
                                                    SQLite schema &amp; auth
                                                </p>
                                            </div>
                                        </div>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </main>
            </div>
        </>
    );
}
