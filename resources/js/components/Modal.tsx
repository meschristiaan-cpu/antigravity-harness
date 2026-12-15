import { type MouseEvent, type ReactNode, useEffect, useRef } from 'react';

interface ModalProps {
    open: boolean;
    onClose: () => void;
    titleId: string;
    descriptionId?: string;
    preventClose?: boolean;
    maxWidthClass?: string;
    children: ReactNode;
}

const FOCUSABLE_SELECTOR = [
    'a[href]',
    'button:not([disabled])',
    'input:not([disabled])',
    'select:not([disabled])',
    'textarea:not([disabled])',
    '[tabindex]:not([tabindex="-1"])',
].join(', ');

export default function Modal({
    open,
    onClose,
    titleId,
    descriptionId,
    preventClose = false,
    maxWidthClass = 'max-w-md',
    children,
}: ModalProps) {
    const panelRef = useRef<HTMLDivElement>(null);
    const onCloseRef = useRef(onClose);
    const preventCloseRef = useRef(preventClose);

    useEffect(() => {
        onCloseRef.current = onClose;
    }, [onClose]);

    useEffect(() => {
        preventCloseRef.current = preventClose;
    }, [preventClose]);

    useEffect(() => {
        if (!open || typeof document === 'undefined') {
            return;
        }

        const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
        const previousOverflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';

        const frameId = window.requestAnimationFrame(() => {
            const panel = panelRef.current;
            if (!panel) {
                return;
            }
            const autofocusTarget = panel.querySelector<HTMLElement>('[data-autofocus]');
            if (autofocusTarget) {
                autofocusTarget.focus();
                return;
            }
            const firstFocusable = panel.querySelector<HTMLElement>(FOCUSABLE_SELECTOR);
            if (firstFocusable) {
                firstFocusable.focus();
            } else {
                panel.focus();
            }
        });

        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                if (!preventCloseRef.current) {
                    event.preventDefault();
                    onCloseRef.current();
                }
                return;
            }

            if (event.key !== 'Tab') {
                return;
            }

            const panel = panelRef.current;
            if (!panel) {
                return;
            }

            const focusables = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE_SELECTOR)).filter(
                (el) => el.offsetParent !== null || el === document.activeElement,
            );
            if (focusables.length === 0) {
                event.preventDefault();
                panel.focus();
                return;
            }

            const first = focusables[0];
            const last = focusables[focusables.length - 1];
            const active = document.activeElement;

            if (event.shiftKey) {
                if (active === first || !panel.contains(active)) {
                    event.preventDefault();
                    last.focus();
                }
            } else if (active === last || !panel.contains(active)) {
                event.preventDefault();
                first.focus();
            }
        };

        document.addEventListener('keydown', handleKeyDown);

        return () => {
            window.cancelAnimationFrame(frameId);
            document.removeEventListener('keydown', handleKeyDown);
            document.body.style.overflow = previousOverflow;
            if (previousFocus && previousFocus.isConnected) {
                previousFocus.focus();
            }
        };
    }, [open]);

    if (!open) {
        return null;
    }

    const handleBackdropClick = (event: MouseEvent<HTMLDivElement>) => {
        if (event.target === event.currentTarget && !preventClose) {
            onClose();
        }
    };

    return (
        <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#1b1b18]/45 p-4 backdrop-blur-[1px]"
            onClick={handleBackdropClick}
        >
            <div
                ref={panelRef}
                role="dialog"
                aria-modal="true"
                aria-labelledby={titleId}
                aria-describedby={descriptionId}
                tabIndex={-1}
                className={`w-full ${maxWidthClass} rounded-xl border border-[#e5e5e0] bg-white p-6 text-[#1b1b18] shadow-xl outline-none`}
            >
                {children}
            </div>
        </div>
    );
}
