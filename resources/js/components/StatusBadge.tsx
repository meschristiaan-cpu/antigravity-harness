interface StatusBadgeProps {
    active: boolean;
    inactiveLabel: string;
}

export default function StatusBadge({ active, inactiveLabel }: StatusBadgeProps) {
    return (
        <span
            className={
                active
                    ? 'inline-flex items-center gap-1.5 rounded-full bg-emerald-50 px-2.5 py-0.5 text-xs font-medium text-emerald-800 ring-1 ring-emerald-600/20 ring-inset'
                    : 'inline-flex items-center gap-1.5 rounded-full bg-stone-100 px-2.5 py-0.5 text-xs font-medium text-stone-700 ring-1 ring-stone-500/20 ring-inset'
            }
        >
            <span
                aria-hidden="true"
                className={active ? 'h-1.5 w-1.5 rounded-full bg-emerald-600' : 'h-1.5 w-1.5 rounded-full bg-stone-400'}
            />
            {active ? 'Actief' : inactiveLabel}
        </span>
    );
}
