import './ProviderChatMenu.css';
import React from 'react';
import { FaTrash, FaUser, FaTimes } from 'react-icons/fa';
import FloatingDialog from '../../shared/FloatingDialog';

interface ProviderChatMenuProps {
  open: boolean;
  anchorRef: { current: HTMLElement | null };
  onClose: () => void;
  onDeleteChat: () => void;
}

export default function ProviderChatMenu({ open, anchorRef, onClose, onDeleteChat }: ProviderChatMenuProps) {
  return (
    <FloatingDialog open={open} anchorRef={anchorRef} onClose={onClose} className="simatu-provider-chat-menu" ariaLabel="Chat options" width={236} gap={8}>
      <nav aria-label="Chat options" className="simatu-provider-chat-menu-items">
        <button type="button" className="simatu-provider-chat-menu-item" disabled title="Provider profiles will be available when provider profile pages are implemented">
          <FaUser aria-hidden="true" />
          <span>Visit provider profile</span>
        </button>
        <button type="button" className="simatu-provider-chat-menu-item" onClick={onClose}>
          <FaTimes aria-hidden="true" />
          <span>Close chat</span>
        </button>
        <button type="button" className="simatu-provider-chat-menu-item is-destructive" onClick={onDeleteChat}>
          <FaTrash aria-hidden="true" />
          <span>Delete chat</span>
        </button>
      </nav>
    </FloatingDialog>
  );
}
