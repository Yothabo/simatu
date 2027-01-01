import './Dock.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaCalendarAlt, FaCamera, FaComments, FaEllipsisH, FaImage, FaRandom, FaThLarge } from 'react-icons/fa';
import { BsStars } from 'react-icons/bs';
import ConversationPanel from './panels/provider-chats/ProviderChatsPanel';
import CalendarPanel from './panels/calendar/CalendarPanel';
import SmartChatPanel from './panels/smart-chat/SmartChatPanel';
import SavedServicesPanel from './panels/saved-services/SavedServicesPanel';
import MoreMenu from './panels/more/MoreMenu';
import ChatComposer from './composer/ChatComposer';
import { useChatAttachments } from './composer/useChatAttachments';
import { useSmartChatConversations } from './composer/useSmartChatConversations';
import { useClientCalendar } from './panels/calendar/useClientCalendar';
import { DockPanelTabs } from './shared/DockPanelPrimitives';
import { useDockController } from './hooks/useDockController';
import { useDockVisibility } from './hooks/useDockVisibility';
import { useDockInputSizing } from './hooks/useDockInputSizing';
import { useDockInteractions } from './hooks/useDockInteractions';
import { useDockComposerSubmission } from './hooks/useDockComposerSubmission';

export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
}

type SavedDiscovery = { id: string; image: string; alt: string; category: string; title: string; objectPosition?: string };
type RecentCategory = { id: string; category: string; title: string; image: string; alt: string };




const getDiscoveryPlaceholder = (category: string, subcategory: string) => {
  const key = subcategory.trim().toLocaleLowerCase().replace(/&/g, 'and').replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  if (category === 'Beauty & Grooming') {
    const beautyPlaceholders: Record<string, string> = {
      'hair-styling-and-treatment': "Tell me what you'd like done with your hair...",
      barbering: 'Tell me what haircut or grooming service you need...',
      'braiding-and-protective-styles': 'Tell me what braid or protective style you have in mind...',
      'nails-and-nail-art': "Tell me what you'd like done with your nails...",
      makeup: "Tell me what makeup look you're going for...",
      'skincare-treatments': "Tell me what you'd like help with for your skin...",
      'lashes-and-brows': "Tell me what you'd like done with your lashes or brows...",
      'waxing-and-grooming': 'Tell me what grooming service you need...',
      'massage-and-beauty-therapy': "Tell me what kind of beauty treatment you're looking for...",
    };
    if (beautyPlaceholders[key]) return beautyPlaceholders[key];
  }
  if (subcategory.trim()) return `Tell me what you need for ${subcategory.trim().toLocaleLowerCase()}...`;
  if (category.trim()) return `Tell me what you need for ${category.trim().toLocaleLowerCase()}...`;
  return 'Tell me what you need...';
};

interface ServiceRequestComposerProps {
  category: string;
  subcategory: string;
  onSubmit?: (request: ServiceRequestDraft) => void;
  onHome?: () => void;
  onExploreRandomly?: () => void;
  savedDiscoveries?: SavedDiscovery[];
  recentCategories?: RecentCategory[];
  onSavedDiscoverySelect?: (item: SavedDiscovery) => void;
  onRecentCategorySelect?: (category: string) => void;
  onLibraryPanelChange?: (open: boolean) => void;
}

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
      <DockPanelTabs className="simatu-client-nav">
        <button type="button" className="simatu-nav-button" aria-label="Moodboard" title="Moodboard" onClick={category ? onHome : exploreRandomly}>{category ? <FaThLarge aria-hidden="true" /> : <FaRandom aria-hidden="true" />}</button>
        <button type="button" className="simatu-nav-button" aria-label="Calendar" title="Calendar" aria-expanded={dockPanel === 'recent'} onClick={() => setDockPanelSmoothly(dockPanel === 'recent' ? null : 'recent')}><FaCalendarAlt aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button simatu-smart-chat-nav" aria-label="Smart Chat" title="Smart Chat" aria-expanded={assistantConversationOpen} onClick={() => setDockPanelSmoothly(assistantConversationOpen ? null : 'assistant')}><span className="simatu-thinking-stars" aria-hidden="true"><BsStars /></span></button>
        <button type="button" className="simatu-nav-button" aria-label="Provider Chats" title="Provider Chats" aria-expanded={dockPanel === 'conversations'} onClick={() => setDockPanelSmoothly(dockPanel === 'conversations' ? null : 'conversations')}><FaComments aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button" aria-label="More" title="More" aria-expanded={moreMenuOpen} onClick={() => setMoreMenuOpen((open) => !open)}><FaEllipsisH aria-hidden="true" /></button>
      </DockPanelTabs>
    </div>
  );
};

export default ServiceRequestComposer;