import { Form, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

import AlertBanner from '@/components/AlertBanner';
import ConfirmActionButton from '@/components/ConfirmActionButton';
import StatusBadge from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import type { Company, SharedPageProps } from '@/types/auth';

interface CompaniesIndexProps {
    companies: Company[];
}

interface CompanyFormValues {
    name: string;
    kvk_number: string;
    btw_id: string;
    iban: string;
    default_payment_term_days: string;
}

function normalizePaymentTerm(raw: string | undefined): number | string | null {
    const trimmed = (raw ?? '').trim();
    if (trimmed === '') {
        return null;
    }
    if (/^-?\d+$/.test(trimmed)) {
        return Number(trimmed);
    }
    return trimmed;
}

export default function CompaniesIndex({ companies }: CompaniesIndexProps) {
    const { errors: pageErrors } = usePage<SharedPageProps>().props;
    const [archivingId, setArchivingId] = useState<number | null>(null);

    const companyError = typeof pageErrors?.company === 'string' ? pageErrors.company : null;

    function archiveCompany(companyId: number, onDone: () => void) {
        router.post(
            `/companies/${companyId}/archives`,
            {},
            {
                preserveScroll: true,
                onStart: () => setArchivingId(companyId),
                onFinish: () => {
                    setArchivingId(null);
                    onDone();
                },
            },
        );
    }

    return (
        <AppLayout title="Bedrijven">
            <section className="flex flex-col gap-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">Bedrijven</h1>
                <p className="text-sm text-[#5c5b57]">
                    Beheer de rechtspersonen binnen je organisatie. Gearchiveerde bedrijven blijven bewaard voor
                    historische facturen en administratie.
                </p>
            </section>

            {companyError ? <AlertBanner variant="error" message={companyError} /> : null}

            <section
                aria-labelledby="new-company-heading"
                className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs"
            >
                <div className="mb-4 flex flex-col gap-1">
                    <h2 id="new-company-heading" className="text-base font-semibold text-[#1b1b18]">
                        Nieuw bedrijf toevoegen
                    </h2>
                    <p className="text-sm text-[#5c5b57]">
                        Voeg een Nederlandse rechtspersoon met geldige KvK-, BTW- en IBAN-gegevens toe.
                    </p>
                </div>

                <Form<CompanyFormValues>
                    action="/companies"
                    method="post"
                    resetOnSuccess
                    noValidate
                    transform={(data) => ({
                        name: data.name ?? '',
                        kvk_number: data.kvk_number ?? '',
                        btw_id: data.btw_id ?? '',
                        iban: data.iban ?? '',
                        default_payment_term_days: normalizePaymentTerm(data.default_payment_term_days),
                    })}
                    className="flex flex-col gap-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                                <div className="flex flex-col gap-1.5 sm:col-span-2 lg:col-span-1">
                                    <label htmlFor="name" className="text-sm font-medium text-[#1b1b18]">
                                        Bedrijfsnaam
                                    </label>
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        placeholder="Fris & Helder Zuid B.V."
                                        aria-invalid={Boolean(errors.name)}
                                        aria-describedby={errors.name ? 'name-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.name ? (
                                        <p id="name-error" role="alert" className="text-xs font-medium text-red-700">
                                            {errors.name}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="kvk_number" className="text-sm font-medium text-[#1b1b18]">
                                        KvK-nummer
                                    </label>
                                    <input
                                        id="kvk_number"
                                        name="kvk_number"
                                        type="text"
                                        inputMode="numeric"
                                        placeholder="87654321"
                                        aria-invalid={Boolean(errors.kvk_number)}
                                        aria-describedby={errors.kvk_number ? 'kvk_number-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm tabular-nums text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.kvk_number ? (
                                        <p
                                            id="kvk_number-error"
                                            role="alert"
                                            className="text-xs font-medium text-red-700"
                                        >
                                            {errors.kvk_number}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="btw_id" className="text-sm font-medium text-[#1b1b18]">
                                        BTW-id
                                    </label>
                                    <input
                                        id="btw_id"
                                        name="btw_id"
                                        type="text"
                                        placeholder="NL123456789B02"
                                        aria-invalid={Boolean(errors.btw_id)}
                                        aria-describedby={errors.btw_id ? 'btw_id-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm tabular-nums text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.btw_id ? (
                                        <p id="btw_id-error" role="alert" className="text-xs font-medium text-red-700">
                                            {errors.btw_id}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-col gap-1.5 sm:col-span-1 lg:col-span-2">
                                    <label htmlFor="iban" className="text-sm font-medium text-[#1b1b18]">
                                        IBAN
                                    </label>
                                    <input
                                        id="iban"
                                        name="iban"
                                        type="text"
                                        placeholder="NL91ABNA0417164300"
                                        aria-invalid={Boolean(errors.iban)}
                                        aria-describedby={errors.iban ? 'iban-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm tabular-nums text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.iban ? (
                                        <p id="iban-error" role="alert" className="text-xs font-medium text-red-700">
                                            {errors.iban}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label
                                        htmlFor="default_payment_term_days"
                                        className="text-sm font-medium text-[#1b1b18]"
                                    >
                                        Betalingstermijn (dagen)
                                    </label>
                                    <input
                                        id="default_payment_term_days"
                                        name="default_payment_term_days"
                                        type="number"
                                        defaultValue="14"
                                        aria-invalid={Boolean(errors.default_payment_term_days)}
                                        aria-describedby={
                                            errors.default_payment_term_days
                                                ? 'default_payment_term_days-error'
                                                : undefined
                                        }
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm tabular-nums text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.default_payment_term_days ? (
                                        <p
                                            id="default_payment_term_days-error"
                                            role="alert"
                                            className="text-xs font-medium text-red-700"
                                        >
                                            {errors.default_payment_term_days}
                                        </p>
                                    ) : null}
                                </div>
                            </div>

                            <div className="flex justify-end pt-1">
                                <button
                                    type="submit"
                                    disabled={processing}
                                    className="inline-flex min-h-11 cursor-pointer items-center justify-center rounded-lg bg-[#1b1b18] px-5 py-2 text-sm font-semibold text-white transition hover:bg-[#2f2f2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18] disabled:cursor-not-allowed disabled:opacity-50"
                                >
                                    {processing ? 'Bezig met opslaan...' : 'Bedrijf toevoegen'}
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            </section>

            <section aria-labelledby="companies-list-heading" className="flex flex-col gap-3">
                <div className="flex items-center justify-between gap-2">
                    <h2 id="companies-list-heading" className="text-base font-semibold text-[#1b1b18]">
                        Geregistreerde bedrijven ({companies.length})
                    </h2>
                </div>

                {companies.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center">
                        <p className="text-sm font-medium text-[#1b1b18]">Nog geen bedrijven gevonden</p>
                        <p className="mt-1 text-sm text-[#5c5b57]">
                            Gebruik het formulier hierboven om een eerste rechtspersoon toe te voegen.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-[#1b1b18]/10 bg-white shadow-xs">
                        <div
                            aria-hidden="true"
                            className="hidden border-b border-[#1b1b18]/10 bg-stone-50 px-5 py-3 text-xs font-semibold tracking-wide text-[#5c5b57] uppercase lg:grid lg:grid-cols-[minmax(0,1.4fr)_6.5rem_9.5rem_11.5rem_6rem_6.5rem_11rem] lg:items-center lg:gap-4"
                        >
                            <span>Bedrijf</span>
                            <span>KvK</span>
                            <span>BTW-id</span>
                            <span>IBAN</span>
                            <span>Termijn</span>
                            <span>Status</span>
                            <span className="text-right">Acties</span>
                        </div>

                        <ul className="divide-y divide-[#1b1b18]/10">
                            {companies.map((company) => {
                                const isActive = company.archived_at === null;
                                return (
                                    <li
                                        key={company.id}
                                        className="flex flex-col gap-3 px-5 py-4 lg:grid lg:grid-cols-[minmax(0,1.4fr)_6.5rem_9.5rem_11.5rem_6rem_6.5rem_11rem] lg:items-center lg:gap-4"
                                    >
                                        <div className="flex items-center justify-between gap-2 lg:block">
                                            <Link
                                                href={`/companies/${company.id}`}
                                                className="font-semibold text-[#1b1b18] underline decoration-[#1b1b18]/25 underline-offset-4 transition hover:decoration-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                                            >
                                                {company.name}
                                            </Link>
                                            <div className="lg:hidden">
                                                <StatusBadge active={isActive} inactiveLabel="Gearchiveerd" />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 text-sm lg:block">
                                            <span className="text-xs text-[#5c5b57] lg:hidden">KvK-nummer</span>
                                            <span className="tabular-nums text-[#1b1b18]">{company.kvk_number}</span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 text-sm lg:block">
                                            <span className="text-xs text-[#5c5b57] lg:hidden">BTW-id</span>
                                            <span className="tabular-nums text-[#1b1b18]">{company.btw_id}</span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 text-sm lg:block">
                                            <span className="text-xs text-[#5c5b57] lg:hidden">IBAN</span>
                                            <span className="truncate tabular-nums text-[#1b1b18]">{company.iban}</span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 text-sm lg:block">
                                            <span className="text-xs text-[#5c5b57] lg:hidden">Betalingstermijn</span>
                                            <span className="tabular-nums text-[#5c5b57]">
                                                {company.default_payment_term_days} dagen
                                            </span>
                                        </div>

                                        <div className="hidden lg:block">
                                            <StatusBadge active={isActive} inactiveLabel="Gearchiveerd" />
                                        </div>

                                        <div className="flex items-center justify-start pt-1 lg:justify-end lg:pt-0">
                                            {isActive ? (
                                                <ConfirmActionButton
                                                    actionLabel="Archiveren"
                                                    confirmLabel="Bevestig archiveren"
                                                    processingLabel="Bezig..."
                                                    processing={archivingId === company.id}
                                                    onConfirm={(onDone) => archiveCompany(company.id, onDone)}
                                                />
                                            ) : (
                                                <span aria-hidden="true" className="text-xs text-[#5c5b57]">
                                                    —
                                                </span>
                                            )}
                                        </div>
                                    </li>
                                );
                            })}
                        </ul>
                    </div>
                )}
            </section>
        </AppLayout>
    );
}
