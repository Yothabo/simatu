import React from 'react';
import type { RefObject } from 'react';
import { FaCalendarAlt, FaComments, FaEllipsisH, FaRandom, FaThLarge } from 'react-icons/fa';
import { BsStars } from 'react-icons/bs';
import { DockPanelTabs } from './shared/DockPanelPrimitives';
import type { DockPanel } from './hooks/useDockController';

interface DockNavigationProps {
  category: string;
  dockPanel: DockPanel;
  moreMenuOpen: boolean;
  moreButtonRef: RefObject<HTMLButtonElement>;
  assistantConversationOpen: boolean;
  onMoodboard: () => void;
  onCalendar: () => void;
  onSmartChat: () => void;
  onProviderChats: () => void;
  onMore: () => void;
}

export default function DockNavigation({ category, dockPanel, moreMenuOpen, moreButtonRef, assistantConversationOpen, onMoodboard, onCalendar, onSmartChat, onProviderChats, onMore }: DockNavigationProps) {
  return (
    <DockPanelTabs className="simatu-client-nav">
      <button type="button" className="simatu-nav-button" aria-label={category ? "Moodboard" : "Explore"} title={category ? "Moodboard" : "Explore"} aria-current={category && !dockPanel && !assistantConversationOpen && !moreMenuOpen ? "page" : undefined} onClick={onMoodboard}>{category ? <FaThLarge aria-hidden="true" /> : <FaRandom aria-hidden="true" />}</button>
      <button type="button" className="simatu-nav-button" aria-label="Calendar" title="Calendar" aria-expanded={dockPanel === 'recent'} onClick={onCalendar}><FaCalendarAlt aria-hidden="true" /></button>
      <button type="button" className="simatu-nav-button simatu-smart-chat-nav" aria-label="Smart Chat" title="Smart Chat" aria-expanded={assistantConversationOpen} onClick={onSmartChat}><span className="simatu-thinking-stars" aria-hidden="true"><BsStars /></span></button>
      <button type="button" className="simatu-nav-button" aria-label="Provider Chats" title="Provider Chats" aria-expanded={dockPanel === 'conversations'} onClick={onProviderChats}><FaComments aria-hidden="true" /></button>
      <button ref={moreButtonRef} type="button" className="simatu-nav-button" aria-label="More" title="More" aria-expanded={moreMenuOpen} onClick={onMore}><FaEllipsisH aria-hidden="true" /></button>
    </DockPanelTabs>
  );
}
