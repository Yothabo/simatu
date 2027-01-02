import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AssistantConversation, AssistantMessage } from '../panels/smart-chat/smart-chat.types';

export function createAssistantConversationTitle(messages: AssistantMessage[]) {
  const firstRequest = messages.find((message) => message.text.trim())?.text ?? '';
  const normalized = firstRequest.replace(/\\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  if (!normalized) return 'Photo request';
  const title = normalized.charAt(0).toLocaleUpperCase() + normalized.slice(1);
  if (title.length <= 56) return title;
  const wordBoundary = title.lastIndexOf(' ', 55);
  return title.slice(0, wordBoundary > 24 ? wordBoundary : 55).trimEnd() + '…';
}

export function useSmartChatConversations() {
  const [assistantConversations, setAssistantConversations] = useState<AssistantConversation[]>([]);
  const [activeAssistantConversationId, setActiveAssistantConversationId] = useState<string | null>(null);
  const [assistantThreadOpen, setAssistantThreadOpen] = useState(false);
  const [assistantReturningToList, setAssistantReturningToList] = useState(false);
  const assistantAttachmentUrlsRef = useRef<string[]>([]);
  const activeAssistantConversation = useMemo(
    () => assistantConversations.find((conversation) => conversation.id === activeAssistantConversationId) || null,
    [assistantConversations, activeAssistantConversationId],
  );
  const assistantMessages = activeAssistantConversation?.messages || [];

  useEffect(() => () => {
    assistantAttachmentUrlsRef.current.forEach((url) => {
      if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    });
    assistantAttachmentUrlsRef.current = [];
  }, []);

  const sendAssistantMessage = useCallback((message: string, images: File[]) => {
    const attachments = images.map((file) => {
      const url = URL.createObjectURL(file);
      assistantAttachmentUrlsRef.current.push(url);
      return { name: file.name, url };
    });
    const createdAt = Date.now();
    const messageRecord: AssistantMessage = { id: `assistant-request-${createdAt}`, text: message, attachments, createdAt };
    if (assistantThreadOpen && activeAssistantConversationId) {
      setAssistantConversations((current) => current.map((conversation) => conversation.id === activeAssistantConversationId
        ? { ...conversation, preview: message || (attachments.length === 1 ? 'Photo' : `${attachments.length} photos`), updatedAt: createdAt, messages: [...conversation.messages, messageRecord] }
        : conversation));
      return;
    }
    const title = createAssistantConversationTitle(message);
    const conversation: AssistantConversation = {
      id: `ask-${createdAt}`,
      title: 'Smart Chat',
      preview: message || (attachments.length === 1 ? 'Photo' : `${attachments.length} photos`),
      updatedAt: createdAt,
      messages: [messageRecord],
    };
    setAssistantConversations((current) => [conversation, ...current]);
    setActiveAssistantConversationId(conversation.id);
    setAssistantThreadOpen(true);
  }, [activeAssistantConversationId, assistantThreadOpen]);

  const openAssistantConversation = useCallback((conversationId: string) => {
    setActiveAssistantConversationId(conversationId);
    setAssistantThreadOpen(true);
  }, []);

  const returnToAssistantList = useCallback(() => {
    // Leaving the thread completes this Smart Chat session. Keep the neutral
    // default while it is active, then name it from the user's opening request.
    if (activeAssistantConversationId) {
      setAssistantConversations((current) => current.map((conversation) =>
        conversation.id === activeAssistantConversationId
          ? { ...conversation, title: createAssistantConversationTitle(conversation.messages) }
          : conversation,
      ));
    }
    setAssistantReturningToList(true);
    setAssistantThreadOpen(false);
  }, [activeAssistantConversationId]);

  const finishAssistantReturn = useCallback(() => setAssistantReturningToList(false), []);

  return {
    assistantConversations,
    setAssistantConversations,
    activeAssistantConversationId,
    setActiveAssistantConversationId,
    assistantThreadOpen,
    setAssistantThreadOpen,
    assistantReturningToList,
    setAssistantReturningToList,
    activeAssistantConversation,
    assistantMessages,
    sendAssistantMessage,
    openAssistantConversation,
    returnToAssistantList,
    finishAssistantReturn,
  };
}
