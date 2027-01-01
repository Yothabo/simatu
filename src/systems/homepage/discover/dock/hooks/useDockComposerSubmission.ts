import { useCallback, useEffect, useRef, useState } from 'react';
import type { DockPanel } from './useDockController';

interface UseDockComposerSubmissionOptions {
  description: string;
  images: File[];
  editingChatMessageId: string | null;
  assistantConversationOpen: boolean;
  conversationHistoryOpen: boolean;
  chatThreadOpen: boolean;
  sendAssistantMessage: (message: string, images: File[]) => void;
  setDockPanelSmoothly: (panel: DockPanel) => void;
  setDescription: (value: string) => void;
  setImages: (files: File[]) => void;
  setAttachmentError: (value: string) => void;
  setEditingChatMessageId: (id: string | null) => void;
}

export function useDockComposerSubmission({
  description, images, editingChatMessageId, assistantConversationOpen, conversationHistoryOpen,
  chatThreadOpen, sendAssistantMessage, setDockPanelSmoothly, setDescription, setImages,
  setAttachmentError, setEditingChatMessageId,
}: UseDockComposerSubmissionOptions) {
  const [outgoingMessage, setOutgoingMessage] = useState('');
  const outgoingMessageTimerRef = useRef<number | null>(null);

  useEffect(() => () => {
    if (outgoingMessageTimerRef.current !== null) window.clearTimeout(outgoingMessageTimerRef.current);
  }, []);

  const playMessageCloudEffect = useCallback((message: string) => {
    if (!message) return;
    if (outgoingMessageTimerRef.current !== null) window.clearTimeout(outgoingMessageTimerRef.current);
    setOutgoingMessage(message);
    outgoingMessageTimerRef.current = window.setTimeout(() => {
      setOutgoingMessage('');
      outgoingMessageTimerRef.current = null;
    }, 760);
  }, []);

  const submit = useCallback(() => {
    const message = description.trim();
    if (assistantConversationOpen || (!conversationHistoryOpen && !chatThreadOpen)) {
      if (!message && !images.length) return;
      sendAssistantMessage(message, images);
      playMessageCloudEffect(message);
      setDescription('');
      setImages([]);
      setAttachmentError('');
      if (!assistantConversationOpen) setDockPanelSmoothly('assistant');
      return;
    }
    if (conversationHistoryOpen && chatThreadOpen) {
      if (editingChatMessageId) {
        window.dispatchEvent(new CustomEvent('simatu:chat-edit-save', { detail: { messageId: editingChatMessageId, text: message } }));
        setEditingChatMessageId(null);
        setDescription('');
        return;
      }
      if (!message && !images.length) return;
      window.dispatchEvent(new CustomEvent('simatu:chat-send', { detail: { text: message, attachments: images } }));
      playMessageCloudEffect(message);
      setDescription('');
      setImages([]);
      setAttachmentError('');
    }
  }, [
    assistantConversationOpen, chatThreadOpen, conversationHistoryOpen, description, editingChatMessageId,
    images, playMessageCloudEffect, sendAssistantMessage, setAttachmentError, setDescription,
    setDockPanelSmoothly, setEditingChatMessageId, setImages,
  ]);

  return { outgoingMessage, submit };
}
