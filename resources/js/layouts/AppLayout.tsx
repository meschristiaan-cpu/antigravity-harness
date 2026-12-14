import { Form, Head, Link, usePage } from '@inertiajs/react';
import type { ReactNode } from 'react';

import AlertBanner from '@/components/AlertBanner';
import RoleBadge from '@/components/RoleBadge';
import type { SharedPageProps } from '@/types/auth';

interface AppLayoutProps {
    title: string;
    children: ReactNode;
}

interface NavItem {
    href: string;
    label: string;
    visible: boolean;
}

export default function AppLayout({ title, children }: AppLayoutProps) {
    const page = usePage<SharedPageProps>();
    const { auth, status } = page.props;
    const flashStatus = typeof page.flash?.status === 'string' ? page.flash.status : null;
    const bannerStatus = status ?? flashStatus;
    const currentUrl = page.url;

    const isCleaner = auth?.user.role === 'cleaner';

    const navItems: NavItem[] = [
        { href: '/dashboard', label: 'Overzicht', visible: true },
        {
            href: '/companies',
            label: 'Bedrijven',
            visible: Boolean(auth?.permissions.can_manage_companies),
        },
        {
            href: '/team',
            label: 'Teambeheer',
            visible: Boolean(auth?.permissions.can_manage_users),
        },
    ];

    const visibleNavItems = navItems.filter((item) => item.visible);

    function isActive(href: string): boolean {
        if (href === '/dashboard') {
            return currentUrl === '/dashboard' || currentUrl.startsWith('/dashboard?');
        }
        return currentUrl === href || currentUrl.startsWith(`${href}/`) || currentUrl.startsWith(`${href}?`);
    }

    return (
        <div className="min-h-screen overflow-x-hidden bg-[#FDFDFC] font-sans text-[#1b1b18]">
            <Head title={`${title} — KantoorSchoon`} />

            <header className="border-b border-[#1b1b18]/10 bg-white">
                <div
                    className={`mx-auto flex flex-col gap-3 px-4 py-3 sm:px-6 ${isCleaner ? 'max-w-xl' : 'max-w-6xl'}`}
                >
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div className="flex min-w-0 items-center gap-3">
                            <Link
                                href="/dashboard"
                                className="flex shrink-0 items-center gap-2 rounded-md text-base font-semibold tracking-tight text-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]"
                            >
                                <span
                                    aria-hidden="true"
                                    className="inline-flex h-7 w-7 items-center justify-center rounded-md bg-[#F53003] text-xs font-bold text-white"
                                >
                                    KS
                                </span>
                                <span>KantoorSchoon</span>
                            </Link>
                            {auth ? (
                                <span className="truncate border-l border-[#1b1b18]/15 pl-3 text-sm font-medium text-[#5c5b57]">
                                    {auth.tenant.name}
                                </span>
                            ) : null}
                        </div>

                        {auth ? (
                            <div className="flex flex-wrap items-center gap-2.5">
                                <div className="flex items-center gap-2">
                                    <span className="max-w-44 truncate text-sm font-medium text-[#1b1b18]">
                                        {auth.user.name}
                                    </span>
                                    <RoleBadge role={auth.user.role} />
                                </div>
                                <Form action="/logout" method="post">
                                    {({ processing }) => (
                                        <button
                                            type="submit"
                                            disabled={processing}
                                            className="inline-flex min-h-10 cursor-pointer items-center justify-center rounded-md border border-[#1b1b18]/15 bg-white px-3 py-1.5 text-sm font-medium text-[#1b1b18] transition hover:bg-stone-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18] disabled:cursor-not-allowed disabled:opacity-50"
                                        >
                                            {processing ? 'Uitloggen...' : 'Uitloggen'}
                                        </button>
                                    )}
                                </Form>
                            </div>
                        ) : null}
                    </div>

                    {auth ? (
                        <nav
                            aria-label="Hoofdnavigatie"
                            className="flex flex-wrap items-center gap-1.5 border-t border-[#1b1b18]/5 pt-2"
                        >
                            {visibleNavItems.map((item) => {
                                const active = isActive(item.href);
                                return (
                                    <Link
                                        key={item.href}
                                        href={item.href}
                                        aria-current={active ? 'page' : undefined}
                                        className={
                                            active
                                                ? 'inline-flex min-h-10 items-center rounded-md bg-[#1b1b18] px-3.5 py-2 text-sm font-medium text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]'
                                                : 'inline-flex min-h-10 items-center rounded-md px-3.5 py-2 text-sm font-medium text-[#5c5b57] transition hover:bg-stone-100 hover:text-[#1b1b18] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1b1b18]'
                                        }
                                    >
                                        {item.label}
                                    </Link>
                                );
                            })}
                        </nav>
                    ) : null}
                </div>
            </header>

            <main
                className={`mx-auto flex w-full flex-col gap-6 px-4 py-6 sm:px-6 sm:py-8 ${
                    isCleaner ? 'max-w-xl' : 'max-w-6xl'
                }`}
            >
                {bannerStatus ? <AlertBanner variant="success" message={bannerStatus} /> : null}
                {children}
            </main>
        </div>
    );
}
