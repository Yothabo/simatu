import { useLayoutEffect } from 'react';
import type { RefObject } from 'react';
import type { DockPanel } from './useDockController';

interface UseDockInputSizingOptions {
  messageInputRef: RefObject<HTMLTextAreaElement>;
  description: string;
  dockPanel: DockPanel;
  chatThreadOpen: boolean;
}

export function useDockInputSizing({ messageInputRef, description, dockPanel, chatThreadOpen }: UseDockInputSizingOptions) {
  useLayoutEffect(() => {
    const input = messageInputRef.current;
    if (!input) return;
    const resizeInput = () => {
      input.style.height = 'auto';
      const styles = window.getComputedStyle(input);
      const lineHeight = Number.parseFloat(styles.lineHeight) || 20;
      const padding = (Number.parseFloat(styles.paddingTop) || 0) + (Number.parseFloat(styles.paddingBottom) || 0);
      const visibleHeight = window.visualViewport?.height ?? window.innerHeight;
      const maxHeight = Math.max(38, Math.min(120, visibleHeight * 0.22));
      input.style.setProperty('--simatu-chat-input-max-height', `${maxHeight}px`);
      const contentHeight = Math.max(lineHeight + padding, input.scrollHeight);
      input.style.height = `${Math.min(contentHeight, maxHeight)}px`;
      input.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
      input.scrollTop = input.scrollHeight;
    };
    resizeInput();
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', resizeInput);
    viewport?.addEventListener('scroll', resizeInput);
    window.addEventListener('resize', resizeInput);
    return () => {
      viewport?.removeEventListener('resize', resizeInput);
      viewport?.removeEventListener('scroll', resizeInput);
      window.removeEventListener('resize', resizeInput);
    };
  }, [description, dockPanel, chatThreadOpen, messageInputRef]);
}
