import { useCallback } from 'react';
import { useLocation, useNavigate, type To } from 'react-router-dom';

interface SimatuReturnLocation {
  pathname: string;
  search: string;
  hash: string;
  state: unknown;
}

/**
 * Shared navigation for pages opened above the persistent Moodboard.
 * The first explicit return location is authoritative across nested page opens.
 * Direct entries fall back to browser history when an in-app origin is unavailable.
 */
export function usePageNavigation(fallback: To = '/') {
  const navigate = useNavigate();
  const location = useLocation();

  const goBack = useCallback(() => {
    const returnTo = (location.state as { simatuReturnTo?: SimatuReturnLocation } | null)?.simatuReturnTo;
    if (returnTo?.pathname) {
      navigate({ pathname: returnTo.pathname, search: returnTo.search, hash: returnTo.hash }, {
        replace: true,
        state: returnTo.state,
      });
      return;
    }

    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === 'number' && historyIndex > 0) {
      navigate(-1);
      return;
    }

    navigate(fallback, { replace: true });
  }, [fallback, location.state, navigate]);

  const openPage = useCallback((to: To) => {
    const currentState = location.state && typeof location.state === 'object'
      ? location.state as Record<string, unknown>
      : {};

    navigate(to, {
      state: {
        ...currentState,
        // Each page records its immediate parent. The parent's own return
        // state is preserved so closing nested pages unwinds one level at a time.
        simatuReturnTo: {
          pathname: location.pathname,
          search: location.search,
          hash: location.hash,
          state: location.state,
        },
      },
    });
  }, [location.hash, location.pathname, location.search, location.state, navigate]);

  return { goBack, openPage, location };
}
