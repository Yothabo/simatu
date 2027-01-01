import './Dock.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaCamera, FaImage } from 'react-icons/fa';
import ConversationPanel from './panels/provider-chats/ProviderChatsPanel';
import CalendarPanel from './panels/calendar/CalendarPanel';
import SmartChatPanel from './panels/smart-chat/SmartChatPanel';
import SavedServicesPanel from './panels/saved-services/SavedServicesPanel';
import MoreMenu from './panels/more/MoreMenu';
import ChatComposer from './composer/ChatComposer';
import { useChatAttachments } from './composer/useChatAttachments';
import { useSmartChatConversations } from './composer/useSmartChatConversations';
import { useClientCalendar } from './panels/calendar/useClientCalendar';
import DockNavigation from './DockNavigation';
import { getDiscoveryPlaceholder } from './composer/discovery-placeholder';
import type { DockProps, ServiceRequestDraft, SavedDiscovery } from './dock.types';
export type { ServiceRequestDraft } from './dock.types';
import { useDockController } from './hooks/useDockController';
import { useDockVisibility } from './hooks/useDockVisibility';
import { useDockInputSizing } from './hooks/useDockInputSizing';
import { useDockInteractions } from './hooks/useDockInteractions';
import { useDockComposerSubmission } from './hooks/useDockComposerSubmission';

type ServiceRequestComposerProps = DockProps;

const ServiceRequestComposer: React.FC<ServiceRequestComposerProps> = ({ category, subcategory, onHome, onExploreRandomly, savedDiscoveries = [], recentCategories = [], onSavedDiscoverySelect, onRecentCategorySelect, onLibraryPanelChange }) => {
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [description, setDescription] = useState('');
  const discoveryPlaceholder = useMemo(() => getDiscoveryPlaceholder(category, subcategory), [category, subcategory]);
  const [editingChatMessageId, setEditingChatMessageId] = useState<string | null>(null);
  const smartChat = useSmartChatConversations();
  const {
    assistantConversations,
    assistantThreadOpen,
    setAssistantThreadOpen,
    assistantReturningToList,
    activeAssistantConversation,
    assistantMessages,
    sendAssistantMessage,
    openAssistantConversation,
    returnToAssistantList,
    finishAssistantReturn,
  } = smartChat;
  const [chatThreadOpen, setChatThreadOpen] = useState(false);
  const { dockPanel, dockPanelRef, dockAnimationRef, libraryPanelVisible, setDockPanelSmoothly } = useDockController({
    setChatThreadOpen,
    setAssistantThreadOpen,
  });
  const assistantConversationOpen = dockPanel === 'assistant';
  const conversationHistoryOpen = dockPanel === 'conversations';
  const [chatAttachmentOpen, setChatAttachmentOpen] = useState(false);
  const calendar = useClientCalendar(dockPanel === 'recent');
  const messageInputRef = useRef<HTMLTextAreaElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const { images, setImages, attachmentError, setAttachmentError, imagePreviews, addImages, removeImage, fileInputRef, cameraInputRef } = useChatAttachments();

  const { dockScrollHidden } = useDockVisibility({ dockPanel, attachmentMenuRef, dockAnimationRef });
  useDockInputSizing({ messageInputRef, description, dockPanel, chatThreadOpen });
  useDockInteractions({
    dockPanel,
    chatAttachmentOpen,
    attachmentMenuRef,
    setDockPanelSmoothly,
    setChatAttachmentOpen,
    setEditingChatMessageId,
    setDescription,
    setImages,
    setAttachmentError,
  });
  const libraryPanelOpen = dockPanel === 'saved';
  const { outgoingMessage, submit } = useDockComposerSubmission({
    description,
    images,
    editingChatMessageId,
    assistantConversationOpen,
    conversationHistoryOpen,
    chatThreadOpen,
    sendAssistantMessage,
    setDockPanelSmoothly,
    setDescription,
    setImages,
    setAttachmentError,
    setEditingChatMessageId,
  });
  useEffect(() => {
    onLibraryPanelChange?.(libraryPanelVisible);
  }, [libraryPanelVisible, onLibraryPanelChange]);

  const exploreRandomly = () => {
    if (onExploreRandomly) onExploreRandomly();
    else window.dispatchEvent(new CustomEvent('simatu:explore-randomly'));
  };


  return (
    <div className={`simatu-client-dock ${dockPanel ? 'is-expanded' : ''}${dockScrollHidden && !dockPanel ? ' is-scroll-hidden' : ''}`} ref={attachmentMenuRef}>
      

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

      <ChatComposer
        dockPanelOpen={Boolean(dockPanel)}
        libraryPanelOpen={libraryPanelOpen}
        libraryPanelVisible={libraryPanelVisible}
        conversationHistoryOpen={conversationHistoryOpen}
        chatThreadOpen={chatThreadOpen}
        assistantConversationOpen={assistantConversationOpen}
        assistantThreadOpen={assistantThreadOpen}
        editingChatMessageId={editingChatMessageId}
        description={description}
        discoveryPlaceholder={discoveryPlaceholder}
        outgoingMessage={outgoingMessage}
        chatAttachmentOpen={chatAttachmentOpen}
        imagePreviews={imagePreviews}
        images={images}
        attachmentError={attachmentError}
        fileInputRef={fileInputRef}
        cameraInputRef={cameraInputRef}
        messageInputRef={messageInputRef}
        onAddImages={addImages}
        onRemoveImage={removeImage}
        onDescriptionChange={setDescription}
        onAttachmentToggle={() => setChatAttachmentOpen((open) => !open)}
        onCancelEdit={() => {
          window.dispatchEvent(new CustomEvent('simatu:chat-edit-cancel'));
          setEditingChatMessageId(null);
          setDescription('');
        }}
        onSubmit={submit}
      />

      <MoreMenu open={moreMenuOpen} onClose={() => setMoreMenuOpen(false)} />
      <DockNavigation
        category={category}
        dockPanel={dockPanel}
        moreMenuOpen={moreMenuOpen}
        assistantConversationOpen={assistantConversationOpen}
        onMoodboard={category ? onHome || (() => undefined) : exploreRandomly}
        onCalendar={() => setDockPanelSmoothly(dockPanel === 'recent' ? null : 'recent')}
        onSmartChat={() => setDockPanelSmoothly(assistantConversationOpen ? null : 'assistant')}
        onProviderChats={() => setDockPanelSmoothly(dockPanel === 'conversations' ? null : 'conversations')}
        onMore={() => setMoreMenuOpen((open) => !open)}
      />
    </div>
  );
};

export default ServiceRequestComposer;