import './ProviderChatsPanel.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { DockPanelBody, DockPanelHeader as SharedDockPanelHeader } from '../../shared/DockPanelPrimitives';
import { FaArrowLeft, FaBell, FaComments, FaCheck, FaCheckDouble, FaPen, FaTrash } from 'react-icons/fa';

type ChatMessageAttachment = { name: string; type: string; url: string };
type ChatSendPayload = { text?: string; attachments?: File[] };
type DemoMessage = {
  id: string;
  sender: 'client' | 'provider';
  body: string;
  time: string;
  delivery: 'sent' | 'delivered' | 'read';
  attachments?: ChatMessageAttachment[];
  createdAt?: number;
  edited?: boolean;
  deleted?: boolean;
};

type DemoConversation = {
  id: string;
  provider: string;
  avatar?: string;
  preview: string;
  previewTime: string;
  unread: number;
  messages: DemoMessage[];
};

const INITIAL_CONVERSATIONS: DemoConversation[] = [
  {
    id: 'cleaning',
    provider: 'Lerato Cleaning Services',
    preview: 'Perfect, see you then.',
    previewTime: '10:42',
    unread: 2,
    messages: [
      { id: 'cleaning-1', sender: 'client', body: 'Hi, I wanted to confirm the arrival time for our appointment.', time: '10:30', delivery: 'read' },
      { id: 'cleaning-2', sender: 'provider', body: 'Hello! I can arrive at 09:00. Does that work for you?', time: '10:35', delivery: 'delivered' },
      { id: 'cleaning-3', sender: 'client', body: 'That works, thank you.', time: '10:39', delivery: 'read' },
      { id: 'cleaning-4', sender: 'provider', body: 'Perfect, see you then.', time: '10:42', delivery: 'delivered' },
    ],
  },
  {
    id: 'braiding',
    provider: 'The Hair Lounge',
    preview: 'Please bring your preferred style reference.',
    previewTime: 'Yesterday',
    unread: 0,
    messages: [
      { id: 'braiding-1', sender: 'provider', body: 'Your appointment is confirmed. Please bring your preferred style reference.', time: '16:15', delivery: 'delivered' },
      { id: 'braiding-2', sender: 'client', body: 'Thank you. I will have it ready.', time: '16:22', delivery: 'read' },
    ],
  },
  {
    id: 'plumbing',
    provider: 'Mokoena Plumbing',
    preview: 'I have the address details. Thank you.',
    previewTime: 'Mon',
    unread: 0,
    messages: [
      { id: 'plumbing-1', sender: 'client', body: 'I have shared the access instructions for the property.', time: '08:50', delivery: 'read' },
      { id: 'plumbing-2', sender: 'provider', body: 'I have the address details. Thank you.', time: '09:02', delivery: 'delivered' },
    ],
  },
  {
    id: 'makeup',
    provider: 'Nandi Beauty Studio',
    preview: 'Could you share the appointment address?',
    previewTime: '11:18',
    unread: 0,
    messages: [
      { id: 'makeup-1', sender: 'provider', body: 'Your preferred time is available.', time: '11:10', delivery: 'delivered' },
      { id: 'makeup-2', sender: 'client', body: 'Could you share the appointment address?', time: '11:18', delivery: 'sent' },
    ],
  },
  {
    id: 'photography',
    provider: 'Tumi Visuals',
    preview: 'I will send the reference photos shortly.',
    previewTime: '09:26',
    unread: 0,
    messages: [
      { id: 'photography-1', sender: 'provider', body: 'Please send through your reference photos when ready.', time: '09:20', delivery: 'read' },
      { id: 'photography-2', sender: 'client', body: 'I will send the reference photos shortly.', time: '09:26', delivery: 'delivered' },
    ],
  },
  {
    id: 'garden',
    provider: 'Green Space Care',
    preview: 'Thank you, the garden looks great.',
    previewTime: 'Yesterday',
    unread: 0,
    messages: [
      { id: 'garden-1', sender: 'provider', body: 'The garden maintenance is complete.', time: '15:40', delivery: 'read' },
      { id: 'garden-2', sender: 'client', body: 'Thank you, the garden looks great.', time: '15:48', delivery: 'read' },
    ],
  },
];

interface ConversationPanelProps {
  onDraftChange: (value: string) => void;
  onThreadChange: (open: boolean) => void;
}

