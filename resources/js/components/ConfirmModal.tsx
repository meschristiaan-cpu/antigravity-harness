import { useId } from 'react';

import Modal from './Modal';

interface ConfirmModalProps {
    open: boolean;
    title: string;
    description: string;
    confirmLabel?: string;
    processingLabel?: string;
    cancelLabel?: string;
    processing?: boolean;
    tone?: 'danger' | 'primary';
    onConfirm: () => void;
    onClose: () => void;
}

export default function ConfirmModal({
    open,
    title,
    description,
    confirmLabel = 'Delete',
    processingLabel = 'Deleting...',
    cancelLabel = 'Cancel',
    processing = false,
    tone = 'danger',
    onConfirm,
    onClose,
}: ConfirmModalProps) {
    const titleId = useId();
    const descriptionId = useId();

    const confirmButtonClasses =
        tone === 'danger'
            ? 'bg-red-600 text-white hover:bg-red-700 focus-visible:ring-red-600'
            : 'bg-[#1b1b18] text-white hover:bg-black focus-visible:ring-[#1b1b18]';

    return (
        <Modal open={open} onClose={onClose} titleId={titleId} descriptionId={descriptionId} preventClose={processing}>
            <h2 id={titleId} className="text-base font-semibold text-[#1b1b18]">
                {title}
            </h2>
            <p id={descriptionId} className="mt-2 text-sm leading-relaxed text-[#706f6c]">
                {description}
            </p>
            <div className="mt-6 flex flex-wrap justify-end gap-2.5">
                <button
                    type="button"
                    data-autofocus
                    disabled={processing}
                    onClick={onClose}
                    className="inline-flex items-center justify-center rounded-lg border border-[#d8d8d2] bg-white px-4 py-2 text-sm font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50"
                >
                    {cancelLabel}
                </button>
                <button
                    type="button"
                    disabled={processing}
                    onClick={onConfirm}
                    className={`inline-flex items-center justify-center rounded-lg px-4 py-2 text-sm font-medium transition focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none disabled:cursor-not-allowed disabled:opacity-50 ${confirmButtonClasses}`}
                >
                    {processing ? processingLabel : confirmLabel}
                </button>
            </div>
        </Modal>
    );
}
