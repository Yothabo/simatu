import React, { useEffect, useMemo, useRef, useState } from 'react';
import DockPanelHeader from './DockPanelHeader';
import { DockPanelBody, DockPanelHeader as SharedDockPanelHeader } from './DockPanelPrimitives';
import { FaArrowLeft, FaComments, FaCheck, FaCheckDouble, FaPen, FaTrash } from 'react-icons/fa';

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
    attachmentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    attachmentUrlsRef.current = [];
  }, []);

  return (
    <section className={`simatu-conversations-panel ${threadOpen ? "is-thread-open" : ""}`} aria-label="Provider Chats">
      <style>{`
        .simatu-conversations-panel{position:relative;display:block;flex:1 1 0%;width:100%;height:auto;max-height:none;min-height:0;min-width:0;overflow:hidden;padding:4px 2px 8px;box-sizing:border-box;color:var(--hp-color-text);font-family:var(--hp-font-family)}
        .simatu-conversations-view{position:absolute;top:4px;bottom:8px;left:0;width:100%;box-sizing:border-box;display:flex;flex-direction:column;gap:8px;min-width:0;min-height:0;overflow:hidden;overscroll-behavior:contain;transition:transform .28s cubic-bezier(.22,.61,.36,1);will-change:transform}
        .simatu-conversations-view.is-list{transform:translateX(0)}
        .simatu-conversations-view.is-thread{transform:translateX(calc(100% + 4px))}
        .simatu-conversations-panel.is-thread-open .simatu-conversations-view.is-list{transform:translateX(calc(-100% - 4px))}
        .simatu-conversations-panel.is-thread-open .simatu-conversations-view.is-thread{transform:translateX(0)}
        .simatu-conversation-list{flex:1;align-content:start}.simatu-conversation-list-body{flex:1 1 auto;min-height:0;overflow-y:auto}
        @media(prefers-reduced-motion:reduce){.simatu-conversations-view{transition:none}}
        .simatu-conversations-heading{display:flex;align-items:center;gap:4px;min-height:42px;padding:2px 4px 9px;border-bottom:1px solid var(--hp-color-border)}
        .simatu-conversations-heading h2{margin:0;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}
        .simatu-conversations-heading-icon{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;color:var(--hp-color-text);font-size:15px}
        .simatu-conversation-list{display:grid;gap:2px;min-width:0}
        .simatu-conversation-item{display:grid;grid-template-columns:44px minmax(0,1fr);align-items:center;gap:10px;width:100%;min-width:0;padding:10px 7px;border:0;border-radius:12px;background:transparent;color:var(--hp-color-text);text-align:left;cursor:pointer}
        .simatu-conversation-item:hover{background:var(--hp-color-background)}
        .simatu-conversation-avatar{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:var(--hp-color-background);color:var(--hp-color-text);font:var(--hp-font-weight-semibold) 13px/1 var(--hp-font-family);overflow:hidden}
        .simatu-conversation-item-copy{display:grid;gap:5px;min-width:0;width:100%}
        .simatu-conversation-item-top,.simatu-conversation-item-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0;width:100%}
        .simatu-conversation-item-top strong,.simatu-conversation-item-bottom>span:first-child{min-width:0;text-align:left}
        .simatu-conversation-status{display:flex;align-items:center;justify-content:flex-end;gap:6px;flex:0 0 auto;margin-left:auto}
        .simatu-conversation-status>span{display:grid;place-items:center;flex:0 0 auto}
        .simatu-conversation-status svg{display:block;font-size:9px}
        .simatu-conversation-item-copy strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}
        .simatu-conversation-item-copy span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-conversation-item-copy .simatu-conversation-item-top strong{color:var(--hp-color-text);font-weight:var(--hp-font-weight-semibold)}
        .simatu-conversation-item-copy .simatu-conversation-item-bottom>span:first-child{color:var(--hp-color-text-muted)}
        .simatu-conversation-item-copy .simatu-conversation-item-bottom>span:first-child.is-unread{color:#8aa89b}
        .simatu-conversation-item time{flex:0 0 auto;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 8px/1.2 var(--hp-font-family)}
        .simatu-conversation-unread{display:grid;place-items:center;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:#8aa89b;color:#fff;font:var(--hp-font-weight-semibold) 8px/1 var(--hp-font-family)}
        .simatu-conversation-status .is-sent,.simatu-conversation-status .is-delivered,.simatu-conversation-message-meta .is-sent,.simatu-conversation-message-meta .is-delivered{color:var(--hp-color-text-muted)}
        .simatu-conversation-status .is-read,.simatu-conversation-message-meta .is-read{color:#53bdeb}
        .simatu-conversation-thread{display:flex;flex-direction:column;gap:8px;flex:1;min-width:0;min-height:0}
        .simatu-conversation-thread-heading{display:flex;align-items:center;gap:4px;min-width:0;padding:2px 4px 9px;border-bottom:1px solid var(--hp-color-border)}
        
         .simatu-conversation-options{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;margin-left:auto;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}
         .simatu-conversation-options:hover{background:var(--hp-color-background)}
        .simatu-conversation-thread-heading strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}
        .simatu-conversation-messages{display:flex;flex-direction:column;align-items:stretch;gap:8px;min-height:0;overflow-y:auto;padding:7px 3px 76px}
        .simatu-conversation-request-status{display:flex;align-items:center;justify-content:center;gap:8px;align-self:stretch;max-width:none;padding:9px 8px;border:0;border-radius:0;background:transparent;color:var(--hp-color-text-muted);text-align:center;font:var(--hp-font-weight-medium) 9px/1.4 var(--hp-font-family)}.simatu-conversation-request-status .status-spinner{width:10px;height:10px;flex:0 0 10px;border:1.5px solid var(--hp-color-border-strong);border-top-color:var(--hp-color-text);border-radius:50%;animation:simatu-chat-spin .7s linear infinite}.simatu-conversation-request-status .status-dots{display:flex;gap:3px;margin-left:0}.simatu-conversation-request-status .status-dots i{width:3px;height:3px;border-radius:50%;background:currentColor;animation:simatu-chat-dot 1s ease-in-out infinite}.simatu-conversation-request-status .status-dots i:nth-child(2){animation-delay:.15s}.simatu-conversation-request-status .status-dots i:nth-child(3){animation-delay:.3s}@keyframes simatu-chat-spin{to{transform:rotate(360deg)}}@keyframes simatu-chat-dot{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-2px)}}@media(prefers-reduced-motion:reduce){.simatu-conversation-request-status .status-spinner,.simatu-conversation-request-status .status-dots i{animation:none}}
        .simatu-conversation-message{display:grid;gap:4px;max-width:82%;padding:9px 11px;border-radius:13px;background:var(--hp-color-background);color:var(--hp-color-text);font:var(--hp-font-weight-regular) 10px/1.45 var(--hp-font-family);overflow-wrap:anywhere}
        .simatu-conversation-message.is-client{align-self:flex-end;border-bottom-right-radius:4px;background:var(--hp-color-text);color:var(--hp-color-background)}
        .simatu-conversation-message.is-provider{align-self:flex-start;border-bottom-left-radius:4px}
         .simatu-conversation-message.is-client{position:relative;cursor:pointer}
         .simatu-conversation-message.is-client:focus-visible{outline:2px solid var(--hp-color-text-muted);outline-offset:3px}
         .simatu-message-actions{position:absolute;z-index:5;left:50%;bottom:-19px;transform:translateX(-50%);display:flex;align-items:center;gap:4px;padding:5px;border:1px solid var(--hp-color-border);border-radius:999px;background:var(--hp-color-surface);box-shadow:0 5px 16px rgba(0,0,0,.28)}
         .simatu-message-actions button{display:grid;place-items:center;width:30px;height:30px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);font-size:12px;cursor:pointer}
         .simatu-message-actions button:hover{background:var(--hp-color-background)}
         .simatu-message-actions button:focus-visible{outline:2px solid var(--hp-color-text-muted);outline-offset:2px}
         .simatu-message-edited{font-size:8px;color:var(--hp-color-text-muted)}
         .simatu-message-deleted{font-style:italic;color:var(--hp-color-text-muted)}
         .simatu-conversation-message-media{display:grid;grid-template-columns:repeat(auto-fit,minmax(104px,1fr));gap:4px;width:min(260px,100%);overflow:hidden;border-radius:9px}
         .simatu-conversation-message-media img{display:block;width:100%;height:auto;min-height:104px;max-height:220px;aspect-ratio:1/1;object-fit:cover;background:var(--hp-color-background);border-radius:6px}
         .simatu-conversation-message-media img:only-child{width:100%;max-height:260px;aspect-ratio:4/3;object-fit:cover}
         .simatu-conversation-message-caption{white-space:pre-wrap;overflow-wrap:anywhere}
        .simatu-conversation-message-meta{display:flex;align-items:center;justify-content:flex-end;gap:5px;font:var(--hp-font-weight-regular) 8px/1.2 var(--hp-font-family)}
        .simatu-conversation-message-meta time{color:var(--hp-color-text-muted)}
        .simatu-conversation-message-meta svg{font-size:9px}
      `}</style>

      <div className={`simatu-conversations-view is-list ${threadOpen ? "" : "is-current"}`} aria-hidden={threadOpen}>
        <DockPanelHeader icon={<FaComments />} title="Provider Chats" />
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
                {!message.deleted && message.attachments?.length ? <div className="simatu-conversation-message-media">{message.attachments.map((attachment) => <img key={attachment.url} src={attachment.url} alt="Image attachment" loading="lazy" />)}</div> : null}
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
        /* Conversation typography aligned with Moodboard's 10px / 13px / 16px scale. */
        .simatu-conversations-heading h2,.simatu-conversation-item-top strong,.simatu-conversation-thread-heading strong{font-size:var(--hp-font-size-base)}
        .simatu-conversation-item-bottom>span:first-child,.simatu-conversation-message,.simatu-conversation-request-status{font-size:var(--hp-font-size-sm)}
        .simatu-conversation-item time,.simatu-conversation-message-meta,.simatu-message-edited{font-size:var(--hp-font-size-xs)}
        .simatu-conversation-avatar{font-size:var(--hp-font-size-sm)}

