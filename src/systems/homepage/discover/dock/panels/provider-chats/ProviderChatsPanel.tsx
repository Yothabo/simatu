import './ProviderChatsPanel.css';
import React from 'react';
import { useProviderChats } from './useProviderChats';
import ProviderChatList from './ProviderChatList';
import ProviderChatThread from './ProviderChatThread';

interface ConversationPanelProps {
  onDraftChange: (value: string) => void;
  onThreadChange: (open: boolean) => void;
}

const ConversationPanel: React.FC<ConversationPanelProps> = ({ onDraftChange, onThreadChange }) => {
  const chats = useProviderChats({ onDraftChange, onThreadChange });

  return (
    <section className={`simatu-conversations-panel ${chats.threadOpen ? 'is-thread-open' : ''}`} aria-label="Provider Chats">
      <ProviderChatList conversations={chats.conversations} threadOpen={chats.threadOpen} onSelect={chats.selectConversation} />
      <ProviderChatThread
        conversation={chats.activeConversation}
        threadOpen={chats.threadOpen}
        messageActionsId={chats.messageActionsId}
        onMessageActionsChange={chats.setMessageActionsId}
        editingMessageId={chats.editingMessageId}
        requestStatus={chats.requestStatus}
        onBack={chats.closeThread}
        onDeleteChat={chats.deleteActiveConversation}
      />
    </section>
  );
};

export default ConversationPanel;
