import { getRoleLabel, type Role } from '@/types/auth';

const ROLE_STYLES: Record<Role, string> = {
    tenant_admin: 'bg-stone-900 text-white ring-stone-900/10',
    planner: 'bg-sky-50 text-sky-900 ring-sky-600/20',
    cleaner: 'bg-amber-50 text-amber-900 ring-amber-600/20',
    client_contact: 'bg-violet-50 text-violet-900 ring-violet-600/20',
};

interface RoleBadgeProps {
    role: Role;
}

export default function RoleBadge({ role }: RoleBadgeProps) {
    return (
        <span
            className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${ROLE_STYLES[role]}`}
        >
            {getRoleLabel(role)}
        </span>
    );
}
