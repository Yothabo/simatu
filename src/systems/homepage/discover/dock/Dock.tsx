import './Dock.css';
import React, { useEffect, useMemo, useRef, useState } from 'react';
import MoreMenu from './panels/more/MoreMenu';
import ChatComposer from './composer/ChatComposer';
import { useChatAttachments } from './composer/useChatAttachments';
import { useSmartChatConversations } from './composer/useSmartChatConversations';
import { useClientCalendar } from './panels/calendar/useClientCalendar';
import DockNavigation from './DockNavigation';
import DockExpandedPanels from './DockExpandedPanels';
import { getDiscoveryPlaceholder } from './composer/discovery-placeholder';
import type { DockProps } from './dock.types';
export type { ServiceRequestDraft } from './dock.types';
import { useDockController } from './hooks/useDockController';
import { useDockVisibility } from './hooks/useDockVisibility';
import { useDockInputSizing } from './hooks/useDockInputSizing';
import { useDockInteractions } from './hooks/useDockInteractions';
import { useDockComposerSubmission } from './hooks/useDockComposerSubmission';

type ServiceRequestComposerProps = DockProps;

const ServiceRequestComposer: React.FC<ServiceRequestComposerProps> = ({ category, subcategory, onHome, onExploreRandomly, savedDiscoveries = [], recentCategories = [], onSavedDiscoverySelect, onRecentCategorySelect, onLibraryPanelChange }) => {
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const moreButtonRef = useRef<HTMLButtonElement>(null);
  const [description, setDescription] = useState('');
  const discoveryPlaceholder = useMemo(() => getDiscoveryPlaceholder(category, subcategory), [category, subcategory]);
  const [editingChatMessageId, setEditingChatMessageId] = useState<string | null>(null);
  const smartChat = useSmartChatConversations();
  const {
    assistantThreadOpen,
    setAssistantThreadOpen,
    sendAssistantMessage,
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

  // Persistent dock surfaces are mutually exclusive. Explore is a one-shot
  // navigation action: dismiss every open surface before running discovery.
  const handleExplore = () => {
    setMoreMenuOpen(false);
    setChatAttachmentOpen(false);
    setDockPanelSmoothly(null);
    exploreRandomly();
  };

  const handleHome = () => {
    setMoreMenuOpen(false);
    setChatAttachmentOpen(false);
    setDockPanelSmoothly(null);
    onHome?.();
  };

  const handlePanelToggle = (panel: Exclude<Parameters<typeof setDockPanelSmoothly>[0], null>) => {
    setMoreMenuOpen(false);
    setChatAttachmentOpen(false);
    setDockPanelSmoothly(dockPanel === panel ? null : panel);
  };

  const handleMoreToggle = () => {
    setChatAttachmentOpen(false);
    if (!moreMenuOpen) setDockPanelSmoothly(null);
    setMoreMenuOpen((open) => !open);
  };

  return (
    <div className={`simatu-client-dock ${dockPanel ? 'is-expanded' : ''}${dockScrollHidden && !dockPanel ? ' is-scroll-hidden' : ''}`} ref={attachmentMenuRef}>
      

      <DockExpandedPanels
        dockPanel={dockPanel}
        dockPanelRef={dockPanelRef}
        setDockPanelSmoothly={setDockPanelSmoothly}
        savedDiscoveries={savedDiscoveries}
        onSavedDiscoverySelect={onSavedDiscoverySelect}
        setDescription={setDescription}
        setChatThreadOpen={setChatThreadOpen}
        setImages={setImages}
        setChatAttachmentOpen={setChatAttachmentOpen}
        setAttachmentError={setAttachmentError}
        smartChat={smartChat}
        calendar={calendar}
      />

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
        onAttachmentClose={() => setChatAttachmentOpen(false)}
        onCancelEdit={() => {
          window.dispatchEvent(new CustomEvent('simatu:chat-edit-cancel'));
          setEditingChatMessageId(null);
          setDescription('');
        }}
        onSubmit={submit}
      />

      <MoreMenu open={moreMenuOpen} anchorRef={moreButtonRef} onClose={() => setMoreMenuOpen(false)} />
      <DockNavigation
        category={category}
        dockPanel={dockPanel}
        moreMenuOpen={moreMenuOpen}
        moreButtonRef={moreButtonRef}
        assistantConversationOpen={assistantConversationOpen}
        onMoodboard={category ? handleHome : handleExplore}
        onCalendar={() => handlePanelToggle('recent')}
        onSmartChat={() => handlePanelToggle('assistant')}
        onProviderChats={() => handlePanelToggle('conversations')}
        onMore={handleMoreToggle}
      />
    </div>
  );
};

export default ServiceRequestComposer;