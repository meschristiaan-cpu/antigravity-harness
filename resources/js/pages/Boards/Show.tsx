import { Head, Link, router, useForm, usePage } from '@inertiajs/react';
import { type FormEvent, useId, useState } from 'react';

import BoardColumn from '../../components/BoardColumn';
import CardEditModal from '../../components/CardEditModal';
import ConfirmModal from '../../components/ConfirmModal';
import NewBoardModal from '../../components/NewBoardModal';
import type { BoardDetail, BoardSummary, CardItem, ColumnItem, SharedPageProps } from '../../types/kanban';

interface BoardsShowProps {
    board: BoardDetail;
    boards: BoardSummary[];
}

function BoardWorkspace({ board, boards }: BoardsShowProps) {
    const { props } = usePage<SharedPageProps>();
    const user = props.auth.user;
    const renameBoardErrorId = useId();
    const addColumnInputId = useId();
    const addColumnErrorId = useId();

    const [isRenamingBoard, setIsRenamingBoard] = useState(false);
    const [showNewBoardModal, setShowNewBoardModal] = useState(false);
    const [confirmDeleteBoard, setConfirmDeleteBoard] = useState(false);
    const [deletingBoard, setDeletingBoard] = useState(false);
    const [editingCard, setEditingCard] = useState<CardItem | null>(null);
    const [cardToDelete, setCardToDelete] = useState<CardItem | null>(null);
    const [deletingCard, setDeletingCard] = useState(false);
    const [columnToDelete, setColumnToDelete] = useState<ColumnItem | null>(null);
    const [deletingColumn, setDeletingColumn] = useState(false);
    const [movingCardId, setMovingCardId] = useState<number | null>(null);
    const [loggingOut, setLoggingOut] = useState(false);

    const renameBoardForm = useForm({
        name: board.name,
    });

    const addColumnForm = useForm({
        name: '',
    });

    const orderedColumns = [...board.columns].sort((a, b) => a.position - b.position);

    const startRenameBoard = () => {
        renameBoardForm.setData('name', board.name);
        renameBoardForm.clearErrors();
        setIsRenamingBoard(true);
    };

    const cancelRenameBoard = () => {
        renameBoardForm.setData('name', board.name);
        renameBoardForm.clearErrors();
        setIsRenamingBoard(false);
    };

    const submitRenameBoard = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        renameBoardForm.patch(`/boards/${board.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setIsRenamingBoard(false);
            },
        });
    };

    const submitAddColumn = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        addColumnForm.post(`/boards/${board.id}/columns`, {
            preserveScroll: true,
            onSuccess: () => {
                addColumnForm.reset();
            },
        });
    };

    const handleMoveCard = (cardId: number, columnId: number, position: number) => {
        setMovingCardId(cardId);
        router.patch(
            `/cards/${cardId}/move`,
            { column_id: columnId, position },
            {
                preserveScroll: true,
                onFinish: () => setMovingCardId(null),
            },
        );
    };

    const handleConfirmDeleteBoard = () => {
        setDeletingBoard(true);
        router.delete(`/boards/${board.id}`, {
            onFinish: () => setDeletingBoard(false),
            onSuccess: () => setConfirmDeleteBoard(false),
        });
    };

    const handleConfirmDeleteColumn = () => {
        if (!columnToDelete) {
            return;
        }
        setDeletingColumn(true);
        router.delete(`/columns/${columnToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingColumn(false),
            onSuccess: () => setColumnToDelete(null),
        });
    };

    const handleConfirmDeleteCard = () => {
        if (!cardToDelete) {
            return;
        }
        setDeletingCard(true);
        router.delete(`/cards/${cardToDelete.id}`, {
            preserveScroll: true,
            onFinish: () => setDeletingCard(false),
            onSuccess: () => setCardToDelete(null),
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
        <div className="flex min-h-screen flex-col bg-[#f8f8f7] text-[#1b1b18]">
            <header className="border-b border-[#e5e5e0] bg-white">
                <div className="mx-auto flex max-w-[1600px] flex-col gap-3 px-4 py-3.5 sm:px-6 lg:flex-row lg:items-center lg:justify-between">
                    <div className="flex min-w-0 flex-wrap items-center gap-2.5 sm:gap-3">
                        <Link
                            href="/boards"
                            className="inline-flex shrink-0 items-center gap-1.5 rounded-lg border border-[#e5e5e0] bg-[#f8f8f7] px-2.5 py-1.5 text-xs font-medium text-[#1b1b18] transition hover:bg-[#eeeee9] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            ← All Boards
                        </Link>

                        {isRenamingBoard ? (
                            <form
                                noValidate
                                onSubmit={submitRenameBoard}
                                className="flex min-w-0 flex-wrap items-start gap-2"
                            >
                                <div>
                                    <input
                                        type="text"
                                        value={renameBoardForm.data.name}
                                        onChange={(event) => {
                                            renameBoardForm.setData('name', event.target.value);
                                            if (renameBoardForm.errors.name) {
                                                renameBoardForm.clearErrors('name');
                                            }
                                        }}
                                        aria-label="Board name"
                                        aria-invalid={Boolean(renameBoardForm.errors.name)}
                                        aria-describedby={renameBoardForm.errors.name ? renameBoardErrorId : undefined}
                                        className="w-52 max-w-full rounded-lg border border-[#1b1b18] bg-white px-2.5 py-1 text-sm font-semibold text-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none sm:w-64"
                                    />
                                    {renameBoardForm.errors.name && (
                                        <p
                                            id={renameBoardErrorId}
                                            role="alert"
                                            className="mt-1 text-xs font-medium text-red-600"
                                        >
                                            {renameBoardForm.errors.name}
                                        </p>
                                    )}
                                </div>
                                <div className="flex items-center gap-1.5">
                                    <button
                                        type="submit"
                                        disabled={renameBoardForm.processing}
                                        className="rounded-lg bg-[#1b1b18] px-3 py-1.5 text-xs font-medium text-white hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:opacity-50"
                                    >
                                        {renameBoardForm.processing ? 'Saving...' : 'Save'}
                                    </button>
                                    <button
                                        type="button"
                                        disabled={renameBoardForm.processing}
                                        onClick={cancelRenameBoard}
                                        className="rounded-lg border border-[#d8d8d2] bg-white px-3 py-1.5 text-xs font-medium text-[#706f6c] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:opacity-50"
                                    >
                                        Cancel
                                    </button>
                                </div>
                            </form>
                        ) : (
                            <div className="flex min-w-0 items-center gap-2">
                                <h1
                                    className="truncate text-lg font-semibold tracking-tight text-[#1b1b18]"
                                    title={board.name}
                                >
                                    {board.name}
                                </h1>
                                <button
                                    type="button"
                                    onClick={startRenameBoard}
                                    className="shrink-0 rounded-md border border-[#e5e5e0] bg-white px-2 py-1 text-xs font-medium text-[#706f6c] transition hover:bg-[#f8f8f7] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none"
                                >
                                    Rename
                                </button>
                            </div>
                        )}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        <div className="flex items-center gap-1.5">
                            <label htmlFor="board-switcher" className="sr-only">
                                Switch board
                            </label>
                            <select
                                id="board-switcher"
                                aria-label="Switch board"
                                value={String(board.id)}
                                onChange={(event) => {
                                    const nextId = event.target.value;
                                    if (nextId && Number(nextId) !== board.id) {
                                        router.visit(`/boards/${nextId}`);
                                    }
                                }}
                                className="max-w-[180px] rounded-lg border border-[#d8d8d2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1b1b18] focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none sm:max-w-[220px]"
                            >
                                {boards.map((item) => (
                                    <option key={item.id} value={String(item.id)}>
                                        {item.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        <button
                            type="button"
                            onClick={() => setShowNewBoardModal(true)}
                            className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            + New Board
                        </button>

                        <button
                            type="button"
                            onClick={() => setConfirmDeleteBoard(true)}
                            className="inline-flex items-center justify-center rounded-lg border border-[#e5e5e0] bg-white px-3 py-1.5 text-xs font-medium text-[#706f6c] transition hover:border-red-200 hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:ring-offset-2 focus-visible:outline-none"
                        >
                            Delete board
                        </button>

                        <div className="flex items-center gap-2 border-l border-[#e5e5e0] pl-2.5">
                            {user && <span className="text-xs font-medium text-[#706f6c]">{user.name}</span>}
                            <button
                                type="button"
                                disabled={loggingOut}
                                onClick={handleLogout}
                                className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-2.5 py-1.5 text-xs font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {loggingOut ? 'Logging out...' : 'Log out'}
                            </button>
                        </div>
                    </div>
                </div>
            </header>

            <main className="mx-auto flex w-full max-w-[1600px] flex-1 flex-col overflow-hidden px-4 py-5 sm:px-6">
                {props.status && (
                    <div
                        role="status"
                        className="mb-4 rounded-lg border border-emerald-200 bg-emerald-50 px-4 py-2.5 text-xs font-medium text-emerald-800"
                    >
                        {props.status}
                    </div>
                )}

                <div className="flex flex-1 snap-x snap-mandatory items-start gap-4 overflow-x-auto pb-6 sm:snap-none">
                    {orderedColumns.map((column, colIndex) => {
                        const prevColumn = colIndex > 0 ? orderedColumns[colIndex - 1] : null;
                        const nextColumn = colIndex < orderedColumns.length - 1 ? orderedColumns[colIndex + 1] : null;

                        return (
                            <BoardColumn
                                key={column.id}
                                column={column}
                                colIndex={colIndex}
                                totalColumns={orderedColumns.length}
                                prevColumnId={prevColumn ? prevColumn.id : null}
                                prevColumnCardCount={prevColumn ? prevColumn.cards.length : 0}
                                nextColumnId={nextColumn ? nextColumn.id : null}
                                nextColumnCardCount={nextColumn ? nextColumn.cards.length : 0}
                                movingCardId={movingCardId}
                                onMoveCard={handleMoveCard}
                                onEditCard={(card) => setEditingCard(card)}
                                onDeleteCard={(card) => setCardToDelete(card)}
                                onDeleteColumn={(col) => setColumnToDelete(col)}
                            />
                        );
                    })}

                    <section
                        aria-label="Add column"
                        className="w-[min(18rem,calc(100vw-2.5rem))] shrink-0 snap-start rounded-xl border border-dashed border-[#d8d8d2] bg-white/80 p-3.5 sm:w-72"
                    >
                        <form noValidate onSubmit={submitAddColumn} className="space-y-2.5">
                            <label htmlFor={addColumnInputId} className="block text-xs font-semibold text-[#1b1b18]">
                                Add column
                            </label>
                            <input
                                id={addColumnInputId}
                                type="text"
                                value={addColumnForm.data.name}
                                onChange={(event) => {
                                    addColumnForm.setData('name', event.target.value);
                                    if (addColumnForm.errors.name) {
                                        addColumnForm.clearErrors('name');
                                    }
                                }}
                                placeholder="Column name (e.g. QA Review)"
                                aria-invalid={Boolean(addColumnForm.errors.name)}
                                aria-describedby={addColumnForm.errors.name ? addColumnErrorId : undefined}
                                className="block w-full rounded-lg border border-[#d8d8d2] bg-white px-2.5 py-1.5 text-sm text-[#1b1b18] placeholder-[#706f6c]/75 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                            />
                            {addColumnForm.errors.name && (
                                <p id={addColumnErrorId} role="alert" className="text-xs font-medium text-red-600">
                                    {addColumnForm.errors.name}
                                </p>
                            )}
                            <button
                                type="submit"
                                disabled={addColumnForm.processing}
                                className="inline-flex w-full items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-3 py-1.5 text-xs font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                            >
                                {addColumnForm.processing ? 'Adding...' : '+ Add Column'}
                            </button>
                        </form>
                    </section>
                </div>
            </main>

            {editingCard && (
                <CardEditModal key={editingCard.id} card={editingCard} onClose={() => setEditingCard(null)} />
            )}

            <NewBoardModal open={showNewBoardModal} onClose={() => setShowNewBoardModal(false)} />

            <ConfirmModal
                open={confirmDeleteBoard}
                title={`Delete board "${board.name}"?`}
                description={`This will permanently delete "${board.name}" along with all ${orderedColumns.length} column(s) and every card inside them. This action cannot be undone.`}
                confirmLabel="Delete board"
                processingLabel="Deleting..."
                processing={deletingBoard}
                onConfirm={handleConfirmDeleteBoard}
                onClose={() => {
                    if (!deletingBoard) {
                        setConfirmDeleteBoard(false);
                    }
                }}
            />

            <ConfirmModal
                open={columnToDelete !== null}
                title={columnToDelete ? `Delete column "${columnToDelete.name}"?` : 'Delete column?'}
                description={
                    columnToDelete
                        ? columnToDelete.cards.length > 0
                            ? `This will permanently delete the "${columnToDelete.name}" column and all ${columnToDelete.cards.length} card${columnToDelete.cards.length === 1 ? '' : 's'} inside it. Remaining columns will be re-indexed.`
                            : `This will permanently delete the empty "${columnToDelete.name}" column. Remaining columns will be re-indexed.`
                        : ''
                }
                confirmLabel="Delete column"
                processingLabel="Deleting..."
                processing={deletingColumn}
                onConfirm={handleConfirmDeleteColumn}
                onClose={() => {
                    if (!deletingColumn) {
                        setColumnToDelete(null);
                    }
                }}
            />

            <ConfirmModal
                open={cardToDelete !== null}
                title={cardToDelete ? `Delete card "${cardToDelete.title}"?` : 'Delete card?'}
                description={
                    cardToDelete
                        ? `This will permanently delete "${cardToDelete.title}" from the column. Remaining cards will keep contiguous positions.`
                        : ''
                }
                confirmLabel="Delete card"
                processingLabel="Deleting..."
                processing={deletingCard}
                onConfirm={handleConfirmDeleteCard}
                onClose={() => {
                    if (!deletingCard) {
                        setCardToDelete(null);
                    }
                }}
            />
        </div>
    );
}

export default function Show({ board, boards }: BoardsShowProps) {
    return (
        <>
            <Head title={`${board.name} — Kanban`} />
            <BoardWorkspace key={board.id} board={board} boards={boards} />
        </>
    );
}
