import { useEffect, useMemo, useRef, useState } from 'react';
import { INITIAL_CONVERSATIONS } from './provider-chat.fixtures';
import type { ChatSendPayload, ProviderChatMessage } from './provider-chat.types';

interface UseProviderChatsOptions {
  onDraftChange: (value: string) => void;
  onThreadChange: (open: boolean) => void;
}

export function useProviderChats({ onDraftChange, onThreadChange }: UseProviderChatsOptions) {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [activeConversationId, setActiveConversationId] = useState('');
  const [threadOpen, setThreadOpen] = useState(false);
  const [messageActionsId, setMessageActionsId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const [requestStatus, setRequestStatus] = useState('');
  const attachmentUrlsRef = useRef<string[]>([]);
  const responseTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeConversationId) || null,
    [activeConversationId, conversations],
  );

  const selectConversation = (id: string) => {
    setActiveConversationId(id);
    setThreadOpen(true);
    onThreadChange(true);
    setConversations((current) => current.map((conversation) => (
      conversation.id === id ? { ...conversation, unread: 0 } : conversation
    )));
    onDraftChange('');
  };

  const closeThread = () => {
    setThreadOpen(false);
    onThreadChange(false);
  };

  const deleteActiveConversation = () => {
    if (!activeConversationId) return;
    setConversations((current) => current.filter((conversation) => conversation.id !== activeConversationId));
    setActiveConversationId('');
    setThreadOpen(false);
    setMessageActionsId(null);
    setEditingMessageId(null);
    setRequestStatus('');
    onDraftChange('');
    onThreadChange(false);
  };

  useEffect(() => {
    const handleSend = (event: Event) => {
      const detail = (event as CustomEvent<string | ChatSendPayload>).detail;
      const payload = typeof detail === 'string' ? { text: detail } : (detail || {});
      const body = typeof payload.text === 'string' ? payload.text.trim() : '';
      const files = Array.isArray(payload.attachments) ? payload.attachments : [];
      if ((!body && !files.length) || !activeConversationId || !threadOpen) return;
      const attachments = files.map((file) => {
        const url = URL.createObjectURL(file);
        attachmentUrlsRef.current.push(url);
        return { name: file.name, type: file.type, url };
      });
      const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date());
      const message: ProviderChatMessage = {
        id: 'preview-' + Date.now().toString(36), sender: 'client', body, time, delivery: 'sent',
        createdAt: Date.now(),
        ...(attachments.length ? { attachments } : {}),
      };
      setConversations((current) => current.map((conversation) => conversation.id === activeConversationId
        ? { ...conversation, preview: body || (attachments.length === 1 ? 'Photo' : `${attachments.length} photos`), previewTime: 'Now', messages: [...conversation.messages, message] }
        : conversation));
      setRequestStatus('I can only show a local conversation preview here…');
      if (responseTimerRef.current) clearTimeout(responseTimerRef.current);
      responseTimerRef.current = setTimeout(() => {
        setRequestStatus("I haven’t sent this message to your service provider…");
        responseTimerRef.current = setTimeout(() => {
          const unavailableMessage: ProviderChatMessage = {
            id: 'assistant-unavailable-' + Date.now().toString(36),
            sender: 'provider',
            body: "I can’t reply to this message yet. I’ve only added it to this local conversation preview; it hasn’t been sent to your service provider.",
            time: new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date()),
            delivery: 'delivered',
          };
          setConversations((current) => current.map((conversation) => conversation.id === activeConversationId
            ? { ...conversation, preview: unavailableMessage.body, previewTime: 'Now', messages: [...conversation.messages, unavailableMessage] }
            : conversation));
          setRequestStatus('');
          responseTimerRef.current = null;
        }, 850);
      }, 650);
    };
    window.addEventListener('simatu:chat-send', handleSend);
    return () => {
      window.removeEventListener('simatu:chat-send', handleSend);
      if (responseTimerRef.current) clearTimeout(responseTimerRef.current);
    };
  }, [activeConversationId, threadOpen]);

  useEffect(() => {
    const handleEditStart = (event: Event) => {
      const { messageId } = (event as CustomEvent<{ messageId: string }>).detail || {};
      if (!messageId || !activeConversationId || !threadOpen) return;
      setEditingMessageId(messageId);
      setMessageActionsId(null);
    };
    const handleEdit = (event: Event) => {
      const { messageId, text } = (event as CustomEvent<{ messageId: string; text: string }>).detail || {};
      if (!messageId || typeof text !== 'string' || !activeConversationId || !threadOpen) return;
      setConversations((current) => current.map((conversation) => {
        if (conversation.id !== activeConversationId) return conversation;
        const messages = conversation.messages.map((message) => message.id === messageId && message.sender === 'client' && !message.deleted && message.createdAt && Date.now() - message.createdAt <= 5 * 60 * 1000 ? { ...message, body: text, edited: true } : message);
        const lastMessage = messages[messages.length - 1];
        return { ...conversation, messages, preview: lastMessage?.deleted ? 'You deleted this message' : (lastMessage?.body || (lastMessage?.attachments?.length ? (lastMessage.attachments.length === 1 ? 'Photo' : `${lastMessage.attachments.length} photos`) : conversation.preview)) };
      }));
      setEditingMessageId(null);
      setMessageActionsId(null);
    };
    const handleDelete = (event: Event) => {
      const { messageId } = (event as CustomEvent<{ messageId: string }>).detail || {};
      if (!messageId || !activeConversationId || !threadOpen) return;
      setConversations((current) => current.map((conversation) => {
        if (conversation.id !== activeConversationId) return conversation;
        const messages = conversation.messages.map((message) => message.id === messageId && message.sender === 'client' ? { ...message, body: '', attachments: [], deleted: true } : message);
        const lastMessage = messages[messages.length - 1];
        return { ...conversation, messages, preview: lastMessage?.deleted ? 'You deleted this message' : (lastMessage?.body || (lastMessage?.attachments?.length ? (lastMessage.attachments.length === 1 ? 'Photo' : `${lastMessage.attachments.length} photos`) : conversation.preview)) };
      }));
      setEditingMessageId(null);
      setMessageActionsId(null);
    };
    const handleEditCancel = () => setEditingMessageId(null);
    window.addEventListener('simatu:chat-edit-start', handleEditStart);
    window.addEventListener('simatu:chat-edit-save', handleEdit);
    window.addEventListener('simatu:chat-delete', handleDelete);
    window.addEventListener('simatu:chat-edit-cancel', handleEditCancel);
    return () => {
      window.removeEventListener('simatu:chat-edit-start', handleEditStart);
      window.removeEventListener('simatu:chat-edit-save', handleEdit);
      window.removeEventListener('simatu:chat-delete', handleDelete);
      window.removeEventListener('simatu:chat-edit-cancel', handleEditCancel);
    };
  }, [activeConversationId, threadOpen]);

  useEffect(() => () => {
    attachmentUrlsRef.current.forEach((url) => { if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url); });
    attachmentUrlsRef.current = [];
  }, []);

  return {
    conversations,
    activeConversation,
    threadOpen,
    messageActionsId,
    setMessageActionsId,
    editingMessageId,
    requestStatus,
    selectConversation,
    closeThread,
    deleteActiveConversation,
  };
}
