import React, { useMemo, useRef, useState } from 'react';
import { FaArrowLeft, FaCheckCircle, FaPaperclip, FaPaperPlane } from 'react-icons/fa';

type DemoMessage = {
  id: string;
  sender: 'client' | 'provider';
  body: string;
  time: string;
  attachmentName?: string;
  delivery: 'received' | 'sent' | 'delivered';
};

type DemoConversation = {
  id: string;
  bookingId: string;
  provider: string;
  service: string;
  appointment: string;
  appointmentTime: string;
  bookingStatus: string;
  preview: string;
  previewTime: string;
  unread: number;
  messages: DemoMessage[];
};

const INITIAL_CONVERSATIONS: DemoConversation[] = [
  {
    id: 'cleaning',
    bookingId: 'SM-BOOK-1042',
    provider: 'Lerato Cleaning Services',
    service: 'Home cleaning',
    appointment: '14 January 2027',
    appointmentTime: '09:00',
    bookingStatus: 'Booking confirmed',
    preview: 'Perfect, see you then.',
    previewTime: '10:42',
    unread: 2,
    messages: [
      { id: 'cleaning-1', sender: 'client', body: 'Hi, I wanted to confirm the arrival time for our appointment.', time: '10:30', delivery: 'delivered' },
      { id: 'cleaning-2', sender: 'provider', body: 'Hello! I can arrive at 09:00. Does that work for you?', time: '10:35', delivery: 'received' },
      { id: 'cleaning-3', sender: 'client', body: 'That works, thank you.', time: '10:39', delivery: 'delivered' },
      { id: 'cleaning-4', sender: 'provider', body: 'Perfect, see you then.', time: '10:42', delivery: 'received' },
    ],
  },
  {
    id: 'braiding',
    bookingId: 'SM-BOOK-1038',
    provider: 'The Hair Lounge',
    service: 'Braiding appointment',
    appointment: '18 January 2027',
    appointmentTime: '11:30',
    bookingStatus: 'Booking confirmed',
    preview: 'Please bring your preferred style reference.',
    previewTime: 'Yesterday',
    unread: 0,
    messages: [
      { id: 'braiding-1', sender: 'provider', body: 'Your appointment is confirmed. Please bring your preferred style reference.', time: '16:15', delivery: 'received' },
      { id: 'braiding-2', sender: 'client', body: 'Thank you. I will have it ready.', time: '16:22', delivery: 'delivered' },
    ],
  },
  {
    id: 'plumbing',
    bookingId: 'SM-BOOK-1029',
    provider: 'Mokoena Plumbing',
    service: 'Plumbing inspection',
    appointment: '20 January 2027',
    appointmentTime: '14:00',
    bookingStatus: 'Booking confirmed',
    preview: 'I have the address details. Thank you.',
    previewTime: 'Mon',
    unread: 0,
    messages: [
      { id: 'plumbing-1', sender: 'client', body: 'I have shared the access instructions for the property.', time: '08:50', delivery: 'delivered' },
      { id: 'plumbing-2', sender: 'provider', body: 'I have the address details. Thank you.', time: '09:02', delivery: 'received' },
    ],
  },
];

interface ConversationPanelProps {
  onClose?: () => void;
}

