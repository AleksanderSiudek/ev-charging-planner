import { useCallback, useSyncExternalStore } from 'react';

export const ROUTES = ['mix', 'window', 'reservations'] as const;
export type Route = (typeof ROUTES)[number];

function currentRoute(): Route {
  const name = /^#\/(\w+)/.exec(window.location.hash)?.[1];
  return ROUTES.find(route => route === name) ?? 'mix';
}

function subscribe(onChange: () => void) {
  window.addEventListener('hashchange', onChange);
  return () => window.removeEventListener('hashchange', onChange);
}

/** Tiny hash-based router: "#/reservations" selects the reservations view. Works on any static host. */
export function useHashRoute(): [Route, (route: Route) => void] {
  const route = useSyncExternalStore(subscribe, currentRoute);
  const navigate = useCallback((next: Route) => {
    window.location.hash = `/${next}`;
  }, []);
  return [route, navigate];
}
