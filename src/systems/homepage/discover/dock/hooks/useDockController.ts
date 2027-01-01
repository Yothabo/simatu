import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';

export type DockPanel = 'saved' | 'recent' | 'conversations' | 'assistant' | null;

interface UseDockControllerOptions {
  setChatThreadOpen: (open: boolean) => void;
  setAssistantThreadOpen: (open: boolean) => void;
}

export function useDockController({ setChatThreadOpen, setAssistantThreadOpen }: UseDockControllerOptions) {
  const [dockPanel, setDockPanel] = useState<DockPanel>(null);
  const [libraryPanelVisible, setLibraryPanelVisible] = useState(false);
  const dockPanelRef = useRef<HTMLDivElement>(null);
  const dockAnimationRef = useRef<Animation | null>(null);
  const dockStartHeightRef = useRef<number | null>(null);

  const setDockPanelSmoothly = useCallback((nextPanel: DockPanel) => {
    if (nextPanel !== 'conversations') setChatThreadOpen(false);
    if (nextPanel !== 'assistant') setAssistantThreadOpen(false);
    const element = dockPanelRef.current;
    if (element) {
      const currentHeight = element.getBoundingClientRect().height;
      dockAnimationRef.current?.cancel();
      dockAnimationRef.current = null;
      element.style.height = `${currentHeight}px`;
      dockStartHeightRef.current = currentHeight;
    }
    setDockPanel(nextPanel);
  }, [setAssistantThreadOpen, setChatThreadOpen]);

  useEffect(() => {
    if (dockPanel === 'saved') setLibraryPanelVisible(true);
  }, [dockPanel]);

  useLayoutEffect(() => {
    const element = dockPanelRef.current;
    if (!element) return;

    const startHeight = dockStartHeightRef.current ?? element.getBoundingClientRect().height;
    dockStartHeightRef.current = null;
    const panelFrame = element.querySelector<HTMLElement>('.simatu-attachment-expansion-inner');
    const targetHeight = dockPanel ? (panelFrame?.getBoundingClientRect().height ?? element.scrollHeight) : 0;
    element.style.height = `${startHeight}px`;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      element.style.height = `${targetHeight}px`;
      if (!dockPanel) setLibraryPanelVisible(false);
      return;
    }

    if (Math.abs(startHeight - targetHeight) < 1) {
      element.style.height = `${targetHeight}px`;
      if (!dockPanel) setLibraryPanelVisible(false);
      return;
    }

    const panelStyles = window.getComputedStyle(element);
    const durationToken = panelStyles.getPropertyValue(dockPanel ? '--dock-panel-open-duration' : '--dock-panel-close-duration').trim();
    const duration = Number.parseFloat(durationToken) || (dockPanel ? 320 : 220);
    const easing = panelStyles.getPropertyValue(dockPanel ? '--dock-panel-open-ease' : '--dock-panel-close-ease').trim() || (dockPanel ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.4,0,1,1)');
    const animation = element.animate(
      [{ height: `${startHeight}px` }, { height: `${targetHeight}px` }],
      { duration, easing }
    );
    dockAnimationRef.current = animation;
    animation.onfinish = () => {
      if (dockAnimationRef.current !== animation) return;
      element.style.height = `${targetHeight}px`;
      animation.cancel();
      dockAnimationRef.current = null;
      if (!dockPanel) setLibraryPanelVisible(false);
    };

    return () => {
      if (dockAnimationRef.current !== animation) return;
      const interruptedHeight = element.getBoundingClientRect().height;
      animation.cancel();
      element.style.height = `${interruptedHeight}px`;
      dockAnimationRef.current = null;
    };
  }, [dockPanel]);

  return { dockPanel, dockPanelRef, dockAnimationRef, libraryPanelVisible, setDockPanelSmoothly };
}
