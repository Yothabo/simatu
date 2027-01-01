import React from 'react';
import { FaCamera, FaImage } from 'react-icons/fa';
import type { Dispatch, RefObject, SetStateAction } from 'react';
import ConversationPanel from './panels/provider-chats/ProviderChatsPanel';
import CalendarPanel from './panels/calendar/CalendarPanel';
import SmartChatPanel from './panels/smart-chat/SmartChatPanel';
import SavedServicesPanel from './panels/saved-services/SavedServicesPanel';
import { useChatAttachments } from './composer/useChatAttachments';
import { useSmartChatConversations } from './composer/useSmartChatConversations';
import { useClientCalendar } from './panels/calendar/useClientCalendar';
import { useDockController } from './hooks/useDockController';
import type { DockPanel } from './hooks/useDockController';
import type { SavedDiscovery } from './dock.types';

interface DockExpandedPanelsProps {
  dockPanel: DockPanel;
  dockPanelRef: ReturnType<typeof useDockController>['dockPanelRef'];
  setDockPanelSmoothly: ReturnType<typeof useDockController>['setDockPanelSmoothly'];
  fileInputRef: ReturnType<typeof useChatAttachments>['fileInputRef'];
  cameraInputRef: ReturnType<typeof useChatAttachments>['cameraInputRef'];
  savedDiscoveries: SavedDiscovery[];
  onSavedDiscoverySelect?: (item: SavedDiscovery) => void;
  setDescription: Dispatch<SetStateAction<string>>;
  setChatThreadOpen: (open: boolean) => void;
  setImages: ReturnType<typeof useChatAttachments>['setImages'];
  setChatAttachmentOpen: Dispatch<SetStateAction<boolean>>;
  setAttachmentError: ReturnType<typeof useChatAttachments>['setAttachmentError'];
  smartChat: ReturnType<typeof useSmartChatConversations>;
  calendar: ReturnType<typeof useClientCalendar>;
}

export default function DockExpandedPanels({
  dockPanel, dockPanelRef, setDockPanelSmoothly, fileInputRef, cameraInputRef,
  savedDiscoveries, onSavedDiscoverySelect, setDescription, setChatThreadOpen,
  setImages, setChatAttachmentOpen, setAttachmentError, smartChat, calendar,
}: DockExpandedPanelsProps) {
  const {
    assistantThreadOpen, assistantReturningToList, assistantConversations,
    activeAssistantConversation, assistantMessages, openAssistantConversation,
    returnToAssistantList, finishAssistantReturn,
  } = smartChat;
  const conversationHistoryOpen = dockPanel === 'conversations';
  const assistantConversationOpen = dockPanel === 'assistant';

  return (
    <div ref={dockPanelRef} className={`simatu-attachment-expansion ${dockPanel ? 'is-open' : ''} ${dockPanel === 'attachments' ? 'is-floating-attachments' : ''}`} aria-hidden={!dockPanel}>
      <div className="simatu-attachment-expansion-inner">
        {dockPanel === 'attachments' && <div className="simatu-attachment-menu" role="menu" aria-label="Add an attachment">
          <button type="button" role="menuitem" tabIndex={dockPanel === 'attachments' ? 0 : -1} className="simatu-attachment-option" onClick={() => { setDockPanelSmoothly(null); fileInputRef.current?.click(); }}><FaImage aria-hidden="true" /><span>Choose a photo</span></button>
          <button type="button" role="menuitem" tabIndex={dockPanel === 'attachments' ? 0 : -1} className="simatu-attachment-option" onClick={() => { setDockPanelSmoothly(null); cameraInputRef.current?.click(); }}><FaCamera aria-hidden="true" /><span>Take a photo</span></button>
        </div>}
        {dockPanel === 'saved' && <SavedServicesPanel items={savedDiscoveries} onSelect={(item) => { onSavedDiscoverySelect?.(item); setDockPanelSmoothly(null); }} />}
        {conversationHistoryOpen && <ConversationPanel onDraftChange={setDescription} onThreadChange={setChatThreadOpen} />}
        {assistantConversationOpen && <SmartChatPanel
          assistantThreadOpen={assistantThreadOpen}
          assistantReturningToList={assistantReturningToList}
          assistantConversations={assistantConversations}
          activeAssistantConversation={activeAssistantConversation}
          assistantMessages={assistantMessages}
          onBackToList={() => {
            returnToAssistantList();
            setDescription('');
            setImages([]);
            setChatAttachmentOpen(false);
            setAttachmentError('');
          }}
          onOpenConversation={(conversationId) => {
            openAssistantConversation(conversationId);
            setDescription('');
            setImages([]);
          }}
          onAnimationEnd={(event) => {
            if (event.target === event.currentTarget && !assistantThreadOpen) finishAssistantReturn();
          }}
        />}
        {dockPanel === 'recent' && <CalendarPanel
          calendarMonth={calendar.calendarMonth}
          monthLabel={calendar.monthLabel}
          calendarDays={calendar.calendarDays}
          calendarEntries={calendar.calendarEntries}
          calendarError={calendar.calendarError}
          calendarLoading={calendar.calendarLoading}
          selectedEntries={calendar.selectedEntries}
          selectedCalendarDate={calendar.selectedCalendarDate}
          todayCalendarDate={calendar.todayCalendarDate}
          calendarNotifications={calendar.calendarNotifications}
          onPreviousMonth={() => calendar.setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}
          onNextMonth={() => calendar.setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}
          onSelectDate={calendar.selectCalendarDate}
        />}
      </div>
    </div>
  );
}