const ConversationPanel: React.FC<ConversationPanelProps> = ({ onDraftChange, onThreadChange }) => {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [activeConversationId, setActiveConversationId] = useState('');
  const [threadOpen, setThreadOpen] = useState(false);
  const [messageActionsId, setMessageActionsId] = useState<string | null>(null);
  const [editingMessageId, setEditingMessageId] = useState<string | null>(null);
  const attachmentUrlsRef = useRef<string[]>([]);
  const [requestStatus, setRequestStatus] = useState('');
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
      const message: DemoMessage = {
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
          const unavailableMessage: DemoMessage = {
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

  return (
    <section className={`simatu-conversations-panel ${threadOpen ? "is-thread-open" : ""}`} aria-label="Provider Chats">
      <div className={`simatu-conversations-view is-list ${threadOpen ? "" : "is-current"}`} aria-hidden={threadOpen}>
        <SharedDockPanelHeader leading={<button type="button" className="simatu-conversations-notifications" aria-label="Notifications" onClick={() => window.dispatchEvent(new CustomEvent('simatu:open-notifications'))}><FaBell aria-hidden="true" /></button>} icon={<FaComments />} title="Provider Chats" />
        <DockPanelBody className="simatu-conversation-list-body">
          <nav className="simatu-conversation-list" aria-label="Provider Chats">
          {conversations.map((conversation) => {
            const lastMessage = conversation.messages[conversation.messages.length - 1];
            return <button key={conversation.id} type="button" className="simatu-conversation-item" onClick={() => selectConversation(conversation.id)} tabIndex={threadOpen ? -1 : 0}>
              <span className="simatu-conversation-avatar" aria-hidden="true">{conversation.provider.slice(0, 1)}</span>
              <span className="simatu-conversation-item-copy">
                <span className="simatu-conversation-item-top"><strong>{conversation.provider}</strong><time>{conversation.previewTime}</time></span>
                <span className="simatu-conversation-item-bottom">
                  <span className={conversation.unread > 0 && lastMessage.sender !== "client" ? "is-unread" : "is-read"}>{conversation.preview}</span>
                  <span className="simatu-conversation-status">
                    {lastMessage.sender === "client" && <span className={`is-${lastMessage.delivery}`} aria-label={lastMessage.delivery === "read" ? "Read" : lastMessage.delivery === "delivered" ? "Delivered" : "Sent"}>{lastMessage.delivery === "sent" ? <FaCheck /> : <FaCheckDouble />}</span>}
                    {conversation.unread > 0 && <span className="simatu-conversation-unread" aria-label={conversation.unread + " unread messages"}>{conversation.unread}</span>}
                  </span>
                </span>
              </span>
            </button>;
          })}
          </nav>
        </DockPanelBody>
      </div>
      <div className={`simatu-conversations-view is-thread ${threadOpen ? "is-current" : ""}`} aria-hidden={!threadOpen}>
        {activeConversation && <section className="simatu-conversation-thread" aria-label={activeConversation.provider + " conversation"}>
          <SharedDockPanelHeader
            title={activeConversation.provider}
            leading={<button type="button" className="simatu-dock-panel-header-back" aria-label="Back to conversations" onClick={() => { setThreadOpen(false); onThreadChange(false); }} tabIndex={threadOpen ? 0 : -1}><FaArrowLeft aria-hidden="true" /></button>}
          />
          <DockPanelBody className="simatu-conversation-messages" role="log" ariaLabel="Messages">
            {activeConversation.messages.map((message) => {
              const editable = message.sender === 'client' && !message.deleted && Boolean(message.createdAt) && Date.now() - (message.createdAt || 0) <= 5 * 60 * 1000;
              const canManage = message.sender === 'client' && !message.deleted;
              if (editingMessageId === message.id) return null;
              return <div key={message.id} className={`simatu-conversation-message is-${message.sender}`} role={canManage ? 'group' : undefined} aria-label={canManage ? 'Your message' : undefined} tabIndex={canManage ? 0 : undefined} onClick={canManage ? () => setMessageActionsId((current) => current === message.id ? null : message.id) : undefined} onKeyDown={canManage ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); setMessageActionsId((current) => current === message.id ? null : message.id); } } : undefined}>
                {messageActionsId === message.id && canManage && <div className="simatu-message-actions" role="toolbar" aria-label="Message actions" onClick={(event) => event.stopPropagation()}>
                  {editable && <button type="button" title="Edit" aria-label="Edit message" onClick={() => { if (message.createdAt && Date.now() - message.createdAt <= 5 * 60 * 1000) window.dispatchEvent(new CustomEvent('simatu:chat-edit-start', { detail: { messageId: message.id, text: message.body } })); setMessageActionsId(null); }}><FaPen aria-hidden="true" /></button>}
                  <button type="button" title="Delete" aria-label="Delete message" onClick={() => window.dispatchEvent(new CustomEvent('simatu:chat-delete', { detail: { messageId: message.id } }))}><FaTrash aria-hidden="true" /></button>
                </div>}
                {!message.deleted && message.attachments?.length ? <div className="simatu-conversation-message-media">{message.attachments.map((attachment) => <img key={attachment.url} src={attachment.url} alt={attachment.name || "Image attachment"} loading="lazy" />)}</div> : null}
                {message.deleted ? <span className="simatu-message-deleted">You deleted this message</span> : <>{message.body && <span className={message.attachments?.length ? 'simatu-conversation-message-caption' : undefined}>{message.body}</span>}{message.edited && <span className="simatu-message-edited">edited</span>}</>}
                <span className="simatu-conversation-message-meta"><time>{message.time}</time>{message.sender === "client" && <span className={`is-${message.delivery}`} aria-label={message.delivery === "read" ? "Read" : message.delivery === "delivered" ? "Delivered" : "Sent"}>{message.delivery === "sent" ? <FaCheck /> : <FaCheckDouble />}</span>}</span>
              </div>;
            })}
            {requestStatus && <div className="simatu-conversation-request-status" role="status" aria-live="polite"><span className="status-spinner" aria-hidden="true" /><span>{requestStatus}</span><span className="status-dots" aria-hidden="true"><i /><i /><i /></span></div>}
          </DockPanelBody>
        </section>}
      </div>
    </section>
  );
};

export default ConversationPanel;
