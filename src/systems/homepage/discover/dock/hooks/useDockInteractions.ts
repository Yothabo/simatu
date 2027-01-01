import { useEffect } from 'react';
import type { RefObject } from 'react';
import type { DockPanel } from './useDockController';

interface UseDockInteractionsOptions {
  dockPanel: DockPanel;
  attachmentMenuRef: RefObject<HTMLDivElement>;
  setDockPanelSmoothly: (panel: DockPanel) => void;
  setChatAttachmentOpen: (open: boolean) => void;
  setEditingChatMessageId: (id: string | null) => void;
  setDescription: (value: string) => void;
  setImages: (files: File[]) => void;
  setAttachmentError: (value: string) => void;
}

export function useDockInteractions({
  dockPanel, attachmentMenuRef, setDockPanelSmoothly,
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

}

