import { useForm } from '@inertiajs/react';
import { type FormEvent, useId } from 'react';

import Modal from './Modal';

interface NewBoardModalProps {
    open: boolean;
    onClose: () => void;
}

export default function NewBoardModal({ open, onClose }: NewBoardModalProps) {
    const titleId = useId();
    const inputId = useId();
    const errorId = useId();
    const { data, setData, post, processing, errors, clearErrors, reset } = useForm({
        name: '',
    });

    const handleClose = () => {
        if (processing) {
            return;
        }
        reset();
        clearErrors();
        onClose();
    };

    const handleSubmit = (event: FormEvent<HTMLFormElement>) => {
        event.preventDefault();
        post('/boards', {
            onSuccess: () => {
                reset();
                onClose();
            },
        });
    };

    return (
        <Modal open={open} onClose={handleClose} titleId={titleId} preventClose={processing}>
            <div className="flex items-start justify-between gap-3">
                <div>
                    <h2 id={titleId} className="text-base font-semibold text-[#1b1b18]">
                        Create new board
                    </h2>
                    <p className="mt-1 text-xs text-[#706f6c]">
                        New boards are pre-seeded with To Do, In Progress, and Done columns.
                    </p>
                </div>
                <button
                    type="button"
                    disabled={processing}
                    onClick={handleClose}
                    aria-label="Close new board dialog"
                    className="rounded-md p-1 text-[#706f6c] transition hover:bg-[#f8f8f7] hover:text-[#1b1b18] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:outline-none disabled:opacity-50"
                >
                    ✕
                </button>
            </div>

            <form noValidate onSubmit={handleSubmit} className="mt-5 space-y-4">
                <div>
                    <label htmlFor={inputId} className="block text-sm font-medium text-[#1b1b18]">
                        Board name
                    </label>
                    <input
                        id={inputId}
                        data-autofocus
                        type="text"
                        value={data.name}
                        onChange={(event) => {
                            setData('name', event.target.value);
                            if (errors.name) {
                                clearErrors('name');
                            }
                        }}
                        aria-invalid={Boolean(errors.name)}
                        aria-describedby={errors.name ? errorId : undefined}
                        placeholder="e.g. Q2 Release"
                        className="mt-1.5 block w-full rounded-lg border border-[#d8d8d2] bg-white px-3 py-2 text-sm text-[#1b1b18] placeholder-[#706f6c]/70 transition focus:border-[#1b1b18] focus:ring-2 focus:ring-[#1b1b18]/15 focus:outline-none"
                    />
                    {errors.name && (
                        <p id={errorId} role="alert" className="mt-1.5 text-xs font-medium text-red-600">
                            {errors.name}
                        </p>
                    )}
                </div>

                <div className="flex flex-wrap justify-end gap-2.5 pt-2">
                    <button
                        type="button"
                        disabled={processing}
                        onClick={handleClose}
                        className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-4 py-2 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        Cancel
                    </button>
                    <button
                        type="submit"
                        disabled={processing}
                        className="inline-flex items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2 text-sm font-medium text-white transition hover:bg-black focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                    >
                        {processing ? 'Creating...' : 'Create board'}
                    </button>
                </div>
            </form>
        </Modal>
    );
}
