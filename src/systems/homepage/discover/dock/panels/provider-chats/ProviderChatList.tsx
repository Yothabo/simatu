import './ProviderChatList.css';
import React from 'react';
import { FaCheck, FaCheckDouble, FaComments, FaBell } from 'react-icons/fa';
import { DockPanelBody, DockPanelHeader } from '../../shared/DockPanelPrimitives';
import type { ProviderChatConversation } from './provider-chat.types';

interface ProviderChatListProps {
  conversations: ProviderChatConversation[];
  threadOpen: boolean;
  onSelect: (id: string) => void;
}

export default function ProviderChatList({ conversations, threadOpen, onSelect }: ProviderChatListProps) {
  return (
    <div className={`simatu-conversations-view is-list ${threadOpen ? '' : 'is-current'}`} aria-hidden={threadOpen}>
      <DockPanelHeader leading={<button type="button" className="simatu-dock-panel-header-action simatu-conversations-notifications" aria-label="Notifications" onClick={() => window.dispatchEvent(new CustomEvent('simatu:open-notifications'))}><FaBell aria-hidden="true" /></button>} icon={<FaComments />} title="Provider Chats" />
      <DockPanelBody className="simatu-conversation-list-body">
        <nav className="simatu-conversation-list" aria-label="Provider Chats">
          {conversations.map((conversation) => {
            const lastMessage = conversation.messages[conversation.messages.length - 1];
            return <button key={conversation.id} type="button" className="simatu-conversation-item" onClick={() => onSelect(conversation.id)} tabIndex={threadOpen ? -1 : 0}>
              <span className="simatu-conversation-avatar" aria-hidden="true">{conversation.provider.slice(0, 1)}</span>
              <span className="simatu-conversation-item-copy">
                <span className="simatu-conversation-item-top"><strong>{conversation.provider}</strong><time>{conversation.previewTime}</time></span>
                <span className="simatu-conversation-item-bottom">
                  <span className={conversation.unread > 0 && lastMessage.sender !== 'client' ? 'is-unread' : 'is-read'}>{conversation.preview}</span>
                  <span className="simatu-conversation-status">
                    {lastMessage.sender === 'client' && <span className={`is-${lastMessage.delivery}`} aria-label={lastMessage.delivery === 'read' ? 'Read' : lastMessage.delivery === 'delivered' ? 'Delivered' : 'Sent'}>{lastMessage.delivery === 'sent' ? <FaCheck /> : <FaCheckDouble />}</span>}
                    {conversation.unread > 0 && <span className="simatu-conversation-unread" aria-label={conversation.unread + ' unread messages'}>{conversation.unread}</span>}
                  </span>
                </span>
              </span>
            </button>;
          })}
        </nav>
      </DockPanelBody>
    </div>
  );
}
