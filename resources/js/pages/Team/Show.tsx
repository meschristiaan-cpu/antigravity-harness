import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

import AlertBanner from '@/components/AlertBanner';
import ConfirmActionButton from '@/components/ConfirmActionButton';
import RoleBadge from '@/components/RoleBadge';
import StatusBadge from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import { formatDutchTimestamp, getRoleLabel, type SharedPageProps, type TeamMember } from '@/types/auth';

interface TeamShowProps {
    member: TeamMember;
}

export default function TeamShow({ member }: TeamShowProps) {
    const { auth, errors: pageErrors } = usePage<SharedPageProps>().props;
    const [deactivating, setDeactivating] = useState(false);

    const isActive = member.deactivated_at === null;
    const userError = typeof pageErrors?.user === 'string' ? pageErrors.user : null;
    const timeZone = auth?.tenant.timezone ?? 'Europe/Amsterdam';
    const deactivatedAtLabel = formatDutchTimestamp(member.deactivated_at, timeZone);

    function handleDeactivate(onDone: () => void) {
        router.post(
            `/team/${member.id}/deactivations`,
            {},
            {
                preserveScroll: true,
                onStart: () => setDeactivating(true),
                onFinish: () => {
                    setDeactivating(false);
                    onDone();
                },
            },
        );
    }

    return (
        <AppLayout title={member.name}>
            <div>
                <Link
                    href="/team"
                    className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[#5c5b57] underline decoration-[#1b1b18]/25 underline-offset-4 transition hover:text-[#1b1b18] hover:decoration-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                >
                    <span aria-hidden="true">←</span>
                    Terug naar teambeheer
                </Link>
            </div>

            {userError ? <AlertBanner variant="error" message={userError} /> : null}

            <section className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1b1b18]/10 pb-5">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">{member.name}</h1>
                            <RoleBadge role={member.role} />
                            <StatusBadge active={isActive} inactiveLabel="Gedeactiveerd" />
                        </div>
                        <p className="text-sm text-[#5c5b57]">Accountgegevens en toegangsstatus van dit teamlid.</p>
                    </div>

                    {isActive ? (
                        <ConfirmActionButton
                            actionLabel="Deactiveren"
                            confirmLabel="Bevestig deactiveren"
                            processingLabel="Bezig..."
                            processing={deactivating}
                            onConfirm={handleDeactivate}
                        />
                    ) : null}
                </div>

                <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">Naam</dt>
                        <dd className="text-sm font-medium text-[#1b1b18]">{member.name}</dd>
                    </div>

                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">E-mailadres</dt>
                        <dd className="text-sm font-medium text-[#1b1b18]">{member.email}</dd>
                    </div>

                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">Rol</dt>
                        <dd className="text-sm font-medium text-[#1b1b18]">{getRoleLabel(member.role)}</dd>
                    </div>

                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">Status</dt>
                        <dd className="text-sm font-medium text-[#1b1b18]">{isActive ? 'Actief' : 'Gedeactiveerd'}</dd>
                    </div>

                    {deactivatedAtLabel ? (
                        <div className="flex flex-col gap-1 sm:col-span-2">
                            <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">
                                Gedeactiveerd op
                            </dt>
                            <dd className="text-sm font-medium text-[#1b1b18]">{deactivatedAtLabel}</dd>
                        </div>
                    ) : null}
                </dl>
            </section>
        </AppLayout>
    );
}
