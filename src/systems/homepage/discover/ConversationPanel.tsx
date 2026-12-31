import React, { useEffect, useMemo, useState } from 'react';
import { FaArrowLeft, FaBell, FaCheck, FaCheckDouble } from 'react-icons/fa';

type DemoMessage = {
  id: string;
  sender: 'client' | 'provider';
  body: string;
  time: string;
  delivery: 'sent' | 'delivered' | 'read';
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
];

interface ConversationPanelProps {
  onClose?: () => void;
  onDraftChange: (value: string) => void;
  onThreadChange: (open: boolean) => void;
}

const ConversationPanel: React.FC<ConversationPanelProps> = ({ onClose, onDraftChange, onThreadChange }) => {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [activeConversationId, setActiveConversationId] = useState('');
  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeConversationId) || null,
    [activeConversationId, conversations],
  );

  const selectConversation = (id: string) => {
    setActiveConversationId(id);
    onThreadChange(true);
    setConversations((current) => current.map((conversation) => (
      conversation.id === id ? { ...conversation, unread: 0 } : conversation
    )));
    onDraftChange('');
  };

  useEffect(() => {
    const handleSend = (event: Event) => {
      const body = (event as CustomEvent<string>).detail?.trim();
      if (!body || !activeConversationId) return;
      const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date());
      setConversations((current) => current.map((conversation) => conversation.id === activeConversationId
        ? {
          ...conversation,
          preview: body,
          previewTime: 'Now',
          messages: [...conversation.messages, { id: 'preview-' + Date.now().toString(36), sender: 'client', body, time, delivery: 'sent' }],
        }
        : conversation));
    };
    window.addEventListener('simatu:chat-send', handleSend);
    return () => window.removeEventListener('simatu:chat-send', handleSend);
  }, [activeConversationId]);

  return (
    <section className="simatu-conversations-panel" aria-label="Chats">
      <style>{`
        .simatu-conversations-panel{display:grid;min-width:0;padding:4px 2px 8px;color:var(--hp-color-text);font-family:var(--hp-font-family)}
        .simatu-conversations-heading{display:flex;align-items:center;gap:12px;min-height:38px;padding:0 3px 8px}
        .simatu-conversations-heading h2{margin:0;font:var(--hp-font-weight-semibold) var(--hp-font-size-sm)/1.3 var(--hp-font-family)}
        .simatu-conversations-close{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}
        .simatu-conversation-list{display:grid;gap:2px;min-width:0}
        .simatu-conversation-item{display:grid;grid-template-columns:44px minmax(0,1fr) auto;align-items:center;gap:10px;width:100%;min-width:0;padding:10px 7px;border:0;border-radius:12px;background:transparent;color:var(--hp-color-text);text-align:left;cursor:pointer}
        .simatu-conversation-item:hover{background:var(--hp-color-background)}
        .simatu-conversation-avatar{display:grid;place-items:center;width:42px;height:42px;border-radius:50%;background:var(--hp-color-background);color:var(--hp-color-text);font:var(--hp-font-weight-semibold) 13px/1 var(--hp-font-family);overflow:hidden}
        .simatu-conversation-item-copy{display:grid;gap:5px;min-width:0}
        .simatu-conversation-item-top,.simatu-conversation-item-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
        .simatu-conversation-item-copy strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}
        .simatu-conversation-item-copy span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-conversation-item time{flex:0 0 auto;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 8px/1.2 var(--hp-font-family)}
        .simatu-conversation-unread{display:grid;place-items:center;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:var(--hp-color-text);color:var(--hp-color-background);font:var(--hp-font-weight-semibold) 8px/1 var(--hp-font-family)}
        .simatu-conversation-thread{display:grid;grid-template-rows:auto minmax(0,1fr);gap:8px;min-width:0;min-height:360px;max-height:min(62vh,520px)}
        .simatu-conversation-thread-heading{display:flex;align-items:center;gap:9px;min-width:0;padding:2px 4px 9px;border-bottom:1px solid var(--hp-color-border)}
        .simatu-conversation-back{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}
        .simatu-conversation-thread-heading strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}
        .simatu-conversation-messages{display:flex;flex-direction:column;align-items:stretch;gap:8px;min-height:0;overflow-y:auto;padding:7px 3px}
        .simatu-conversation-message{display:grid;gap:4px;max-width:82%;padding:9px 11px;border-radius:13px;background:var(--hp-color-background);color:var(--hp-color-text);font:var(--hp-font-weight-regular) 10px/1.45 var(--hp-font-family);overflow-wrap:anywhere}
        .simatu-conversation-message.is-client{align-self:flex-end;border-bottom-right-radius:4px;background:var(--hp-color-text);color:var(--hp-color-background)}
        .simatu-conversation-message.is-provider{align-self:flex-start;border-bottom-left-radius:4px}
        .simatu-conversation-message-meta{display:flex;align-items:center;justify-content:flex-end;gap:5px;font:var(--hp-font-weight-regular) 8px/1.2 var(--hp-font-family);opacity:.72}
        .simatu-conversation-message-meta svg{font-size:9px}
        @media(max-width:520px){.simatu-conversation-thread{min-height:360px;max-height:min(62vh,520px)}}
      `}</style>

      <header className="simatu-conversations-heading">
        <button type="button" className="simatu-conversations-close" aria-label="Notifications" onClick={() => window.dispatchEvent(new CustomEvent('simatu:open-notifications'))}><FaBell aria-hidden="true" /></button>
        <h2>Chats</h2>
        {onClose && <button type="button" className="simatu-conversations-close" aria-label="Close chats" onClick={onClose}>×</button>}
      </header>

      {!activeConversation ? (
        <nav className="simatu-conversation-list" aria-label="Chats">
          {conversations.map((conversation) => {
            const lastMessage = conversation.messages[conversation.messages.length - 1];
            return <button key={conversation.id} type="button" className="simatu-conversation-item" onClick={() => selectConversation(conversation.id)}>
              <span className="simatu-conversation-avatar" aria-hidden="true">{conversation.provider.slice(0, 1)}</span>
              <span className="simatu-conversation-item-copy">
                <span className="simatu-conversation-item-top"><strong>{conversation.provider}</strong><time>{conversation.previewTime}</time></span>
                <span className="simatu-conversation-item-bottom">
                  <span>{conversation.preview}</span>
                  {lastMessage.sender === 'client' && <span aria-label={lastMessage.delivery === 'read' ? 'Read' : 'Sent'}>{lastMessage.delivery === 'read' ? <FaCheckDouble /> : <FaCheck />}</span>}
                </span>
              </span>
              {conversation.unread > 0 && <span className="simatu-conversation-unread" aria-label={conversation.unread + ' unread messages'}>{conversation.unread}</span>}
            </button>;
          })}
        </nav>
      ) : (
        <section className="simatu-conversation-thread" aria-label={activeConversation.provider + ' conversation'}>
          <header className="simatu-conversation-thread-heading">
            <button type="button" className="simatu-conversation-back" aria-label="Back to chats" onClick={() => { setActiveConversationId(''); onThreadChange(false); }}><FaArrowLeft aria-hidden="true" /></button>
            <span className="simatu-conversation-avatar" aria-hidden="true">{activeConversation.provider.slice(0, 1)}</span>
            <strong>{activeConversation.provider}</strong>
          </header>
          <div className="simatu-conversation-messages" role="log" aria-label="Messages">
            {activeConversation.messages.map((message) => <div key={message.id} className={`simatu-conversation-message is-${message.sender}`}>
              <span>{message.body}</span>
              <span className="simatu-conversation-message-meta"><time>{message.time}</time>{message.sender === 'client' && (message.delivery === 'read' ? <FaCheckDouble aria-label="Read" /> : <FaCheck aria-label="Sent" />)}</span>
            </div>)}
          </div>
        </section>
      )}
    </section>
  );
};

export default ConversationPanel;
