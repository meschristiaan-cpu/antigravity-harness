import { useForm } from '@inertiajs/react';
import { type FormEvent, useId, useState } from 'react';

import type { CardItem, ColumnItem } from '../types/kanban';

interface BoardColumnProps {
    column: ColumnItem;
    colIndex: number;
    totalColumns: number;
    prevColumnId: number | null;
    prevColumnCardCount: number;
    nextColumnId: number | null;
    nextColumnCardCount: number;
    movingCardId: number | null;
    onMoveCard: (cardId: number, columnId: number, position: number) => void;
    onEditCard: (card: CardItem) => void;
    onDeleteCard: (card: CardItem) => void;
    onDeleteColumn: (column: ColumnItem) => void;
}

function columnToneDot(name: string): string {
    const normalized = name.trim().toLowerCase();
    if (normalized === 'to do' || normalized === 'todo' || normalized === 'backlog') {
        return 'bg-stone-500';
    }
    if (normalized === 'in progress' || normalized === 'doing' || normalized === 'active') {
        return 'bg-sky-600';
    }
    if (normalized === 'done' || normalized === 'complete' || normalized === 'completed') {
        return 'bg-emerald-600';
    }
    return 'bg-amber-600';
}

interface ColumnQuickAddFormProps {
    columnId: number;
    columnName: string;
}

function ColumnQuickAddForm({ columnId, columnName }: ColumnQuickAddFormProps) {
    const titleErrorId = useId();
    const descriptionErrorId = useId();
    const [showDescription, setShowDescription] = useState(false);

    const { data, setData, post, processing, errors, reset, clearErrors, transform } = useForm<{
        title: string;
        description: string | null;
    }>({
        title: '',
        description: '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        transform((formData) => ({
            title: formData.title,
            description: formData.description && formData.description.trim().length > 0 ? formData.description : null,
        }));
        post(`/columns/${columnId}/cards`, {
            preserveScroll: true,
            onSuccess: () => {
                reset();
                setShowDescription(false);
            },
        });
    };

    return (
        <form noValidate onSubmit={handleSubmit} className="mt-3.5 border-t border-[#f0f0ec] pt-3">
            <div className="space-y-2">
                <input
                    type="text"
                    value={data.title}
                    onChange={(event) => {
                        setData('title', event.target.value);
                        if (errors.title) {
                            clearErrors('title');
                        }
                    }}
                    placeholder="Add a card title..."
                    aria-label={`New card title for ${columnName}`}
                    aria-invalid={Boolean(errors.title)}
                    aria-describedby={errors.title ? titleErrorId : undefined}
                    className="block w-full rounded-lg border border-[#d8d8d2] bg-[#FDFDFC] px-2.5 py-1.5 text-sm text-[#1b1b18] placeholder-[#706f6c]/75 transition focus:border-[#1b1b18] focus:bg-white focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                />
                {errors.title && (
                    <p id={titleErrorId} role="alert" className="text-xs font-medium text-red-600">
                        {errors.title}
                    </p>
                )}

                {showDescription && (
                    <div>
                        <textarea
                            rows={2}
                            value={data.description ?? ''}
                            onChange={(event) => {
                                setData('description', event.target.value);
                                if (errors.description) {
                                    clearErrors('description');
                                }
                            }}
                            placeholder="Optional card description..."
                            aria-label={`New card description for ${columnName}`}
                            aria-invalid={Boolean(errors.description)}
                            aria-describedby={errors.description ? descriptionErrorId : undefined}
                            className="block w-full rounded-lg border border-[#d8d8d2] bg-[#FDFDFC] px-2.5 py-1.5 text-xs text-[#1b1b18] placeholder-[#706f6c]/75 transition focus:border-[#1b1b18] focus:bg-white focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                        />
                        {errors.description && (
                            <p id={descriptionErrorId} role="alert" className="mt-1 text-xs font-medium text-red-600">
                                {errors.description}
                            </p>
                        )}
                    </div>
                )}

                <div className="flex items-center justify-between gap-2">
                    <button
                        type="button"
                        onClick={() => setShowDescription((prev) => !prev)}
                        className="rounded px-1.5 py-1 text-xs font-medium text-[#706f6c] transition hover:bg-[#f8f8f7] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none"
                    >
                        {showDescription ? 'Hide notes' : '+ Notes'}
                    </button>
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-3 py-1.5 text-xs font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {processing ? 'Adding...' : 'Add card'}
                    </button>
                </div>
            </div>
        </form>
    );
}

