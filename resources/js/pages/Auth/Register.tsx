import { Form, Head, Link } from '@inertiajs/react';

interface RegisterFormValues {
    tenant_name: string;
    timezone: string;
    company_name: string;
    kvk_number: string;
    btw_id: string;
    iban: string;
    default_payment_term_days: string;
    name: string;
    email: string;
    password: string;
    password_confirmation: string;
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

export default function Register() {
    return (
        <div className="flex min-h-screen flex-col items-center justify-center overflow-x-hidden bg-[#FDFDFC] px-4 py-10 font-sans text-[#1b1b18]">
            <Head title="Registreren — KantoorSchoon" />

            <main className="flex w-full max-w-2xl flex-col gap-6">
                <div className="flex flex-col items-center gap-2 text-center">
                    <div className="flex items-center gap-2.5">
                        <span
                            aria-hidden="true"
                            className="inline-flex h-9 w-9 items-center justify-center rounded-lg bg-[#F53003] text-sm font-bold text-white"
                        >
                            KS
                        </span>
                        <span className="text-xl font-semibold tracking-tight text-[#1b1b18]">KantoorSchoon</span>
                    </div>
                    <h1 className="text-2xl font-semibold tracking-tight text-[#1b1b18]">Organisatie registreren</h1>
                    <p className="max-w-lg text-sm text-[#5c5b57]">
                        Maak in één stap je organisatie, eerste rechtspersoon (bedrijf) en beheerderaccount aan.
                    </p>
                </div>

                <div className="rounded-xl border border-[#1b1b18]/10 bg-white p-6 shadow-xs sm:p-8">
                    <Form<RegisterFormValues>
                        action="/register"
                        method="post"
                        noValidate
                        transform={(data) => {
                            const timezone = (data.timezone ?? '').trim();
                            return {
                                tenant_name: data.tenant_name ?? '',
                                timezone: timezone === '' ? null : timezone,
                                company_name: data.company_name ?? '',
                                kvk_number: data.kvk_number ?? '',
                                btw_id: data.btw_id ?? '',
                                iban: data.iban ?? '',
                                default_payment_term_days: normalizePaymentTerm(data.default_payment_term_days),
                                name: data.name ?? '',
                                email: data.email ?? '',
                                password: data.password ?? '',
                                password_confirmation: data.password_confirmation ?? '',
                            };
                        }}
                        className="flex flex-col gap-8"
                    >
                        {({ errors, processing }) => (
                            <>
                                <fieldset className="flex flex-col gap-4">
                                    <legend className="text-base font-semibold text-[#1b1b18]">Organisatie</legend>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="tenant_name" className="text-sm font-medium text-[#1b1b18]">
                                                Organisatienaam
                                            </label>
                                            <input
                                                id="tenant_name"
                                                name="tenant_name"
                                                type="text"
                                                autoFocus
                                                placeholder="Fris & Helder Groep"
                                                aria-invalid={Boolean(errors.tenant_name)}
                                                aria-describedby={errors.tenant_name ? 'tenant_name-error' : undefined}
                                                className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                            />
                                            {errors.tenant_name ? (
                                                <p
                                                    id="tenant_name-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
                                                    {errors.tenant_name}
                                                </p>
                                            ) : null}
                                        </div>

                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="timezone" className="text-sm font-medium text-[#1b1b18]">
                                                Tijdzone (IANA)
                                            </label>
                                            <input
                                                id="timezone"
                                                name="timezone"
                                                type="text"
                                                defaultValue="Europe/Amsterdam"
                                                placeholder="Europe/Amsterdam"
                                                aria-invalid={Boolean(errors.timezone)}
                                                aria-describedby={errors.timezone ? 'timezone-error' : 'timezone-hint'}
                                                className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                            />
                                            {errors.timezone ? (
                                                <p
                                                    id="timezone-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
                                                    {errors.timezone}
                                                </p>
                                            ) : (
                                                <p id="timezone-hint" className="text-xs text-[#5c5b57]">
                                                    Standaard: Europe/Amsterdam
                                                </p>
                                            )}
                                        </div>
                                    </div>
                                </fieldset>

                                <fieldset className="flex flex-col gap-4 border-t border-[#1b1b18]/10 pt-6">
                                    <legend className="text-base font-semibold text-[#1b1b18]">
                                        Eerste rechtspersoon (bedrijf)
                                    </legend>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="flex flex-col gap-1.5 sm:col-span-2">
                                            <label
                                                htmlFor="company_name"
                                                className="text-sm font-medium text-[#1b1b18]"
                                            >
                                                Bedrijfsnaam
                                            </label>
                                            <input
                                                id="company_name"
                                                name="company_name"
                                                type="text"
                                                placeholder="Fris & Helder Noord B.V."
                                                aria-invalid={Boolean(errors.company_name)}
                                                aria-describedby={
                                                    errors.company_name ? 'company_name-error' : undefined
                                                }
                                                className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                            />
                                            {errors.company_name ? (
                                                <p
                                                    id="company_name-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
                                                    {errors.company_name}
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
                                                placeholder="12345678"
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
                                                placeholder="NL123456789B01"
                                                aria-invalid={Boolean(errors.btw_id)}
                                                aria-describedby={errors.btw_id ? 'btw_id-error' : undefined}
                                                className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm tabular-nums text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                            />
                                            {errors.btw_id ? (
                                                <p
                                                    id="btw_id-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
                                                    {errors.btw_id}
                                                </p>
                                            ) : null}
                                        </div>

                                        <div className="flex flex-col gap-1.5">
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
                                                <p
                                                    id="iban-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
                                                    {errors.iban}
                                                </p>
                                            ) : null}
                                        </div>

                                        <div className="flex flex-col gap-1.5">
                                            <label
                                                htmlFor="default_payment_term_days"
                                                className="text-sm font-medium text-[#1b1b18]"
                                            >
                                                Standaard betalingstermijn (dagen)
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
                                </fieldset>

                                <fieldset className="flex flex-col gap-4 border-t border-[#1b1b18]/10 pt-6">
                                    <legend className="text-base font-semibold text-[#1b1b18]">Beheerderaccount</legend>
                                    <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                                        <div className="flex flex-col gap-1.5">
                                            <label htmlFor="name" className="text-sm font-medium text-[#1b1b18]">
                                                Volledige naam
                                            </label>
                                            <input
                                                id="name"
                                                name="name"
                                                type="text"
                                                autoComplete="name"
                                                placeholder="Sanne de Vries"
                                                aria-invalid={Boolean(errors.name)}
                                                aria-describedby={errors.name ? 'name-error' : undefined}
                                                className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                            />
                                            {errors.name ? (
                                                <p
                                                    id="name-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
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
                                                autoComplete="email"
                                                placeholder="sanne@frishelder.nl"
                                                aria-invalid={Boolean(errors.email)}
                                                aria-describedby={errors.email ? 'email-error' : undefined}
                                                className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                            />
                                            {errors.email ? (
                                                <p
                                                    id="email-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
                                                    {errors.email}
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

                                        <div className="flex flex-col gap-1.5">
                                            <label
                                                htmlFor="password_confirmation"
                                                className="text-sm font-medium text-[#1b1b18]"
                                            >
                                                Wachtwoord bevestigen
                                            </label>
                                            <input
                                                id="password_confirmation"
                                                name="password_confirmation"
                                                type="password"
                                                autoComplete="new-password"
                                                aria-invalid={Boolean(errors.password_confirmation)}
                                                aria-describedby={
                                                    errors.password_confirmation
                                                        ? 'password_confirmation-error'
                                                        : undefined
                                                }
                                                className="min-h-11 w-full rounded-lg border border-stone-300 bg-white px-3.5 py-2 text-sm text-[#1b1b18] placeholder:text-stone-400 focus:border-[#1b1b18] focus:outline-2 focus:outline-offset-0 focus:outline-[#1b1b18]/20 aria-[invalid=true]:border-red-500"
                                            />
                                            {errors.password_confirmation ? (
                                                <p
                                                    id="password_confirmation-error"
                                                    role="alert"
                                                    className="text-xs font-medium text-red-700"
                                                >
                                                    {errors.password_confirmation}
                                                </p>
                                            ) : null}
                                        </div>
                                    </div>
                                </fieldset>

                                <div className="flex flex-col gap-3 pt-2">
                                    <button
                                        type="submit"
                                        disabled={processing}
                                        className="inline-flex min-h-11 w-full cursor-pointer items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2.5 text-sm font-semibold text-white transition hover:bg-[#2f2f2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18] disabled:cursor-not-allowed disabled:opacity-50"
                                    >
                                        {processing ? 'Bezig met aanmaken...' : 'Organisatie aanmaken'}
                                    </button>
                                </div>
                            </>
                        )}
                    </Form>
                </div>

                <p className="text-center text-sm text-[#5c5b57]">
                    <Link
                        href="/login"
                        className="font-medium text-[#1b1b18] underline decoration-[#1b1b18]/30 underline-offset-4 transition hover:decoration-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                    >
                        Al een account? Inloggen
                    </Link>
                </p>
            </main>
        </div>
    );
}
