import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useRef, useState } from 'react';

import ConfirmModal from '../../components/ConfirmModal';
import type { BoardSummary, SharedPageProps } from '../../types/kanban';

interface BoardsIndexProps {
    boards: BoardSummary[];
}

export default function Index({ boards }: BoardsIndexProps) {
    const { props } = usePage<SharedPageProps>();
    const user = props.auth.user;
    const createInputRef = useRef<HTMLInputElement>(null);

    const [boardToDelete, setBoardToDelete] = useState<BoardSummary | null>(null);
    const [deletingBoard, setDeletingBoard] = useState(false);
    const [loggingOut, setLoggingOut] = useState(false);

    const { data, setData, post, processing, errors, reset, clearErrors } = useForm({
        name: '',
    });

    const handleCreateBoard = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/boards', {
            onSuccess: () => reset(),
        });
    };

    const focusCreateInput = () => {
        createInputRef.current?.scrollIntoView({ behavior: 'smooth', block: 'center' });
        createInputRef.current?.focus();
    };

    const handleConfirmDelete = () => {
        if (!boardToDelete) {
            return;
        }
        setDeletingBoard(true);
        router.delete(`/boards/${boardToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingBoard(false),
            onSuccess: () => setBoardToDelete(null),
        });
    };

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
            <Head title="Boards — Kanban" />

            <div className="min-h-screen bg-[#f8f8f7] text-[#1b1b18]">
                <header className="border-b border-[#e5e5e0] bg-white">
                    <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 px-4 py-3.5 sm:px-6">
                        <div className="flex items-center gap-3">
                            <Link
                                href="/"
                                className="inline-flex items-center gap-2 rounded-lg text-base font-semibold tracking-tight text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                            >
                                <span
                                    aria-hidden="true"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-lg bg-[#1b1b18] text-xs font-semibold text-white"
                                >
                                    K
                                </span>
                                <span>Kanban</span>
                            </Link>
                        </div>

                        <div className="flex flex-wrap items-center gap-3">
                            {user && (
                                <div className="text-right">
                                    <p className="text-sm font-medium text-[#1b1b18]">{user.name}</p>
                                    <p className="text-xs text-[#706f6c]">{user.email}</p>
                                </div>
                            )}
                            <button
                                type="button"
                                disabled={loggingOut}
                                onClick={handleLogout}
                                className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-3.5 py-1.5 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {loggingOut ? 'Logging out...' : 'Log out'}
                            </button>
                        </div>
                    </div>
                </header>

                <main className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
                    {props.status && (
                        <div
                            role="status"
                            className="mb-6 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800"
                        >
                            {props.status}
                        </div>
                    )}

                    <div className="flex flex-col gap-6 md:flex-row md:items-end md:justify-between">
                        <div>
                            <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">Your boards</h1>
                            <p className="mt-1 text-sm text-[#706f6c]">
                                Open an existing board or create a new workspace with default Kanban columns.
                            </p>
                        </div>

                        <form noValidate onSubmit={handleCreateBoard} className="w-full md:w-auto md:min-w-[360px]">
                            <label htmlFor="new-board-name" className="block text-xs font-medium text-[#706f6c]">
                                New board name
                            </label>
                            <div className="mt-1.5 flex flex-col gap-2 sm:flex-row">
                                <input
                                    ref={createInputRef}
                                    id="new-board-name"
                                    name="name"
                                    type="text"
                                    value={data.name}
                                    onChange={(event) => {
                                        setData('name', event.target.value);
                                        if (errors.name) {
                                            clearErrors('name');
                                        }
                                    }}
                                    aria-invalid={Boolean(errors.name)}
                                    aria-describedby={errors.name ? 'create-board-error' : undefined}
                                    placeholder="e.g. Product Roadmap"
                                    className="block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                                />
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex shrink-0 items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {processing ? 'Creating...' : 'Create board'}
                                </button>
                            </div>
                            {errors.name && (
                                <p
                                    id="create-board-error"
                                    role="alert"
                                    className="mt-1.5 text-xs font-medium text-red-600"
                                >
                                    {errors.name}
                                </p>
                            )}
                        </form>
                    </div>

                    {boards.length === 0 ? (
                        <section
                            aria-label="Empty boards workspace"
                            className="mt-10 rounded-2xl border border-dashed border-[#d8d8d2] bg-white px-6 py-14 text-center"
                        >
                            <h2 className="text-lg font-semibold text-[#1b1b18]">No boards yet</h2>
                            <p className="mx-auto mt-2 max-w-md text-sm text-[#706f6c]">
                                Create your first Kanban board to get started. Every new board includes To Do, In
                                Progress, and Done columns out of the box.
                            </p>
                            <button
                                type="button"
                                onClick={focusCreateInput}
                                className="mt-6 inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-5 py-2.5 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                            >
                                Create your first board
                            </button>
                        </section>
                    ) : (
                        <section aria-label="Boards list" className="mt-8 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
                            {boards.map((board) => (
                                <article
                                    key={board.id}
                                    className="flex flex-col justify-between rounded-xl border border-[#e5e5e0] bg-white p-5 shadow-sm transition hover:border-[#c8c8c0]"
                                >
                                    <div>
                                        <h2 className="text-base font-semibold text-[#1b1b18]">
                                            <Link
                                                href={`/boards/${board.id}`}
                                                className="rounded hover:underline focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none"
                                            >
                                                {board.name}
                                            </Link>
                                        </h2>
                                        <p className="mt-1.5 text-xs font-medium text-[#706f6c]">
                                            {board.columns_count} {board.columns_count === 1 ? 'column' : 'columns'} ·{' '}
                                            {board.cards_count} {board.cards_count === 1 ? 'card' : 'cards'}
                                        </p>
                                    </div>

                                    <div className="mt-5 flex items-center justify-between gap-2 border-t border-[#f0f0ec] pt-3.5">
                                        <Link
                                            href={`/boards/${board.id}`}
                                            className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-3.5 py-1.5 text-xs font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                                        >
                                            Open board
                                        </Link>
                                        <button
                                            type="button"
                                            onClick={() => setBoardToDelete(board)}
                                            aria-label={`Delete board ${board.name}`}
                                            className="inline-flex items-center justify-center rounded-lg border border-[#e5e5e0] bg-white px-3 py-1.5 text-xs font-medium text-[#706f6c] transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 focus-visible:outline-none"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </article>
                            ))}
                        </section>
                    )}
                </main>
            </div>

            <ConfirmModal
                open={boardToDelete !== null}
                title={boardToDelete ? `Delete board "${boardToDelete.name}"?` : 'Delete board?'}
                description={
                    boardToDelete
                        ? `This will permanently delete "${boardToDelete.name}", all ${boardToDelete.columns_count} column(s), and all ${boardToDelete.cards_count} card(s) inside it. This action cannot be undone.`
                        : ''
                }
                confirmLabel="Delete board"
                processingLabel="Deleting..."
                processing={deletingBoard}
                onConfirm={handleConfirmDelete}
                onClose={() => {
                    if (!deletingBoard) {
                        setBoardToDelete(null);
                    }
                }}
            />
        </>
    );
}