export default function BoardColumn({
    column,
    colIndex,
    totalColumns,
    prevColumnId,
    prevColumnCardCount,
    nextColumnId,
    nextColumnCardCount,
    movingCardId,
    onMoveCard,
    onEditCard,
    onDeleteCard,
    onDeleteColumn,
}: BoardColumnProps) {
    const renameErrorId = useId();
    const [isRenaming, setIsRenaming] = useState(false);

    const renameForm = useForm({
        name: column.name,
    });

    const orderedCards = [...column.cards].sort((a, b) => a.position - b.position);

    const startRename = () => {
        renameForm.setData('name', column.name);
        renameForm.clearErrors();
        setIsRenaming(true);
    };

    const cancelRename = () => {
        renameForm.setData('name', column.name);
        renameForm.clearErrors();
        setIsRenaming(false);
    };

    const submitRename = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        renameForm.patch(`/columns/${column.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                setIsRenaming(false);
            },
        });
    };

    return (
        <section
            aria-label={`Column ${column.name}`}
            className="w-[min(20rem,calc(100vw-2.5rem))] shrink-0 snap-start rounded-xl border border-[#e5e5e0] bg-white p-3.5 shadow-sm sm:w-80"
        >
            <div className="flex items-start justify-between gap-2">
                {isRenaming ? (
                    <form noValidate onSubmit={submitRename} className="min-w-0 flex-1 space-y-1.5">
                        <input
                            type="text"
                            value={renameForm.data.name}
                            onChange={(event) => {
                                renameForm.setData('name', event.target.value);
                                if (renameForm.errors.name) {
                                    renameForm.clearErrors('name');
                                }
                            }}
                            aria-label={`Column name for ${column.name}`}
                            aria-invalid={Boolean(renameForm.errors.name)}
                            aria-describedby={renameForm.errors.name ? renameErrorId : undefined}
                            className="block w-full rounded-md border border-[#1b1b18] bg-white px-2 py-1 text-sm font-semibold text-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                        />
                        {renameForm.errors.name && (
                            <p id={renameErrorId} role="alert" className="text-xs font-medium text-red-600">
                                {renameForm.errors.name}
                            </p>
                        )}
                        <div className="flex items-center gap-1.5">
                            <button
                                type="submit"
                                disabled={renameForm.processing}
                                className="rounded-md bg-[#1b1b18] px-2.5 py-1 text-xs font-medium text-white hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:opacity-50"
                            >
                                {renameForm.processing ? 'Saving...' : 'Save'}
                            </button>
                            <button
                                type="button"
                                disabled={renameForm.processing}
                                onClick={cancelRename}
                                className="rounded-md border border-[#d8d8d2] bg-white px-2.5 py-1 text-xs font-medium text-[#706f6c] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:opacity-50"
                            >
                                Cancel
                            </button>
                        </div>
                    </form>
                ) : (
                    <>
                        <div className="flex min-w-0 flex-1 items-center gap-2">
                            <span className={`h-2 w-2 shrink-0 rounded-full ${columnToneDot(column.name)}`} />
                            <h2 className="truncate text-sm font-semibold text-[#1b1b18]" title={column.name}>
                                {column.name}
                            </h2>
                            <span
                                aria-label={`${orderedCards.length} cards`}
                                className="inline-flex shrink-0 items-center justify-center rounded-full bg-[#f8f8f7] px-2 py-0.5 text-xs font-medium text-[#706f6c] ring-1 ring-[#e5e5e0]"
                            >
                                {orderedCards.length}
                            </span>
                        </div>
                        <div className="flex shrink-0 items-center gap-1">
                            <button
                                type="button"
                                onClick={startRename}
                                aria-label={`Rename column ${column.name}`}
                                className="rounded-md px-2 py-1 text-xs font-medium text-[#706f6c] transition hover:bg-[#f8f8f7] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none"
                            >
                                Rename
                            </button>
                            <button
                                type="button"
                                onClick={() => onDeleteColumn(column)}
                                aria-label={`Delete column ${column.name}`}
                                className="rounded-md px-2 py-1 text-xs font-medium text-[#706f6c] transition hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:outline-none"
                            >
                                Delete
                            </button>
                        </div>
                    </>
                )}
            </div>

            <div className="mt-3 space-y-2.5">
                {orderedCards.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-[#e5e5e0] bg-[#f8f8f7]/80 px-3 py-5 text-center text-xs text-[#706f6c]">
                        No cards yet
                    </div>
                ) : (
                    orderedCards.map((card, cardIndex) => {
                        const isAnyCardMoving = movingCardId !== null;
                        const canMoveLeft = colIndex > 0 && prevColumnId !== null && !isAnyCardMoving;
                        const canMoveUp = cardIndex > 0 && !isAnyCardMoving;
                        const canMoveDown = cardIndex < orderedCards.length - 1 && !isAnyCardMoving;
                        const canMoveRight = colIndex < totalColumns - 1 && nextColumnId !== null && !isAnyCardMoving;

                        return (
                            <article
                                key={card.id}
                                className={`rounded-lg border border-[#e5e5e0] bg-[#FDFDFC] p-3 shadow-[0_1px_2px_rgba(0,0,0,0.03)] transition ${
                                    movingCardId === card.id ? 'opacity-60' : ''
                                }`}
                            >
                                <h3 className="text-sm font-medium break-words text-[#1b1b18]">{card.title}</h3>
                                {card.description && (
                                    <p className="mt-1.5 text-xs leading-relaxed break-words whitespace-pre-line text-[#706f6c]">
                                        {card.description}
                                    </p>
                                )}

                                <div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-[#f0f0ec] pt-2">
                                    <div
                                        className="flex items-center gap-1"
                                        role="group"
                                        aria-label={`Move ${card.title}`}
                                    >
                                        <button
                                            type="button"
                                            disabled={!canMoveLeft}
                                            onClick={() => {
                                                if (prevColumnId !== null) {
                                                    onMoveCard(card.id, prevColumnId, prevColumnCardCount);
                                                }
                                            }}
                                            aria-label={`Move ${card.title} to previous column`}
                                            title="Move to previous column"
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#e5e5e0] bg-white text-xs font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                            ←
                                        </button>
                                        <button
                                            type="button"
                                            disabled={!canMoveUp}
                                            onClick={() => onMoveCard(card.id, column.id, cardIndex - 1)}
                                            aria-label={`Move ${card.title} up`}
                                            title="Move up"
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#e5e5e0] bg-white text-xs font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                            ↑
                                        </button>
                                        <button
                                            type="button"
                                            disabled={!canMoveDown}
                                            onClick={() => onMoveCard(card.id, column.id, cardIndex + 1)}
                                            aria-label={`Move ${card.title} down`}
                                            title="Move down"
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#e5e5e0] bg-white text-xs font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                            ↓
                                        </button>
                                        <button
                                            type="button"
                                            disabled={!canMoveRight}
                                            onClick={() => {
                                                if (nextColumnId !== null) {
                                                    onMoveCard(card.id, nextColumnId, nextColumnCardCount);
                                                }
                                            }}
                                            aria-label={`Move ${card.title} to next column`}
                                            title="Move to next column"
                                            className="inline-flex h-6 w-6 items-center justify-center rounded border border-[#e5e5e0] bg-white text-xs font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-35"
                                        >
                                            →
                                        </button>
                                    </div>

                                    <div className="flex items-center gap-1">
                                        <button
                                            type="button"
                                            onClick={() => onEditCard(card)}
                                            aria-label={`Edit card ${card.title}`}
                                            className="rounded px-2 py-1 text-xs font-medium text-[#706f6c] transition hover:bg-[#f8f8f7] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none"
                                        >
                                            Edit
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => onDeleteCard(card)}
                                            aria-label={`Delete card ${card.title}`}
                                            className="rounded px-2 py-1 text-xs font-medium text-[#706f6c] transition hover:bg-red-50 hover:text-red-700 focus-visible:ring-2 focus-visible:ring-red-600 focus-visible:outline-none"
                                        >
                                            Delete
                                        </button>
                                    </div>
                                </div>
                            </article>
                        );
                    })
                )}
            </div>

            <ColumnQuickAddForm columnId={column.id} columnName={column.name} />
        </section>
    );
}
