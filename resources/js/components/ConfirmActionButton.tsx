import { useEffect, useState } from 'react';

interface ConfirmActionButtonProps {
    actionLabel: string;
    confirmLabel: string;
    processingLabel: string;
    processing: boolean;
    onConfirm: (onDone: () => void) => void;
}

export default function ConfirmActionButton({
    actionLabel,
    confirmLabel,
    processingLabel,
    processing,
    onConfirm,
}: ConfirmActionButtonProps) {
    const [confirming, setConfirming] = useState(false);

    useEffect(() => {
        if (!confirming) {
            return;
        }

        function handleKeyDown(event: KeyboardEvent) {
            if (event.key === 'Escape' && !processing) {
                setConfirming(false);
            }
        }

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [confirming, processing]);

    if (!confirming) {
        return (
            <button
                type="button"
                disabled={processing}
                onClick={() => setConfirming(true)}
                className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-red-200 bg-white px-3 py-1.5 text-xs font-medium text-red-700 transition hover:border-red-300 hover:bg-red-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {actionLabel}
            </button>
        );
    }

    return (
        <div className="flex flex-wrap items-center gap-2">
            <button
                type="button"
                disabled={processing}
                onClick={() => onConfirm(() => setConfirming(false))}
                className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md bg-red-600 px-3 py-1.5 text-xs font-semibold text-white transition hover:bg-red-700 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-red-600 disabled:cursor-not-allowed disabled:opacity-50"
            >
                {processing ? processingLabel : confirmLabel}
            </button>
            <button
                type="button"
                disabled={processing}
                onClick={() => setConfirming(false)}
                className="inline-flex min-h-9 cursor-pointer items-center justify-center rounded-md border border-stone-300 bg-white px-3 py-1.5 text-xs font-medium text-stone-700 transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18] disabled:cursor-not-allowed disabled:opacity-50"
            >
                Annuleren
            </button>
        </div>
    );
}
