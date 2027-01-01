import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import type { MutableRefObject, RefObject } from 'react';
import type { DockPanel } from './useDockController';

interface UseDockVisibilityOptions {
  dockPanel: DockPanel;
  attachmentMenuRef: RefObject<HTMLDivElement>;
  dockAnimationRef: MutableRefObject<Animation | null>;
}

export function useDockVisibility({ dockPanel, attachmentMenuRef, dockAnimationRef }: UseDockVisibilityOptions) {
  const [dockScrollHidden, setDockScrollHidden] = useState(false);
  const scrollPositionsRef = useRef(new WeakMap<EventTarget, number>());

  useEffect(() => {
    const handleScroll = (event: Event) => {
      const eventTarget = event.target;
      const target = eventTarget instanceof Document
        ? eventTarget.scrollingElement
        : eventTarget instanceof HTMLElement
          ? eventTarget
          : null;
      if (!target || attachmentMenuRef.current?.contains(target)) return;
      const currentTop = target.scrollTop;
      const previousTop = scrollPositionsRef.current.get(target) ?? currentTop;
      scrollPositionsRef.current.set(target, currentTop);
      const delta = currentTop - previousTop;
      if (Math.abs(delta) < 2) return;
      setDockScrollHidden(delta > 0);
    };
    const handleMoodboardScroll = (event: Event) => {
      if (dockPanel) return;
      const detail = (event as CustomEvent<{ hidden?: boolean }>).detail;
      if (typeof detail?.hidden === 'boolean') setDockScrollHidden(detail.hidden);
    };
    document.addEventListener('scroll', handleScroll, true);
    window.addEventListener('simatu:content-scroll-direction', handleMoodboardScroll);
    return () => {
      document.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('simatu:content-scroll-direction', handleMoodboardScroll);
    };
  }, [attachmentMenuRef, dockPanel]);

  useEffect(() => {
    if (dockPanel) setDockScrollHidden(false);
  }, [dockPanel]);

  useLayoutEffect(() => {
    const dock = attachmentMenuRef.current;
    if (!dock) return;
    const updateVisibleViewport = () => {
      const viewport = window.visualViewport;
      const visibleHeight = viewport?.height ?? window.innerHeight;
      const visibleTop = viewport?.offsetTop ?? 0;
      const bottomOffset = Math.max(8, window.innerHeight - visibleTop - visibleHeight + 8);
      dock.style.setProperty('--simatu-visible-height', `${visibleHeight}px`);
      dock.style.setProperty('--simatu-dock-bottom', `${bottomOffset}px`);
      if (dock.querySelector('.simatu-attachment-expansion.is-open') && !dockAnimationRef.current) {
        const frame = dock.querySelector<HTMLElement>('.simatu-attachment-expansion-inner');
        const expansion = dock.querySelector<HTMLElement>('.simatu-attachment-expansion');
        if (frame && expansion) expansion.style.height = `${frame.getBoundingClientRect().height}px`;
      }
    };
    updateVisibleViewport();
    window.addEventListener('resize', updateVisibleViewport);
    window.visualViewport?.addEventListener('resize', updateVisibleViewport);
    window.visualViewport?.addEventListener('scroll', updateVisibleViewport);
    return () => {
      window.removeEventListener('resize', updateVisibleViewport);
      window.visualViewport?.removeEventListener('resize', updateVisibleViewport);
      window.visualViewport?.removeEventListener('scroll', updateVisibleViewport);
    };
  }, [attachmentMenuRef, dockAnimationRef]);

  return { dockScrollHidden, setDockScrollHidden };
}
