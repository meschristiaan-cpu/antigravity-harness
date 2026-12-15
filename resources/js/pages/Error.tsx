import { Head, Link } from '@inertiajs/react';

interface Props {
    error: {
        status: number;
        message: string;
    };
}

export default function Error({ error }: Props) {
    return (
        <>
            <Head title={`${error.status} — Kanban`} />
            <div className="flex min-h-screen items-center justify-center bg-white px-6 text-[#1b1b18]">
                <main className="flex flex-col items-center gap-5 text-center">
                    <div className="flex items-center gap-4 text-[#706f6c]">
                        <span className="border-r border-[#1b1b18]/10 pr-4 text-lg font-medium text-[#1b1b18]">
                            {error.status}
                        </span>
                        <p className="text-sm">{error.message}</p>
                    </div>
                    <Link
                        href="/"
                        className="rounded-lg border border-[#d8d8d2] bg-white px-3.5 py-1.5 text-xs font-medium text-[#1b1b18] transition hover:bg-[#f8f8f7] focus-visible:ring-2 focus-visible:ring-[#1b1b18] focus-visible:ring-offset-2 focus-visible:outline-none"
                    >
                        Return home
                    </Link>
                </main>
            </div>
        </>
    );
}
