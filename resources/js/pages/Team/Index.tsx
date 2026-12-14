import { Form, Link, router, usePage } from '@inertiajs/react';
import { useState } from 'react';

import AlertBanner from '@/components/AlertBanner';
import ConfirmActionButton from '@/components/ConfirmActionButton';
import RoleBadge from '@/components/RoleBadge';
import StatusBadge from '@/components/StatusBadge';
import AppLayout from '@/layouts/AppLayout';
import { ROLE_OPTIONS, type Role, type SharedPageProps, type TeamMember } from '@/types/auth';

interface TeamIndexProps {
    users: TeamMember[];
}

interface TeamFormValues {
    name: string;
    email: string;
    role: Role;
    password: string;
}

export default function TeamIndex({ users }: TeamIndexProps) {
    const { auth, errors: pageErrors } = usePage<SharedPageProps>().props;
    const [deactivatingId, setDeactivatingId] = useState<number | null>(null);

    const userError = typeof pageErrors?.user === 'string' ? pageErrors.user : null;

    function deactivateMember(memberId: number, onDone: () => void) {
        router.post(
            `/team/${memberId}/deactivations`,
            {},
            {
                preserveScroll: true,
                onStart: () => setDeactivatingId(memberId),
                onFinish: () => {
                    setDeactivatingId(null);
                    onDone();
                },
            },
        );
    }

    return (
        <AppLayout title="Teambeheer">
            <section className="flex flex-col gap-1.5">
                <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">Teambeheer</h1>
                <p className="text-sm text-[#5c5b57]">
                    Voeg teamleden toe binnen je organisatie en beheer hun toegang. Gedeactiveerde accounts verliezen
                    direct toegang zonder historische gegevens te verwijderen.
                </p>
            </section>

            {userError ? <AlertBanner variant="error" message={userError} /> : null}

            <section
                aria-labelledby="new-member-heading"
                className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs"
            >
                <div className="mb-4 flex flex-col gap-1">
                    <h2 id="new-member-heading" className="text-base font-semibold text-[#1b1b18]">
                        Teamlid toevoegen
                    </h2>
                    <p className="text-sm text-[#5c5b57]">
                        Kies een rol en stel een tijdelijk wachtwoord in voor het nieuwe account.
                    </p>
                </div>

                <Form<TeamFormValues>
                    action="/team"
                    method="post"
                    resetOnSuccess
                    noValidate
                    className="flex flex-col gap-4"
                >
                    {({ errors, processing }) => (
                        <>
                            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="name" className="text-sm font-medium text-[#1b1b18]">
                                        Naam
                                    </label>
                                    <input
                                        id="name"
                                        name="name"
                                        type="text"
                                        placeholder="Bram van Dijk"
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
                                    <label htmlFor="email" className="text-sm font-medium text-[#1b1b18]">
                                        E-mailadres
                                    </label>
                                    <input
                                        id="email"
                                        name="email"
                                        type="email"
                                        placeholder="bram@organisatie.nl"
                                        aria-invalid={Boolean(errors.email)}
                                        aria-describedby={errors.email ? 'email-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.email ? (
                                        <p id="email-error" role="alert" className="text-xs font-medium text-red-700">
                                            {errors.email}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="role" className="text-sm font-medium text-[#1b1b18]">
                                        Rol
                                    </label>
                                    <select
                                        id="role"
                                        name="role"
                                        defaultValue="cleaner"
                                        aria-invalid={Boolean(errors.role)}
                                        aria-describedby={errors.role ? 'role-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3 py-2 text-sm text-[#1b1b18] focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    >
                                        {ROLE_OPTIONS.map((option) => (
                                            <option key={option.value} value={option.value}>
                                                {option.label}
                                            </option>
                                        ))}
                                    </select>
                                    {errors.role ? (
                                        <p id="role-error" role="alert" className="text-xs font-medium text-red-700">
                                            {errors.role}
                                        </p>
                                    ) : null}
                                </div>

                                <div className="flex flex-col gap-1.5">
                                    <label htmlFor="password" className="text-sm font-medium text-[#1b1b18]">
                                        Wachtwoord
                                    </label>
                                    <input
                                        id="password"
                                        name="password"
                                        type="password"
                                        autoComplete="new-password"
                                        aria-invalid={Boolean(errors.password)}
                                        aria-describedby={errors.password ? 'password-error' : undefined}
                                        className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                    />
                                    {errors.password ? (
                                        <p
                                            id="password-error"
                                            role="alert"
                                            className="text-xs font-medium text-red-700"
                                        >
                                            {errors.password}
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
                                    {processing ? 'Bezig met opslaan...' : 'Teamlid toevoegen'}
                                </button>
                            </div>
                        </>
                    )}
                </Form>
            </section>

            <section aria-labelledby="team-list-heading" className="flex flex-col gap-3">
                <h2 id="team-list-heading" className="text-base font-semibold text-[#1b1b18]">
                    Teamleden ({users.length})
                </h2>

                {users.length === 0 ? (
                    <div className="rounded-xl border border-dashed border-stone-300 bg-white px-6 py-10 text-center">
                        <p className="text-sm font-medium text-[#1b1b18]">Nog geen teamleden gevonden</p>
                        <p className="mt-1 text-sm text-[#5c5b57]">
                            Gebruik het formulier hierboven om een eerste teamlid toe te voegen.
                        </p>
                    </div>
                ) : (
                    <div className="overflow-hidden rounded-xl border border-[#1b1b18]/10 bg-white shadow-xs">
                        <div
                            aria-hidden="true"
                            className="hidden border-b border-[#1b1b18]/10 bg-stone-50 px-5 py-3 text-xs font-semibold tracking-wide text-[#5c5b57] uppercase md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_7.5rem_7.5rem_12rem] md:items-center md:gap-4"
                        >
                            <span>Naam</span>
                            <span>E-mailadres</span>
                            <span>Rol</span>
                            <span>Status</span>
                            <span className="text-right">Acties</span>
                        </div>

                        <ul className="divide-y divide-[#1b1b18]/10">
                            {users.map((member) => {
                                const isActive = member.deactivated_at === null;
                                const isCurrentUser = auth?.user.id === member.id;
                                return (
                                    <li
                                        key={member.id}
                                        className="flex flex-col gap-3 px-5 py-4 md:grid md:grid-cols-[minmax(0,1.2fr)_minmax(0,1.4fr)_7.5rem_7.5rem_12rem] md:items-center md:gap-4"
                                    >
                                        <div className="flex items-center justify-between gap-2 md:block">
                                            <div className="flex flex-wrap items-center gap-2">
                                                <Link
                                                    href={`/team/${member.id}`}
                                                    className="font-semibold text-[#1b1b18] underline decoration-[#1b1b18]/25 underline-offset-4 transition hover:decoration-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                                                >
                                                    {member.name}
                                                </Link>
                                                {isCurrentUser ? (
                                                    <span className="text-xs font-medium text-[#5c5b57]">(jij)</span>
                                                ) : null}
                                            </div>
                                            <div className="md:hidden">
                                                <StatusBadge active={isActive} inactiveLabel="Gedeactiveerd" />
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 text-sm md:block">
                                            <span className="text-xs text-[#5c5b57] md:hidden">E-mailadres</span>
                                            <span className="truncate text-[#5c5b57]">{member.email}</span>
                                        </div>

                                        <div className="flex items-center justify-between gap-2 md:block">
                                            <span className="text-xs text-[#5c5b57] md:hidden">Rol</span>
                                            <RoleBadge role={member.role} />
                                        </div>

                                        <div className="hidden md:block">
                                            <StatusBadge active={isActive} inactiveLabel="Gedeactiveerd" />
                                        </div>

                                        <div className="flex items-center justify-start pt-1 md:justify-end md:pt-0">
                                            {isActive ? (
                                                <ConfirmActionButton
                                                    actionLabel="Deactiveren"
                                                    confirmLabel="Bevestig deactiveren"
                                                    processingLabel="Bezig..."
                                                    processing={deactivatingId === member.id}
                                                    onConfirm={(onDone) => deactivateMember(member.id, onDone)}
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