const ConversationPanel: React.FC<ConversationPanelProps> = ({ onClose }) => {
  const [conversations, setConversations] = useState(INITIAL_CONVERSATIONS);
  const [activeConversationId, setActiveConversationId] = useState('');
  const [hasSelectedConversation, setHasSelectedConversation] = useState(false);
  const [draft, setDraft] = useState('');
  const [attachment, setAttachment] = useState<File | null>(null);
  const attachmentInputRef = useRef<HTMLInputElement>(null);

  const activeConversation = useMemo(
    () => conversations.find((conversation) => conversation.id === activeConversationId) || null,
    [activeConversationId, conversations],
  );

  const selectConversation = (id: string) => {
    setActiveConversationId(id);
    setHasSelectedConversation(true);
    setConversations((current) => current.map((conversation) => (
      conversation.id === id ? { ...conversation, unread: 0 } : conversation
    )));
    setDraft('');
    setAttachment(null);
  };

  const sendPreviewMessage = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const body = draft.trim();
    if ((!body && !attachment) || !activeConversation) return;
    const time = new Intl.DateTimeFormat(undefined, { hour: '2-digit', minute: '2-digit' }).format(new Date());
    const message: DemoMessage = {
      id: 'preview-' + Date.now().toString(36),
      sender: 'client',
      body,
      time,
      attachmentName: attachment?.name,
      delivery: 'sent',
    };
    setConversations((current) => current.map((conversation) => (
      conversation.id === activeConversation.id
        ? { ...conversation, preview: body || 'Attachment', previewTime: 'Now', messages: [...conversation.messages, message] }
        : conversation
    )));
    setDraft('');
    setAttachment(null);
  };

  return (
    <section className="simatu-conversations-panel" aria-label="Conversations">
      <style>{`
        .simatu-conversations-panel{display:grid;gap:24px;min-width:0;padding:8px 5px 10px;color:var(--hp-color-text);font-family:var(--hp-font-family)}
        .simatu-conversations-heading{display:flex;align-items:center;justify-content:space-between;gap:12px}
        .simatu-conversations-heading-copy{display:grid;gap:4px;min-width:0}
        .simatu-conversations-heading h2{margin:0;font:var(--hp-font-weight-semibold) var(--hp-font-size-sm)/1.3 var(--hp-font-family)}
        .simatu-conversations-heading p{margin:0;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 10px/1.35 var(--hp-font-family)}
        .simatu-conversations-close,.simatu-conversation-back{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;padding:0;border:0;border-radius:50%;background:var(--hp-color-background);color:var(--hp-color-text);cursor:pointer}
        .simatu-conversations-layout{display:grid;grid-template-columns:minmax(150px,190px) minmax(0,1fr);gap:8px;min-width:0;min-height:360px;max-height:min(62vh,520px)}
        .simatu-conversation-list{display:grid;align-content:start;gap:8px;min-width:0;overflow-y:auto;padding-right:3px}
        .simatu-conversation-item{display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-items:center;gap:9px;width:100%;min-width:0;padding:9px 8px;border:1px solid transparent;border-radius:13px;background:var(--hp-color-background);color:var(--hp-color-text);text-align:left;cursor:pointer}
        .simatu-conversation-item[aria-pressed=true]{border-color:var(--hp-color-border-strong);background:var(--hp-color-surface)}
        .simatu-conversation-avatar{display:grid;place-items:center;width:36px;height:36px;border-radius:12px;background:var(--hp-color-surface);color:var(--hp-color-text);font:var(--hp-font-weight-semibold) 11px/1 var(--hp-font-family)}
        .simatu-conversation-item-copy{display:grid;gap:4px;min-width:0}
        .simatu-conversation-item-copy strong,.simatu-conversation-item-copy span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
        .simatu-conversation-item-copy strong{font:var(--hp-font-weight-semibold) 10px/1.3 var(--hp-font-family)}
        .simatu-conversation-item-copy span{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-conversation-item-meta{display:flex;align-items:center;gap:5px;justify-content:space-between}
        .simatu-conversation-item-meta time{flex:0 0 auto;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 8px/1.2 var(--hp-font-family)}
        .simatu-conversation-unread{display:grid;place-items:center;min-width:17px;height:17px;padding:0 4px;border-radius:999px;background:var(--hp-color-text);color:var(--hp-color-background);font:var(--hp-font-weight-semibold) 8px/1 var(--hp-font-family)}
        .simatu-conversation-empty{display:grid;place-content:center;gap:6px;min-width:0;min-height:220px;padding:20px;border:1px dashed var(--hp-color-border);border-radius:15px;background:var(--hp-color-surface);text-align:center}
        .simatu-conversation-empty strong{font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}
        .simatu-conversation-empty span{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.4 var(--hp-font-family)}
        .simatu-conversation-thread{display:grid;grid-template-rows:auto auto minmax(0,1fr) auto;gap:8px;min-width:0;min-height:0;padding:9px;border:1px solid var(--hp-color-border);border-radius:15px;background:var(--hp-color-surface)}
        .simatu-conversation-thread-heading{display:flex;align-items:center;gap:8px;min-width:0}
        .simatu-conversation-thread-heading-copy{display:grid;gap:3px;flex:1;min-width:0}
        .simatu-conversation-thread-heading-copy strong{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}
        .simatu-conversation-thread-heading-copy span{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-conversation-status{display:inline-flex;align-items:center;gap:5px;flex:0 0 auto;padding:5px 7px;border-radius:999px;background:var(--hp-color-background);color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 8px/1 var(--hp-font-family)}
        .simatu-conversation-status svg{font-size:9px}
        .simatu-conversation-booking{display:grid;gap:5px;padding:9px;border-radius:10px;background:var(--hp-color-background)}
        .simatu-conversation-booking-top,.simatu-conversation-booking-bottom{display:flex;align-items:center;justify-content:space-between;gap:8px}
        .simatu-conversation-booking span{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-conversation-booking strong{font:var(--hp-font-weight-medium) 9px/1.3 var(--hp-font-family)}
        .simatu-conversation-booking-id{font-variant-numeric:tabular-nums}
        .simatu-conversation-messages{display:flex;flex-direction:column;align-items:stretch;gap:8px;min-height:0;overflow-y:auto;padding:4px 2px}
        .simatu-conversation-message{display:grid;gap:4px;max-width:86%;padding:9px 11px;border-radius:13px;background:var(--hp-color-background);color:var(--hp-color-text);font:var(--hp-font-weight-regular) 10px/1.45 var(--hp-font-family);overflow-wrap:anywhere}
        .simatu-conversation-message.is-client{align-self:flex-end;border-bottom-right-radius:4px;background:var(--hp-color-text);color:var(--hp-color-background)}
        .simatu-conversation-message.is-provider{align-self:flex-start;border-bottom-left-radius:4px}
        .simatu-conversation-message-meta{display:flex;align-items:center;justify-content:flex-end;gap:5px;font:var(--hp-font-weight-regular) 8px/1.2 var(--hp-font-family);opacity:.72}
        .simatu-conversation-attachment{display:inline-flex;align-items:center;gap:6px;padding:6px 8px;border-radius:8px;background:var(--hp-color-surface);font-size:9px}
        .simatu-conversation-message.is-client .simatu-conversation-attachment{background:rgba(255,255,255,.12)}
        .simatu-conversation-compose{display:grid;gap:5px;min-width:0;padding:5px;border:1px solid var(--hp-color-border);border-radius:12px;background:var(--hp-color-background)}
        .simatu-conversation-compose-row{display:flex;align-items:center;gap:7px;min-width:0}
        .simatu-conversation-compose input[type=text]{flex:1;min-width:0;height:34px;padding:0 7px;border:0;outline:0;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-regular) 10px/1.3 var(--hp-font-family)}
        .simatu-conversation-compose input::placeholder{color:var(--hp-color-text-muted)}
        .simatu-conversation-attach,.simatu-conversation-send{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;padding:0;border:0;border-radius:9px;cursor:pointer}
        .simatu-conversation-attach{background:var(--hp-color-surface);color:var(--hp-color-text)}
        .simatu-conversation-send{background:var(--hp-color-text);color:var(--hp-color-background)}
        .simatu-conversation-send:disabled{opacity:.35;cursor:not-allowed}
        .simatu-conversation-attachment-pending{display:flex;align-items:center;justify-content:space-between;gap:8px;padding:5px 7px;border-radius:8px;background:var(--hp-color-surface);color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-conversation-attachment-pending button{border:0;background:transparent;color:var(--hp-color-text);cursor:pointer}
        .simatu-conversation-lifecycle{margin:0;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.4 var(--hp-font-family)}
        .simatu-conversation-back{display:none}
        @media(max-width:520px){
          .simatu-conversations-layout{display:block;min-height:0;max-height:min(66vh,560px)}
          .simatu-conversation-list{max-height:min(60vh,480px)}
          .simatu-conversations-layout.has-selection .simatu-conversation-list{display:none}
          .simatu-conversation-thread{display:none;min-height:min(60vh,480px);height:min(60vh,480px)}
          .simatu-conversations-layout.has-selection .simatu-conversation-thread{display:grid}
          .simatu-conversation-back{display:grid}
          .simatu-conversation-status{margin-left:auto}
        }
        @media(prefers-reduced-motion:reduce){.simatu-conversation-item,.simatu-conversation-send{transition:none}}
      `}</style>

      <header className="simatu-conversations-heading">
        <div className="simatu-conversations-heading-copy">
          <h2>Conversations</h2>
          <p>Private messages for your confirmed bookings</p>
        </div>
        {onClose && <button type="button" className="simatu-conversations-close" aria-label="Close conversations" onClick={onClose}>×</button>}
      </header>

      <div className={`simatu-conversations-layout ${hasSelectedConversation ? 'has-selection' : ''}`}>
        <nav className="simatu-conversation-list" aria-label="Booking conversations">
          {conversations.map((conversation) => (
            <button
              key={conversation.id}
              type="button"
              className="simatu-conversation-item"
              aria-pressed={activeConversationId === conversation.id}
              onClick={() => selectConversation(conversation.id)}
            >
              <span className="simatu-conversation-avatar" aria-hidden="true">{conversation.provider.slice(0, 1)}</span>
              <span className="simatu-conversation-item-copy">
                <strong>{conversation.provider}</strong>
                <span>{conversation.service}</span>
                <span className="simatu-conversation-item-meta"><span>{conversation.preview}</span><time>{conversation.previewTime}</time></span>
              </span>
              {conversation.unread > 0 && <span className="simatu-conversation-unread" aria-label={conversation.unread + ' unread messages'}>{conversation.unread}</span>}
            </button>
          ))}
        </nav>

        {!activeConversation && <section className="simatu-conversation-empty" aria-label="No conversation selected"><strong>Choose a booking to open its conversation</strong><span>Chat is available only for a confirmed provider booking.</span></section>}
        {activeConversation && <section className="simatu-conversation-thread" aria-label={activeConversation.service + ' conversation'}>
          <header className="simatu-conversation-thread-heading">
            <button type="button" className="simatu-conversation-back" aria-label="Back to conversations" onClick={() => setHasSelectedConversation(false)}><FaArrowLeft aria-hidden="true" /></button>
            <span className="simatu-conversation-avatar" aria-hidden="true">{activeConversation.provider.slice(0, 1)}</span>
            <span className="simatu-conversation-thread-heading-copy">
              <strong>{activeConversation.provider}</strong>
              <span>{activeConversation.service}</span>
            </span>
            <span className="simatu-conversation-status"><FaCheckCircle aria-hidden="true" />{activeConversation.bookingStatus}</span>
          </header>

          <div className="simatu-conversation-booking" aria-label="Linked booking details">
            <div className="simatu-conversation-booking-top">
              <strong>{activeConversation.service}</strong>
              <span className="simatu-conversation-booking-id">{activeConversation.bookingId}</span>
            </div>
            <div className="simatu-conversation-booking-bottom">
              <span>Appointment</span>
              <strong>{activeConversation.appointment} · {activeConversation.appointmentTime}</strong>
            </div>
          </div>

          <div className="simatu-conversation-messages" role="log" aria-label="Messages">
            {activeConversation.messages.map((message) => (
              <div key={message.id} className={`simatu-conversation-message is-${message.sender}`}>
                {message.body && <span>{message.body}</span>}
                {message.attachmentName && <span className="simatu-conversation-attachment"><FaPaperclip aria-hidden="true" />{message.attachmentName}</span>}
                <span className="simatu-conversation-message-meta"><time>{message.time}</time>{message.sender === 'client' && message.delivery === 'delivered' && <FaCheckCircle aria-label="Delivered" />}</span>
              </div>
            ))}
          </div>

          <form className="simatu-conversation-compose" onSubmit={sendPreviewMessage}>
            {attachment && <div className="simatu-conversation-attachment-pending"><span><FaPaperclip aria-hidden="true" /> {attachment.name}</span><button type="button" aria-label="Remove attachment" onClick={() => setAttachment(null)}>×</button></div>}
            <div className="simatu-conversation-compose-row">
              <input ref={attachmentInputRef} type="file" accept="image/*,.pdf" hidden onChange={(event) => setAttachment(event.target.files?.[0] || null)} aria-label="Choose chat attachment" />
              <button className="simatu-conversation-attach" type="button" aria-label="Attach a file" onClick={() => attachmentInputRef.current?.click()}><FaPaperclip aria-hidden="true" /></button>
              <input
                type="text"
                aria-label="Write a message"
                placeholder="Write a message…"
                value={draft}
                onChange={(event) => setDraft(event.target.value)}
                maxLength={2000}
              />
              <button className="simatu-conversation-send" type="submit" aria-label="Send preview message" disabled={!draft.trim() && !attachment}>
                <FaPaperPlane aria-hidden="true" />
              </button>
            </div>
          </form>
        </section>}
      </div>

      <p className="simatu-conversation-lifecycle">This conversation is linked to this booking only. Messages and attachments are temporary and are not added to your permanent booking record. The chat closes when the booking ends.</p>
      <p className="simatu-conversation-lifecycle">Interface preview only. Messages and attachments are not delivered or saved.</p>
    </section>
  );
};

export default ConversationPanel;
