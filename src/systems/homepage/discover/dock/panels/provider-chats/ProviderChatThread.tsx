import './ProviderChatThread.css';
import React, { useRef, useState } from 'react';
import { FaArrowLeft, FaCheck, FaCheckDouble, FaEllipsisV, FaPen, FaTrash } from 'react-icons/fa';
import { DockPanelBody, DockPanelHeader } from '../../shared/DockPanelPrimitives';
import ProviderChatMenu from './ProviderChatMenu';
import ProviderChatActionDialog from './ProviderChatActionDialog';
import type { ProviderChatConversation } from './provider-chat.types';

interface ProviderChatThreadProps {
  conversation: ProviderChatConversation | null;
  threadOpen: boolean;
  messageActionsId: string | null;
  onMessageActionsChange: (id: string | null | ((current: string | null) => string | null)) => void;
  editingMessageId: string | null;
  requestStatus: string;
  onBack: () => void;
  onDeleteChat: () => void;
}

export default function ProviderChatThread({ conversation, threadOpen, messageActionsId, onMessageActionsChange, editingMessageId, requestStatus, onBack, onDeleteChat }: ProviderChatThreadProps) {
  const menuAnchorRef = useRef<HTMLButtonElement>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [actionDialog, setActionDialog] = useState<'report' | 'delete' | null>(null);
  return (
    <div className={`simatu-conversations-view is-thread ${threadOpen ? 'is-current' : ''}`} aria-hidden={!threadOpen}>
      {conversation && <section className="simatu-conversation-thread" aria-label={conversation.provider + ' conversation'}>
        <DockPanelHeader
          title={conversation.provider}
          leading={<button type="button" className="simatu-dock-panel-header-back" aria-label="Back to conversations" onClick={() => { setMenuOpen(false); setActionDialog(null); onBack(); }} tabIndex={threadOpen ? 0 : -1}><FaArrowLeft aria-hidden="true" /></button>}
          trailing={<button ref={menuAnchorRef} type="button" className="simatu-dock-panel-header-action" aria-label="Chat options" aria-haspopup="dialog" aria-expanded={menuOpen} onClick={() => setMenuOpen((open) => !open)} tabIndex={threadOpen ? 0 : -1}><FaEllipsisV aria-hidden="true" /></button>}
        />
        <ProviderChatMenu
          open={menuOpen && threadOpen && !actionDialog}
          anchorRef={menuAnchorRef}
          providerId={conversation.id}
          onClose={() => setMenuOpen(false)}
          onReport={() => setActionDialog('report')}
          onDelete={() => setActionDialog('delete')}
        />
        <ProviderChatActionDialog
          mode={threadOpen ? actionDialog : null}
          providerName={conversation.provider}
          anchorRef={menuAnchorRef}
          onClose={() => setActionDialog(null)}
          onConfirmDelete={() => { setActionDialog(null); onDeleteChat(); }}
        />
        <DockPanelBody className="simatu-conversation-messages" role="log" ariaLabel="Messages">
          {conversation.messages.map((message) => {
            const editable = message.sender === 'client' && !message.deleted && Boolean(message.createdAt) && Date.now() - (message.createdAt || 0) <= 5 * 60 * 1000;
            const canManage = message.sender === 'client' && !message.deleted;
            if (editingMessageId === message.id) return null;
            return <div key={message.id} className={`simatu-conversation-message is-${message.sender}`} role={canManage ? 'group' : undefined} aria-label={canManage ? 'Your message' : undefined} tabIndex={canManage ? 0 : undefined} onClick={canManage ? () => onMessageActionsChange((current) => current === message.id ? null : message.id) : undefined} onKeyDown={canManage ? (event) => { if (event.key === 'Enter' || event.key === ' ') { event.preventDefault(); onMessageActionsChange((current) => current === message.id ? null : message.id); } } : undefined}>
              {messageActionsId === message.id && canManage && <div className="simatu-message-actions" role="toolbar" aria-label="Message actions" onClick={(event) => event.stopPropagation()}>
                {editable && <button type="button" title="Edit" aria-label="Edit message" onClick={() => { if (message.createdAt && Date.now() - message.createdAt <= 5 * 60 * 1000) window.dispatchEvent(new CustomEvent('simatu:chat-edit-start', { detail: { messageId: message.id, text: message.body } })); onMessageActionsChange(null); }}><FaPen aria-hidden="true" /></button>}
                <button type="button" title="Delete" aria-label="Delete message" onClick={() => window.dispatchEvent(new CustomEvent('simatu:chat-delete', { detail: { messageId: message.id } }))}><FaTrash aria-hidden="true" /></button>
              </div>}
              {!message.deleted && message.attachments?.length ? <div className="simatu-conversation-message-media">{message.attachments.map((attachment) => <img key={attachment.url} src={attachment.url} alt={attachment.name || 'Image attachment'} loading="lazy" />)}</div> : null}
              {message.deleted ? <span className="simatu-message-deleted">You deleted this message</span> : <>{message.body && <span className={message.attachments?.length ? 'simatu-conversation-message-caption' : undefined}>{message.body}</span>}{message.edited && <span className="simatu-message-edited">edited</span>}</>}
              <span className="simatu-conversation-message-meta"><time>{message.time}</time>{message.sender === 'client' && <span className={`is-${message.delivery}`} aria-label={message.delivery === 'read' ? 'Read' : message.delivery === 'delivered' ? 'Delivered' : 'Sent'}>{message.delivery === 'sent' ? <FaCheck /> : <FaCheckDouble />}</span>}</span>
            </div>;
          })}
          {requestStatus && <div className="simatu-conversation-request-status" role="status" aria-live="polite"><span className="status-spinner" aria-hidden="true" /><span>{requestStatus}</span><span className="status-dots" aria-hidden="true"><i /><i /><i /></span></div>}
        </DockPanelBody>
      </section>}
    </div>
  );
}
