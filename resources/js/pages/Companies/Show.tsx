import { Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

import AlertBanner from '@/components/AlertBanner';
import ConfirmActionButton from '@/components/ConfirmActionButton';
import StatusBadge from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import { formatDutchTimestamp, type Company, type SharedPageProps } from '@/types/auth';

interface CompanyShowProps {
    company: Company;
}

export default function CompanyShow({ company }: CompanyShowProps) {
    const { auth, errors: pageErrors } = usePage<SharedPageProps>().props;
    const [archiving, setArchiving] = useState(false);

    const isActive = company.archived_at === null;
    const companyError = typeof pageErrors?.company === 'string' ? pageErrors.company : null;
    const timeZone = auth?.tenant.timezone ?? 'Europe/Amsterdam';
    const archivedAtLabel = formatDutchTimestamp(company.archived_at, timeZone);

    function handleArchive(onDone: () => void) {
        router.post(
            `/companies/${company.id}/archives`,
            {},
            {
                preserveScroll: true,
                onStart: () => setArchiving(true),
                onFinish: () => {
                    setArchiving(false);
                    onDone();
                },
            },
        );
    }

    return (
        <AppLayout title={company.name}>
            <div>
                <Link
                    href="/companies"
                    className="inline-flex min-h-10 items-center gap-1.5 text-sm font-medium text-[#5c5b57] underline decoration-[#1b1b18]/25 underline-offset-4 transition hover:text-[#1b1b18] hover:decoration-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                >
                    <span aria-hidden="true">←</span>
                    Terug naar bedrijven
                </Link>
            </div>

            {companyError ? <AlertBanner variant="error" message={companyError} /> : null}

            <section className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs">
                <div className="flex flex-wrap items-start justify-between gap-4 border-b border-[#1b1b18]/10 pb-5">
                    <div className="flex flex-col gap-2">
                        <div className="flex flex-wrap items-center gap-3">
                            <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">{company.name}</h1>
                            <StatusBadge active={isActive} inactiveLabel="Gearchiveerd" />
                        </div>
                        <p className="text-sm text-[#5c5b57]">
                            Juridische en facturatiegegevens van deze rechtspersoon.
                        </p>
                    </div>

                    {isActive ? (
                        <ConfirmActionButton
                            actionLabel="Archiveren"
                            confirmLabel="Bevestig archiveren"
                            processingLabel="Bezig..."
                            processing={archiving}
                            onConfirm={handleArchive}
                        />
                    ) : null}
                </div>

                <dl className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">KvK-nummer</dt>
                        <dd className="text-sm font-medium tabular-nums text-[#1b1b18]">{company.kvk_number}</dd>
                    </div>

                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">BTW-id</dt>
                        <dd className="text-sm font-medium tabular-nums text-[#1b1b18]">{company.btw_id}</dd>
                    </div>

                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">IBAN</dt>
                        <dd className="text-sm font-medium tabular-nums text-[#1b1b18]">{company.iban}</dd>
                    </div>

                    <div className="flex flex-col gap-1">
                        <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">
                            Standaard betalingstermijn
                        </dt>
                        <dd className="text-sm font-medium tabular-nums text-[#1b1b18]">
                            {company.default_payment_term_days} dagen
                        </dd>
                    </div>

                    {archivedAtLabel ? (
                        <div className="flex flex-col gap-1 sm:col-span-2">
                            <dt className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">
                                Gearchiveerd op
                            </dt>
                            <dd className="text-sm font-medium text-[#1b1b18]">{archivedAtLabel}</dd>
                        </div>
                    ) : null}
                </dl>
            </section>
        </AppLayout>
    );
}
