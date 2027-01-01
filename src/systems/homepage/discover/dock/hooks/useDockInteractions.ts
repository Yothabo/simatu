import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { DockPanel } from './useDockController';

interface UseDockInteractionsOptions {
  dockPanel: DockPanel;
  chatAttachmentOpen: boolean;
  attachmentMenuRef: RefObject<HTMLDivElement>;
  setDockPanelSmoothly: (panel: DockPanel) => void;
  setChatAttachmentOpen: (open: boolean) => void;
  setEditingChatMessageId: (id: string | null) => void;
  setDescription: (value: string) => void;
  setImages: (files: File[]) => void;
  setAttachmentError: (value: string) => void;
}

export function useDockInteractions({
  dockPanel, chatAttachmentOpen, attachmentMenuRef, setDockPanelSmoothly,
  setChatAttachmentOpen, setEditingChatMessageId, setDescription, setImages, setAttachmentError,
}: UseDockInteractionsOptions) {
  useEffect(() => {
    const handleEditStart = (event: Event) => {
      const detail = (event as CustomEvent<{ messageId: string; text: string }>).detail;
      if (!detail?.messageId || typeof detail.text !== 'string') return;
      setEditingChatMessageId(detail.messageId);
      setDescription(detail.text);
      setImages([]);
      setAttachmentError('');
      setChatAttachmentOpen(false);
    };
    window.addEventListener('simatu:chat-edit-start', handleEditStart);
    return () => window.removeEventListener('simatu:chat-edit-start', handleEditStart);
  }, [setAttachmentError, setChatAttachmentOpen, setDescription, setEditingChatMessageId, setImages]);

  useEffect(() => {
    if (dockPanel !== 'attachments' && !chatAttachmentOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!attachmentMenuRef.current?.contains(event.target as Node)) {
        if (dockPanel === 'attachments') setDockPanelSmoothly(null);
        setChatAttachmentOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (dockPanel === 'attachments') setDockPanelSmoothly(null);
        setChatAttachmentOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [attachmentMenuRef, chatAttachmentOpen, dockPanel, setChatAttachmentOpen, setDockPanelSmoothly]);
}
