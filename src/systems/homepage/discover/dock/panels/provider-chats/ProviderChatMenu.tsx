import './ProviderChatMenu.css';
import React from 'react';
import { usePageNavigation } from '../../../../../../shared/hooks/usePageNavigation';
import { FaCalendarCheck, FaFlag, FaTrash, FaUser } from 'react-icons/fa';
import FloatingDialog from '../../shared/FloatingDialog';

interface ProviderChatMenuProps {
  open: boolean;
  anchorRef: { current: HTMLElement | null };
  providerId: string;
  onClose: () => void;
  onReport: () => void;
  onDelete: () => void;
}

export default function ProviderChatMenu({ open, anchorRef, providerId, onClose, onReport, onDelete }: ProviderChatMenuProps) {
  const { openPage } = usePageNavigation('/');
  const go = (path: string) => {
    onClose();
    openPage(path);
  };

  return (
    <FloatingDialog open={open} anchorRef={anchorRef} onClose={onClose} className="simatu-provider-chat-menu" ariaLabel="Provider chat actions" width={248} gap={8}>
      <nav aria-label="Provider chat actions" className="simatu-provider-chat-menu-items">
        <button type="button" className="simatu-provider-chat-menu-item" onClick={() => go('/providers/' + encodeURIComponent(providerId))}>
          <FaUser aria-hidden="true" />
          <span>Visit profile</span>
        </button>
        <button type="button" className="simatu-provider-chat-menu-item" onClick={() => go('/activity/bookings')}>
          <FaCalendarCheck aria-hidden="true" />
          <span>View bookings</span>
        </button>
        <button type="button" className="simatu-provider-chat-menu-item" onClick={() => { onClose(); onReport(); }}>
          <FaFlag aria-hidden="true" />
          <span>Report provider</span>
        </button>
        <button type="button" className="simatu-provider-chat-menu-item is-destructive" onClick={() => { onClose(); onDelete(); }}>
          <FaTrash aria-hidden="true" />
          <span>Delete conversation</span>
        </button>
      </nav>
    </FloatingDialog>
  );
}
