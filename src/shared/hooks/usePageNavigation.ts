import { useCallback } from 'react';
import { useLocation, useNavigate, type To } from 'react-router-dom';

/**
 * Shared navigation for pages opened above the persistent Moodboard.
 * Browser history restores the exact origin; direct-entry pages use a safe fallback.
 */
export function usePageNavigation(fallback: To = '/') {
  const navigate = useNavigate();
  const location = useLocation();

  const goBack = useCallback(() => {
    const historyIndex = window.history.state?.idx;
    if (typeof historyIndex === 'number' && historyIndex > 0) {
      navigate(-1);
      return;
    }
    navigate(fallback, { replace: true });
  }, [fallback, navigate]);

  const openPage = useCallback((to: To) => navigate(to), [navigate]);
  return { goBack, openPage, location };
}
