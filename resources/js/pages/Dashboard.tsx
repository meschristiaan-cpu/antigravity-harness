import { Link, usePage } from '@inertiajs/react';

import RoleBadge from '@/components/RoleBadge';
import AppLayout from '@/layouts/AppLayout';
import { getRoleLabel, type SharedPageProps } from '@/types/auth';

interface DashboardProps {
    active_companies_count: number;
}

export default function Dashboard({ active_companies_count }: DashboardProps) {
    const { auth } = usePage<SharedPageProps>().props;

    if (!auth) {
        return null;
    }

    const { user, tenant, permissions } = auth;
    const roleLabel = getRoleLabel(user.role);

    return (
        <AppLayout title="Overzicht">
            <section className="flex flex-col gap-1.5">
                <div className="flex flex-wrap items-center gap-3">
                    <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">Overzicht</h1>
                    <RoleBadge role={user.role} />
                </div>
                <p className="text-sm text-[#5c5b57]">
                    Welkom terug, {user.name}. Je werkt namens{' '}
                    <span className="font-medium text-[#1b1b18]">{tenant.name}</span>.
                </p>
            </section>

            {user.role === 'cleaner' ? (
                <section aria-labelledby="cleaner-visits-heading" className="flex flex-col gap-4">
                    <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-5 shadow-xs">
                        <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-col gap-1">
                                <h2 id="cleaner-visits-heading" className="text-lg font-semibold text-[#1b1b18]">
                                    Mijn bezoeken
                                </h2>
                                <p className="text-sm text-[#5c5b57]">
                                    {tenant.name} · {tenant.timezone}
                                </p>
                            </div>
                            <span className="rounded-full bg-stone-100 px-3 py-1 text-xs font-medium text-stone-700">
                                Vandaag
                            </span>
                        </div>

                        <div className="mt-5 rounded-lg border border-dashed border-stone-300 bg-[#FDFDFC] px-4 py-8 text-center">
                            <p className="text-base font-medium text-[#1b1b18]">Geen geplande bezoeken voor vandaag</p>
                            <p className="mt-1.5 text-sm text-[#5c5b57]">
                                Zodra een planner een bezoek aan jou toewijst, verschijnt het hier met adres, tijdvak en
                                checklist.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-2 gap-3">
                        <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-4 shadow-xs">
                            <p className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">
                                Actieve bedrijven
                            </p>
                            <p className="mt-1 text-2xl font-semibold tabular-nums text-[#1b1b18]">
                                {active_companies_count}
                            </p>
                        </div>
                        <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-4 shadow-xs">
                            <p className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">Tijdzone</p>
                            <p className="mt-1 truncate text-sm font-semibold text-[#1b1b18]">{tenant.timezone}</p>
                        </div>
                    </div>
                </section>
            ) : (
                <>
                    <section
                        aria-label="Organisatiegegevens"
                        className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4"
                    >
                        <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-5 shadow-xs">
                            <p className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">Organisatie</p>
                            <p className="mt-2 text-lg font-semibold text-[#1b1b18]">{tenant.name}</p>
                        </div>

                        <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-5 shadow-xs">
                            <p className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">Tijdzone</p>
                            <p className="mt-2 text-lg font-semibold text-[#1b1b18]">{tenant.timezone}</p>
                        </div>

                        <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-5 shadow-xs">
                            <p className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">
                                Actieve bedrijven
                            </p>
                            <div className="mt-2 flex items-baseline justify-between gap-2">
                                <p className="text-2xl font-semibold tabular-nums text-[#1b1b18]">
                                    {active_companies_count}
                                </p>
                                {permissions.can_manage_companies ? (
                                    <Link
                                        href="/companies"
                                        className="text-xs font-medium text-[#1b1b18] underline decoration-[#1b1b18]/30 underline-offset-4 hover:decoration-[#1b1b18]"
                                    >
                                        Beheren
                                    </Link>
                                ) : null}
                            </div>
                        </div>

                        <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-5 shadow-xs">
                            <p className="text-xs font-medium tracking-wide text-[#5c5b57] uppercase">Jouw rol</p>
                            <p className="mt-2 text-lg font-semibold text-[#1b1b18]">{roleLabel}</p>
                        </div>
                    </section>

                    {user.role === 'tenant_admin' ? (
                        <section aria-labelledby="admin-actions-heading" className="flex flex-col gap-4">
                            <h2 id="admin-actions-heading" className="text-lg font-semibold text-[#1b1b18]">
                                Beheer & inrichting
                            </h2>
                            <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                                <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs">
                                    <div className="flex flex-col gap-1.5">
                                        <h3 className="text-base font-semibold text-[#1b1b18]">Bedrijven</h3>
                                        <p className="text-sm text-[#5c5b57]">
                                            Beheer alle Nederlandse rechtspersonen (KvK, BTW-id, IBAN en
                                            betalingstermijn) binnen {tenant.name}.
                                        </p>
                                    </div>
                                    <div>
                                        <Link
                                            href="/companies"
                                            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2f2f2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                                        >
                                            Naar bedrijven
                                        </Link>
                                    </div>
                                </div>

                                <div className="flex flex-col justify-between gap-4 rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs">
                                    <div className="flex flex-col gap-1.5">
                                        <h3 className="text-base font-semibold text-[#1b1b18]">Teambeheer</h3>
                                        <p className="text-sm text-[#5c5b57]">
                                            Voeg beheerders, planners, schoonmakers en klantcontacten toe of deactiveer
                                            accounts met directe sessie-intrekking.
                                        </p>
                                    </div>
                                    <div>
                                        <Link
                                            href="/team"
                                            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2f2f2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                                        >
                                            Naar teambeheer
                                        </Link>
                                    </div>
                                </div>
                            </div>
                        </section>
                    ) : null}

                    {user.role === 'planner' ? (
                        <section
                            aria-labelledby="planner-summary-heading"
                            className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs"
                        >
                            <h2 id="planner-summary-heading" className="text-lg font-semibold text-[#1b1b18]">
                                Planning & roosteroverzicht
                            </h2>
                            <p className="mt-2 max-w-2xl text-sm text-[#5c5b57]">
                                Je hebt planningsrechten voor roosterbeheer, bezoekgoedkeuring en meldingen binnen{' '}
                                {tenant.name}. Alle tijden worden weergegeven in tijdzone {tenant.timezone}.
                            </p>
                            <div className="mt-4 rounded-lg border border-dashed border-stone-300 bg-[#FDFDFC] px-4 py-6">
                                <p className="text-sm font-medium text-[#1b1b18]">
                                    Roostermodule gereed voor koppeling
                                </p>
                                <p className="mt-1 text-sm text-[#5c5b57]">
                                    Zodra opdrachtgevers, locaties en contracten zijn ingericht verschijnt hier je dag-
                                    en weekplanning.
                                </p>
                            </div>
                        </section>
                    ) : null}

                    {user.role === 'client_contact' ? (
                        <section
                            aria-labelledby="client-summary-heading"
                            className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs"
                        >
                            <h2 id="client-summary-heading" className="text-lg font-semibold text-[#1b1b18]">
                                Mijn locaties & facturen
                            </h2>
                            <p className="mt-2 max-w-2xl text-sm text-[#5c5b57]">
                                Welkom in het klantportaal van {tenant.name}. Hier bekijk je straks inspectierapporten,
                                bezoeken en facturen voor jouw toegewezen locaties.
                            </p>
                            <div className="mt-4 rounded-lg border border-dashed border-stone-300 bg-[#FDFDFC] px-4 py-6">
                                <p className="text-sm font-medium text-[#1b1b18]">
                                    Nog geen gekoppelde locaties of facturen
                                </p>
                                <p className="mt-1 text-sm text-[#5c5b57]">
                                    Neem contact op met je beheerder als je toegang verwacht tot een specifieke locatie.
                                </p>
                            </div>
                        </section>
                    ) : null}
                </>
            )}
        </AppLayout>
    );
}
