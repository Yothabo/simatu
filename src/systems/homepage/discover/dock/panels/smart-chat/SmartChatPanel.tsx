import './SmartChatPanel.css';
import React from 'react';
import { BsStars } from 'react-icons/bs';
import { FaArrowLeft } from 'react-icons/fa';
import { DockPanelBody, DockPanelHeader } from '../../shared/DockPanelPrimitives';
import type { AssistantConversation, AssistantMessage } from './smart-chat.types';

interface SmartChatPanelProps {
  assistantThreadOpen: boolean;
  assistantReturningToList: boolean;
  assistantConversations: AssistantConversation[];
  activeAssistantConversation: AssistantConversation | null;
  assistantMessages: AssistantMessage[];
  onBackToList: () => void;
  onOpenConversation: (conversationId: string) => void;
  onAnimationEnd: React.AnimationEventHandler<HTMLElement>;
}

const SmartChatPanel: React.FC<SmartChatPanelProps> = ({
  assistantThreadOpen, assistantReturningToList, assistantConversations,
  activeAssistantConversation, assistantMessages, onBackToList, onOpenConversation, onAnimationEnd,
}) => (
  <section
    className={`simatu-assistant-panel ${assistantThreadOpen ? 'is-thread-view' : 'is-list-view'} ${assistantThreadOpen ? 'is-thread-open' : assistantReturningToList ? 'is-returning' : ''}`}
    aria-label="Smart Chat"
    onAnimationEnd={onAnimationEnd}
  >
    {assistantThreadOpen ? <>
      <DockPanelHeader
        title={activeAssistantConversation?.title || 'Smart Chat'}
        leading={<button type="button" className="simatu-dock-panel-header-back" aria-label="Back to Smart Chat conversations" title="Back to conversations" onClick={onBackToList}><FaArrowLeft aria-hidden="true" /></button>}
      />
      <DockPanelBody className="simatu-assistant-body">
        <div className="simatu-assistant-messages" role="log" aria-label="Your conversation with me">
          {assistantMessages.length === 0 && <p className="simatu-assistant-intro">Tell me what service you need. You can describe the style, timing, location and budget, and attach reference photos.</p>}
          {assistantMessages.map((message) => <article className="simatu-assistant-message" key={message.id}>
            {message.text && <p>{message.text}</p>}
            {message.attachments.length > 0 && <div className="simatu-assistant-message-media">{message.attachments.map((attachment) => <figure key={attachment.url}><img src={attachment.url} alt={attachment.name} /><figcaption>{attachment.name}</figcaption></figure>)}</div>}
            <time>{new Date(message.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time>
          </article>)}
          <p className="simatu-assistant-unavailable" role="status">I can keep your messages visible in this session, but I can't analyse your request or look for service providers just yet.</p>
        </div>
      </DockPanelBody>
    </> : <>
      <DockPanelHeader icon={<span className="simatu-thinking-stars" aria-hidden="true"><BsStars /></span>} title="Smart Chat" />
      <DockPanelBody className="simatu-assistant-body">
        {assistantConversations.length ? <div className="simatu-assistant-history" aria-label="Your conversations with me">
          {assistantConversations.map((conversation) => <button type="button" className="simatu-assistant-history-item" key={conversation.id} onClick={() => onOpenConversation(conversation.id)}>
            <span className="simatu-assistant-history-icon" aria-hidden="true"><span className="simatu-thinking-stars" aria-hidden="true"><BsStars /></span></span>
            <span className="simatu-assistant-history-copy"><strong>{conversation.title}</strong><span>{conversation.preview}</span></span>
            <time>{new Date(conversation.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</time>
          </button>)}
        </div> : <p className="simatu-assistant-intro">Your conversations with me will appear here. Start by telling me which service you need.</p>}
      </DockPanelBody>
    </>}
  </section>
);

export default SmartChatPanel;
