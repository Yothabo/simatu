import './FloatingDialog.css';
import React, { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { createPortal } from 'react-dom';

type AnchorRef = { current: HTMLElement | null };
type FloatingDialogProps = {
  open: boolean;
  anchorRef: AnchorRef;
  onClose: () => void;
  children: React.ReactNode;
  className?: string;
  ariaLabel: string;
  width?: number;
  gap?: number;
};

type Position = { top: number; left: number; ready: boolean };

const VIEWPORT_GUTTER = 16;
const MAX_DIALOG_HEIGHT = 560;

export default function FloatingDialog({
  open, anchorRef, onClose, children, className = '', ariaLabel, width = 360, gap = 10,
}: FloatingDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<Position>({ top: 0, left: 0, ready: false });

  useEffect(() => {
    if (!open) return;

    const handlePointerDown = (event: PointerEvent) => {
      const target = event.target;
      if (!(target instanceof Node)) return;
      if (panelRef.current?.contains(target) || anchorRef.current?.contains(target)) return;
      onClose();
    };
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };

    document.addEventListener('pointerdown', handlePointerDown);
    document.addEventListener('keydown', handleKeyDown);
    return () => {
      document.removeEventListener('pointerdown', handlePointerDown);
      document.removeEventListener('keydown', handleKeyDown);
    };
  }, [open, anchorRef, onClose]);

  useLayoutEffect(() => {
    if (!open) {
      setPosition((current) => current.ready ? { ...current, ready: false } : current);
      return;
    }

    const updatePosition = () => {
      const anchor = anchorRef.current;
      const panel = panelRef.current;
      if (!anchor || !panel) return;

      const viewport = window.visualViewport;
      const viewportTop = viewport?.offsetTop ?? 0;
      const viewportLeft = viewport?.offsetLeft ?? 0;
      const viewportWidth = viewport?.width ?? window.innerWidth;
      const viewportHeight = viewport?.height ?? window.innerHeight;
      const viewportBottom = viewportTop + viewportHeight;
      const viewportRight = viewportLeft + viewportWidth;
      const anchorRect = anchor.getBoundingClientRect();

      const panelWidth = Math.max(0, Math.min(width, viewportWidth - VIEWPORT_GUTTER * 2));
      const left = Math.max(
        viewportLeft + VIEWPORT_GUTTER,
        Math.min(
          anchorRect.left + anchorRect.width / 2 - panelWidth / 2,
          viewportRight - panelWidth - VIEWPORT_GUTTER,
        ),
      );

      const spaceAbove = Math.max(0, anchorRect.top - viewportTop - gap - VIEWPORT_GUTTER);
      const spaceBelow = Math.max(0, viewportBottom - anchorRect.bottom - gap - VIEWPORT_GUTTER);
      const availableSpace = Math.max(spaceAbove, spaceBelow);
      const maxHeight = Math.max(0, Math.min(MAX_DIALOG_HEIGHT, availableSpace));
      panel.style.maxHeight = `${maxHeight}px`;

      const panelHeight = panel.getBoundingClientRect().height;
      const fitsAbove = spaceAbove >= panelHeight;
      const fitsBelow = spaceBelow >= panelHeight;
      const placeAbove = fitsAbove || (!fitsBelow && spaceAbove >= spaceBelow);
      const top = placeAbove
        ? Math.max(viewportTop + VIEWPORT_GUTTER, anchorRect.top - panelHeight - gap)
        : Math.min(viewportBottom - panelHeight - VIEWPORT_GUTTER, anchorRect.bottom + gap);

      setPosition({ top, left, ready: true });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', updatePosition);
    viewport?.addEventListener('scroll', updatePosition);

    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updatePosition) : null;
    if (anchorRef.current) observer?.observe(anchorRef.current);
    if (panelRef.current) observer?.observe(panelRef.current);

    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      viewport?.removeEventListener('resize', updatePosition);
      viewport?.removeEventListener('scroll', updatePosition);
      observer?.disconnect();
    };
  }, [open, anchorRef, width, gap, children]);

  if (!open) return null;
  return createPortal(
    <div className="simatu-floating-layer">
      <div
        ref={panelRef}
        className={`simatu-floating-dialog ${className}`}
        role="dialog"
        aria-label={ariaLabel}
        style={{
          top: position.top,
          left: position.left,
          width: `min(${width}px, calc(100vw - 32px))`,
          visibility: position.ready ? 'visible' : 'hidden',
        }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
