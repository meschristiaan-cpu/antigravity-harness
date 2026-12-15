import { useForm } from '@inertiajs/react';
import { type FormEvent, useId } from 'react';

import type { CardItem } from '../types/kanban';
import Modal from './Modal';

interface CardEditModalProps {
    card: CardItem;
    onClose: () => void;
}

export default function CardEditModal({ card, onClose }: CardEditModalProps) {
    const titleId = useId();
    const titleInputId = useId();
    const descriptionInputId = useId();
    const titleErrorId = useId();
    const descriptionErrorId = useId();

    const { data, setData, patch, processing, errors, clearErrors, transform } = useForm<{
        title: string;
        description: string | null;
    }>({
        title: card.title,
        description: card.description ?? '',
    });

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        transform((formData) => ({
            title: formData.title,
            description: formData.description && formData.description.trim().length > 0 ? formData.description : null,
        }));
        patch(`/cards/${card.id}`, {
            preserveScroll: true,
            onSuccess: () => {
                onClose();
            },
        });
    };

    return (
        <Modal open onClose={onClose} titleId={titleId} preventClose={processing} maxWidthClass="max-w-lg">
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 id={titleId} className="text-base font-semibold text-[#1b1b18]">
                        Edit card
                    </h2>
                    <p className="mt-1 text-xs text-[#706f6c]">
                        Update card title or notes. Changes save directly to your board.
                    </p>
                </div>
                <button
                    type="button"
                    disabled={processing}
                    onClick={onClose}
                    aria-label="Close edit card dialog"
                    className="rounded-md p-1 text-[#706f6c] transition hover:bg-[#f8f8f7] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:opacity-50"
                >
                    ✕
                </button>
            </div>

            <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                    <label htmlFor={titleInputId} className="block text-sm font-medium text-[#1b1b18]">
                        Title
                    </label>
                    <input
                        id={titleInputId}
                        data-autofocus
                        type="text"
                        value={data.title}
                        onChange={(event) => {
                            setData('title', event.target.value);
                            if (errors.title) {
                                clearErrors('title');
                            }
                        }}
                        aria-invalid={Boolean(errors.title)}
                        aria-describedby={errors.title ? titleErrorId : undefined}
                        placeholder="Card title"
                        className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                    />
                    {errors.title && (
                        <p id={titleErrorId} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                            {errors.title}
                        </p>
                    )}
                </div>

                <div>
                    <label htmlFor={descriptionInputId} className="block text-sm font-medium text-[#1b1b18]">
                        Description <span className="font-normal text-[#706f6c]">(optional)</span>
                    </label>
                    <textarea
                        id={descriptionInputId}
                        rows={4}
                        value={data.description ?? ''}
                        onChange={(event) => {
                            setData('description', event.target.value);
                            if (errors.description) {
                                clearErrors('description');
                            }
                        }}
                        aria-invalid={Boolean(errors.description)}
                        aria-describedby={errors.description ? descriptionErrorId : undefined}
                        placeholder="Add acceptance notes, context, or checklist items..."
                        className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                    />
                    {errors.description && (
                        <p id={descriptionErrorId} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                            {errors.description}
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={onClose}
                        className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-4 py-2 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {processing ? 'Saving...' : 'Save changes'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
