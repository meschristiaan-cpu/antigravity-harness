import { Head, Link, usePage } from '@inertiajs/react';

import type { SharedPageProps } from '@/types/auth';

interface ErrorProps {
    error: {
        status: number;
        message: string;
    };
}

interface ErrorCopy {
    title: string;
    description: string;
}

function getErrorCopy(status: number): ErrorCopy {
    switch (status) {
        case 401:
            return {
                title: 'Niet aangemeld',
                description: 'Je sessie is verlopen of je bent niet ingelogd. Log opnieuw in om verder te gaan.',
            };
        case 403:
            return {
                title: 'Geen toegang',
                description: 'Je hebt met je huidige rol geen toestemming om deze pagina of actie uit te voeren.',
            };
        case 404:
            return {
                title: 'Pagina niet gevonden',
                description:
                    'De opgevraagde pagina of het onderdeel bestaat niet of is niet beschikbaar binnen je organisatie.',
            };
        case 500:
            return {
                title: 'Er ging iets mis',
                description: 'Er is een onverwachte fout opgetreden. Probeer het later opnieuw.',
            };
        default:
            return {
                title: 'Verzoek kon niet worden verwerkt',
                description: 'Controleer de pagina of probeer het opnieuw.',
            };
    }
}

export default function Error({ error }: ErrorProps) {
    const { auth } = usePage<SharedPageProps>().props;
    const copy = getErrorCopy(error.status);

    return (
        <div className="flex min-h-screen items-center justify-center overflow-x-hidden bg-[#FDFDFC] px-4 py-12 font-sans text-[#1b1b18]">
            <Head title={`${error.status} — ${copy.title} — KantoorSchoon`} />

            <main className="flex w-full max-w-md flex-col items-center gap-6 rounded-xl border border-[#1b1b18]/10 bg-white p-8 text-center shadow-xs">
                <span className="inline-flex items-center rounded-full bg-stone-100 px-3 py-1 text-sm font-semibold tabular-nums text-[#1b1b18]">
                    {error.status}
                </span>

                <div className="flex flex-col gap-2">
                    <h1 className="text-xl font-semibold tracking-tight text-[#1b1b18]">{copy.title}</h1>
                    <p className="text-sm text-[#5c5b57]">{copy.description}</p>
                </div>

                <div className="flex flex-wrap items-center justify-center gap-3 pt-1">
                    {auth ? (
                        <Link
                            href="/dashboard"
                            className="inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2f2f2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                        >
                            Naar overzicht
                        </Link>
                    ) : null}

                    <Link
                        href="/login"
                        className={
                            auth
                                ? 'inline-flex min-h-10 items-center justify-center rounded-lg border border-[#1b1b18]/15 bg-white px-4 py-2 text-sm font-medium text-[#1b1b18] transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]'
                                : 'inline-flex min-h-10 items-center justify-center rounded-lg bg-[#1b1b18] px-4 py-2 text-sm font-medium text-white transition hover:bg-[#2f2f2b] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]'
                        }
                    >
                        Naar inloggen
                    </Link>
                </div>
            </main>
        </div>
    );
}
