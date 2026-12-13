import { useCallback, useEffect, useState } from 'react';

export type AppRoute =
  | { name: 'root' }
  | { name: 'login' }
  | { name: 'patients' }
  | { name: 'patient-dossier'; patientId: string }
  | { name: 'audit' }
  | { name: 'not-found'; pathname: string };

export function parseRoute(pathname: string): AppRoute {
  const normalized = pathname.length > 1 ? pathname.replace(/\/+$/, '') : pathname;

  if (normalized === '' || normalized === '/') {
    return { name: 'root' };
  }
  if (normalized === '/login') {
    return { name: 'login' };
  }
  if (normalized === '/patients') {
    return { name: 'patients' };
  }
  if (normalized === '/audit') {
    return { name: 'audit' };
  }

  const patientMatch = /^\/patients\/([^/]+)$/.exec(normalized);
  if (patientMatch) {
    return {
      name: 'patient-dossier',
      patientId: decodeURIComponent(patientMatch[1]),
    };
  }

  return { name: 'not-found', pathname: normalized };
}

export function usePathnameRouter(): {
  pathname: string;
  route: AppRoute;
  navigate: (to: string, options?: { replace?: boolean }) => void;
} {
  const [pathname, setPathname] = useState<string>(() => window.location.pathname);

  useEffect(() => {
    const handlePopState = () => {
      setPathname(window.location.pathname);
    };
    window.addEventListener('popstate', handlePopState);
    return () => {
      window.removeEventListener('popstate', handlePopState);
    };
  }, []);

  const navigate = useCallback((to: string, options?: { replace?: boolean }) => {
    if (window.location.pathname !== to) {
      if (options?.replace) {
        window.history.replaceState(null, '', to);
      } else {
        window.history.pushState(null, '', to);
      }
    }
    setPathname(to);
  }, []);

  return {
    pathname,
    route: parseRoute(pathname),
    navigate,
  };
}
