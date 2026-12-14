import type { PageProps } from '@inertiajs/core';

export type Role = 'tenant_admin' | 'planner' | 'cleaner' | 'client_contact';

export const ROLE_LABELS: Record<Role, string> = {
    tenant_admin: 'Beheerder',
    planner: 'Planner',
    cleaner: 'Schoonmaker',
    client_contact: 'Klantcontact',
};

export const ROLE_OPTIONS: ReadonlyArray<{ value: Role; label: string }> = [
    { value: 'tenant_admin', label: ROLE_LABELS.tenant_admin },
    { value: 'planner', label: ROLE_LABELS.planner },
    { value: 'cleaner', label: ROLE_LABELS.cleaner },
    { value: 'client_contact', label: ROLE_LABELS.client_contact },
];

export function getRoleLabel(role: Role): string {
    return ROLE_LABELS[role];
}

export interface SharedUser {
    id: number;
    name: string;
    email: string;
    role: Role;
}

export interface SharedTenant {
    id: number;
    name: string;
    timezone: string;
}

export interface SharedPermissions {
    can_manage_companies: boolean;
    can_manage_users: boolean;
    can_manage_contracts: boolean;
    can_manage_billing: boolean;
    can_approve_visits: boolean;
    can_roster: boolean;
    can_manage_disputes: boolean;
    is_client_scoped: boolean;
}

export interface SharedAuth {
    user: SharedUser;
    tenant: SharedTenant;
    permissions: SharedPermissions;
}

export interface SharedPageProps extends PageProps {
    name: string;
    status: string | null;
    auth: SharedAuth | null;
}

export interface Company {
    id: number;
    tenant_id: number;
    name: string;
    kvk_number: string;
    btw_id: string;
    iban: string;
    default_payment_term_days: number;
    archived_at: string | null;
    created_at: string;
    updated_at: string;
}

export interface TeamMember {
    id: number;
    tenant_id: number;
    name: string;
    email: string;
    role: Role;
    email_verified_at: string | null;
    deactivated_at: string | null;
    created_at: string;
    updated_at: string;
}

export function formatDutchTimestamp(value: string | null, timeZone: string): string | null {
    if (!value) {
        return null;
    }

    const parsed = new Date(value);
    if (Number.isNaN(parsed.getTime())) {
        return value;
    }

    try {
        return new Intl.DateTimeFormat('nl-NL', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone,
        }).format(parsed);
    } catch {
        return new Intl.DateTimeFormat('nl-NL', {
            dateStyle: 'medium',
            timeStyle: 'short',
            timeZone: 'Europe/Amsterdam',
        }).format(parsed);
    }
}
