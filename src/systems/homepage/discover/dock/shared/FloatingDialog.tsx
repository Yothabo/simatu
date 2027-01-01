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

export default function FloatingDialog({
  open, anchorRef, onClose, children, className = '', ariaLabel, width = 360, gap = 10,
}: FloatingDialogProps) {
  const panelRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<Position>({ top: 0, left: 0, ready: false });

  useEffect(() => {
    if (!open) return;
    const handleKeyDown = (event: KeyboardEvent) => { if (event.key === 'Escape') onClose(); };
    document.addEventListener('keydown', handleKeyDown);
    return () => document.removeEventListener('keydown', handleKeyDown);
  }, [open, onClose]);

  useLayoutEffect(() => {
    if (!open) {
      setPosition((current) => current.ready ? { ...current, ready: false } : current);
      return;
    }

    const updatePosition = () => {
      const anchor = anchorRef.current;
      const panel = panelRef.current;
      if (!anchor || !panel) return;
      const anchorRect = anchor.getBoundingClientRect();
      const panelRect = panel.getBoundingClientRect();
      const panelWidth = Math.min(width, window.innerWidth - VIEWPORT_GUTTER * 2);
      const left = Math.max(
        VIEWPORT_GUTTER,
        Math.min(anchorRect.left + anchorRect.width / 2 - panelWidth / 2, window.innerWidth - panelWidth - VIEWPORT_GUTTER),
      );
      const spaceAbove = anchorRect.top - gap - VIEWPORT_GUTTER;
      const spaceBelow = window.innerHeight - anchorRect.bottom - gap - VIEWPORT_GUTTER;
      const placeAbove = spaceAbove >= panelRect.height || spaceBelow < panelRect.height;
      const top = placeAbove
        ? Math.max(VIEWPORT_GUTTER, anchorRect.top - panelRect.height - gap)
        : Math.min(window.innerHeight - panelRect.height - VIEWPORT_GUTTER, anchorRect.bottom + gap);
      setPosition({ top, left, ready: true });
    };

    updatePosition();
    window.addEventListener('resize', updatePosition);
    window.addEventListener('scroll', updatePosition, true);
    const observer = typeof ResizeObserver !== 'undefined' ? new ResizeObserver(updatePosition) : null;
    if (anchorRef.current) observer?.observe(anchorRef.current);
    if (panelRef.current) observer?.observe(panelRef.current);
    return () => {
      window.removeEventListener('resize', updatePosition);
      window.removeEventListener('scroll', updatePosition, true);
      observer?.disconnect();
    };
  }, [open, anchorRef, width, gap, children]);

  if (!open) return null;
  return createPortal(
    <div className="simatu-floating-layer">
      <button type="button" className="simatu-floating-dismiss" aria-label={`Close ${ariaLabel}`} onClick={onClose} />
      <div
        ref={panelRef}
        className={`simatu-floating-dialog ${className}`}
        role="dialog"
        aria-label={ariaLabel}
        style={{ top: position.top, left: position.left, width: `min(${width}px, calc(100vw - 32px))`, visibility: position.ready ? 'visible' : 'hidden' }}
      >
        {children}
      </div>
    </div>,
    document.body,
  );
}
