import './ServiceRequestComposer.css';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { FaArrowLeft, FaBookmark, FaCalendarAlt, FaCamera, FaChevronLeft, FaChevronRight, FaComments, FaEllipsisH, FaImage, FaPlus, FaPaperPlane, FaPaperclip, FaQuestionCircle, FaRandom, FaShieldAlt, FaThLarge, FaTimes, FaUser, FaCog } from 'react-icons/fa';
import { BsStars } from 'react-icons/bs';
import ConversationPanel from './ConversationPanel';
import CalendarPanel from './panels/calendar/CalendarPanel';
import SmartChatPanel from './panels/smart-chat/SmartChatPanel';
import type { AssistantConversation, AssistantMessage } from './panels/smart-chat/smart-chat.types';
import { useClientCalendar } from './panels/calendar/useClientCalendar';
import { DockPanelHeader, DockPanelBody, DockPanelFooter, DockPanelTabs } from './DockPanelPrimitives';

export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
}

type SavedDiscovery = { id: string; image: string; alt: string; category: string; title: string; objectPosition?: string };
type RecentCategory = { id: string; category: string; title: string; image: string; alt: string };

const createAssistantConversationTitle = (message: string) => {
  const normalized = message.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  if (!normalized) return 'Photo request';
  const title = normalized.charAt(0).toLocaleUpperCase() + normalized.slice(1);
  if (title.length <= 56) return title;
  const wordBoundary = title.lastIndexOf(' ', 55);
  return title.slice(0, wordBoundary > 24 ? wordBoundary : 55).trimEnd() + '…';
};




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
  const navigate = useNavigate();
  const [moreMenuOpen, setMoreMenuOpen] = useState(false);
  const [description, setDescription] = useState('');
  const discoveryPlaceholder = useMemo(() => getDiscoveryPlaceholder(category, subcategory), [category, subcategory]);
  const [outgoingMessage, setOutgoingMessage] = useState('');
  const outgoingMessageTimerRef = useRef<number | null>(null);
  const [images, setImages] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState('');
  const [editingChatMessageId, setEditingChatMessageId] = useState<string | null>(null);
  const [dockPanel, setDockPanel] = useState<'attachments' | 'saved' | 'recent' | 'conversations' | 'assistant' | null>(null);
  const assistantConversationOpen = dockPanel === 'assistant';
  const [assistantConversations, setAssistantConversations] = useState<AssistantConversation[]>([]);
  const [activeAssistantConversationId, setActiveAssistantConversationId] = useState<string | null>(null);
  const [assistantThreadOpen, setAssistantThreadOpen] = useState(false);
  const [assistantReturningToList, setAssistantReturningToList] = useState(false);
  const activeAssistantConversation = assistantConversations.find((conversation) => conversation.id === activeAssistantConversationId) || null;
  const assistantMessages = activeAssistantConversation?.messages || [];
  const assistantAttachmentUrlsRef = useRef<string[]>([]);
  const conversationHistoryOpen = dockPanel === 'conversations';
  const [chatThreadOpen, setChatThreadOpen] = useState(false);
  const [chatAttachmentOpen, setChatAttachmentOpen] = useState(false);
  const [libraryPanelVisible, setLibraryPanelVisible] = useState(false);
  const calendar = useClientCalendar(dockPanel === 'recent');
  const messageInputRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const dockPanelRef = useRef<HTMLDivElement>(null);
  const dockAnimationRef = useRef<Animation | null>(null);
  const dockStartHeightRef = useRef<number | null>(null);
  const scrollPositionsRef = useRef(new WeakMap<EventTarget, number>());
  const [dockScrollHidden, setDockScrollHidden] = useState(false);

  useEffect(() => {
    const handleScroll = (event: Event) => {
      const eventTarget = event.target;
      const target = eventTarget instanceof Document
        ? eventTarget.scrollingElement
        : eventTarget instanceof HTMLElement
          ? eventTarget
          : null;
      if (!target || attachmentMenuRef.current?.contains(target)) return;
      const currentTop = target.scrollTop;
      const previousTop = scrollPositionsRef.current.get(target) ?? currentTop;
      scrollPositionsRef.current.set(target, currentTop);
      const delta = currentTop - previousTop;
      if (Math.abs(delta) < 2) return;
      // Scrolling the page/content down (scrollTop increases) hides the dock;
      // scrolling back toward the top reveals it.
      setDockScrollHidden(delta > 0);
    };
    const handleMoodboardScroll = (event: Event) => {
      if (dockPanel) return;
      const detail = (event as CustomEvent<{ hidden?: boolean }>).detail;
      if (typeof detail?.hidden === 'boolean') setDockScrollHidden(detail.hidden);
    };
    document.addEventListener('scroll', handleScroll, true);
    window.addEventListener('simatu:content-scroll-direction', handleMoodboardScroll);
    return () => {
      document.removeEventListener('scroll', handleScroll, true);
      window.removeEventListener('simatu:content-scroll-direction', handleMoodboardScroll);
    };
  }, [dockPanel]);

  useEffect(() => {
    if (dockPanel) setDockScrollHidden(false);
  }, [dockPanel]);
  const imagePreviews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images]);
  useEffect(() => () => {
    assistantAttachmentUrlsRef.current.forEach((url) => URL.revokeObjectURL(url));
    assistantAttachmentUrlsRef.current = [];
    if (outgoingMessageTimerRef.current !== null) window.clearTimeout(outgoingMessageTimerRef.current);
  }, []);
  useEffect(() => () => imagePreviews.forEach(({ url }) => { if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url); }), [imagePreviews]);
  useLayoutEffect(() => {
    const input = messageInputRef.current;
    if (!input) return;
    const resizeInput = () => {
      input.style.height = 'auto';
      const styles = window.getComputedStyle(input);
      const lineHeight = Number.parseFloat(styles.lineHeight) || 20;
      const padding = (Number.parseFloat(styles.paddingTop) || 0) + (Number.parseFloat(styles.paddingBottom) || 0);
      const visibleHeight = window.visualViewport?.height ?? window.innerHeight;
      const maxHeight = Math.max(38, Math.min(120, visibleHeight * 0.22));
      input.style.setProperty('--simatu-chat-input-max-height', `${maxHeight}px`);
      const contentHeight = Math.max(lineHeight + padding, input.scrollHeight);
      input.style.height = `${Math.min(contentHeight, maxHeight)}px`;
      input.style.overflowY = contentHeight > maxHeight ? 'auto' : 'hidden';
      input.scrollTop = input.scrollHeight;
    };
    resizeInput();
    const viewport = window.visualViewport;
    viewport?.addEventListener('resize', resizeInput);
    viewport?.addEventListener('scroll', resizeInput);
    window.addEventListener('resize', resizeInput);
    return () => {
      viewport?.removeEventListener('resize', resizeInput);
      viewport?.removeEventListener('scroll', resizeInput);
      window.removeEventListener('resize', resizeInput);
    };
  }, [description, dockPanel, chatThreadOpen]);

  useEffect(() => {
    const handleEditStart = (event: Event) => {
      const detail = (event as CustomEvent<{ messageId: string; text: string }>).detail;
      if (!detail?.messageId || typeof detail.text !== 'string') return;
      setEditingChatMessageId(detail.messageId);
      setDescription(detail.text);
      setImages([]);
      setAttachmentError('');
      setChatAttachmentOpen(false);
    };
    window.addEventListener('simatu:chat-edit-start', handleEditStart);
    return () => window.removeEventListener('simatu:chat-edit-start', handleEditStart);
  }, []);

  const libraryPanelOpen = dockPanel === 'saved';


  useLayoutEffect(() => {
    const dock = attachmentMenuRef.current;
    if (!dock) return;

    const updateVisibleViewport = () => {
      const viewport = window.visualViewport;
      const visibleHeight = viewport?.height ?? window.innerHeight;
      const visibleTop = viewport?.offsetTop ?? 0;
      const bottomOffset = Math.max(8, window.innerHeight - visibleTop - visibleHeight + 8);
      dock.style.setProperty('--simatu-visible-height', `${visibleHeight}px`);
      dock.style.setProperty('--simatu-dock-bottom', `${bottomOffset}px`);
      if (dock.querySelector('.simatu-attachment-expansion.is-open') && !dockAnimationRef.current) {
        const frame = dock.querySelector<HTMLElement>('.simatu-attachment-expansion-inner');
        const expansion = dock.querySelector<HTMLElement>('.simatu-attachment-expansion');
        if (frame && expansion) expansion.style.height = `${frame.getBoundingClientRect().height}px`;
      }
    };

    updateVisibleViewport();
    window.addEventListener('resize', updateVisibleViewport);
    window.visualViewport?.addEventListener('resize', updateVisibleViewport);
    window.visualViewport?.addEventListener('scroll', updateVisibleViewport);

    return () => {
      window.removeEventListener('resize', updateVisibleViewport);
      window.visualViewport?.removeEventListener('resize', updateVisibleViewport);
      window.visualViewport?.removeEventListener('scroll', updateVisibleViewport);
    };
  }, []);

  useEffect(() => {
    if (libraryPanelOpen) setLibraryPanelVisible(true);
  }, [libraryPanelOpen]);

  useEffect(() => {
    onLibraryPanelChange?.(libraryPanelVisible);
  }, [libraryPanelVisible, onLibraryPanelChange]);

  const setDockPanelSmoothly = (nextPanel: 'attachments' | 'saved' | 'recent' | 'conversations' | 'assistant' | null) => {
    if (nextPanel !== 'conversations') setChatThreadOpen(false);
    if (nextPanel !== 'assistant') setAssistantThreadOpen(false);
    const element = dockPanelRef.current;
    if (element) {
      const currentHeight = element.getBoundingClientRect().height;
      dockAnimationRef.current?.cancel();
      dockAnimationRef.current = null;
      element.style.height = `${currentHeight}px`;
      dockStartHeightRef.current = currentHeight;
    }
    setDockPanel(nextPanel);
  };

  useLayoutEffect(() => {
    const element = dockPanelRef.current;
    if (!element) return;

    const startHeight = dockStartHeightRef.current ?? element.getBoundingClientRect().height;
    dockStartHeightRef.current = null;
    const panelFrame = element.querySelector<HTMLElement>('.simatu-attachment-expansion-inner');
    const targetHeight = (dockPanel) ? (panelFrame?.getBoundingClientRect().height ?? element.scrollHeight) : 0;
    element.style.height = `${startHeight}px`;

    if (window.matchMedia?.('(prefers-reduced-motion: reduce)').matches) {
      element.style.height = `${targetHeight}px`;
      if (!dockPanel) setLibraryPanelVisible(false);
      return;
    }

    if (Math.abs(startHeight - targetHeight) < 1) {
      element.style.height = `${targetHeight}px`;
      if (!dockPanel) setLibraryPanelVisible(false);
      return;
    }

    const animation = element.animate(
      [{ height: `${startHeight}px` }, { height: `${targetHeight}px` }],
      {
        duration: (dockPanel) ? 320 : 220,
        easing: dockPanel ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.4,0,1,1)',
      }
    );
    dockAnimationRef.current = animation;

    animation.onfinish = () => {
      if (dockAnimationRef.current !== animation) return;
      element.style.height = `${targetHeight}px`;
      animation.cancel();
      dockAnimationRef.current = null;
      if (!dockPanel) setLibraryPanelVisible(false);
    };

    return () => {
      if (dockAnimationRef.current !== animation) return;
      const interruptedHeight = element.getBoundingClientRect().height;
      animation.cancel();
      element.style.height = `${interruptedHeight}px`;
      dockAnimationRef.current = null;
    };
  }, [dockPanel]);

  useEffect(() => {
    if (!moreMenuOpen) return;
    const closeOnEscape = (event: KeyboardEvent) => { if (event.key === 'Escape') setMoreMenuOpen(false); };
    document.addEventListener('keydown', closeOnEscape);
    return () => document.removeEventListener('keydown', closeOnEscape);
  }, [moreMenuOpen]);

  useEffect(() => {
    if (dockPanel !== 'attachments' && !chatAttachmentOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!attachmentMenuRef.current?.contains(event.target as Node)) {
        if (dockPanel === 'attachments') setDockPanelSmoothly(null);
        setChatAttachmentOpen(false);
      }
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        if (dockPanel === 'attachments') setDockPanelSmoothly(null);
        setChatAttachmentOpen(false);
      }
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [dockPanel, chatAttachmentOpen]);

  const addImages = (files: FileList | null) => {
    if (!files) return;
    const selected = Array.from(files);
    const valid = selected.filter((file) => file.type.startsWith('image/') && file.size > 0 && file.size <= 10 * 1024 * 1024);
    const invalidCount = selected.length - valid.length;
    const remaining = Math.max(0, 5 - images.length);
    setImages((current) => [...current, ...valid.slice(0, remaining)].slice(0, 5));
    setAttachmentError(invalidCount || valid.length > remaining
      ? 'Choose up to 5 images, each no larger than 10 MB.'
      : '');
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };
  const removeImage = (index: number) => {
    setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setAttachmentError('');
  };

  const playMessageCloudEffect = (message: string) => {
    if (!message) return;
    if (outgoingMessageTimerRef.current !== null) window.clearTimeout(outgoingMessageTimerRef.current);
    setOutgoingMessage(message);
    outgoingMessageTimerRef.current = window.setTimeout(() => {
      setOutgoingMessage('');
      outgoingMessageTimerRef.current = null;
    }, 760);
  };

  const submit = () => {
    const message = description.trim();
    if (assistantConversationOpen || (!conversationHistoryOpen && !chatThreadOpen)) {
      if (!message && !images.length) return;
      const attachments = images.map((file) => {
        const url = URL.createObjectURL(file);
        assistantAttachmentUrlsRef.current.push(url);
        return { name: file.name, url };
      });
      const createdAt = Date.now();
      const messageRecord: AssistantMessage = { id: `assistant-request-${createdAt}`, text: message, attachments, createdAt };
      if (assistantConversationOpen && activeAssistantConversationId && assistantThreadOpen) {
        setAssistantConversations((current) => current.map((conversation) => conversation.id === activeAssistantConversationId
          ? { ...conversation, preview: message || (attachments.length === 1 ? 'Photo' : `${attachments.length} photos`), updatedAt: createdAt, messages: [...conversation.messages, messageRecord] }
          : conversation));
      } else {
        const title = createAssistantConversationTitle(message);
        const conversation: AssistantConversation = { id: `ask-${createdAt}`, title, preview: message || (attachments.length === 1 ? 'Photo' : `${attachments.length} photos`), updatedAt: createdAt, messages: [messageRecord] };
        setAssistantConversations((current) => [conversation, ...current]);
        setActiveAssistantConversationId(conversation.id);
        setAssistantThreadOpen(true);
      }
      playMessageCloudEffect(message);
      setDescription('');
      setImages([]);
      setAttachmentError('');
      if (!assistantConversationOpen) setDockPanelSmoothly('assistant');
      return;
    }
    if (conversationHistoryOpen && chatThreadOpen) {
      if (editingChatMessageId) {
        window.dispatchEvent(new CustomEvent('simatu:chat-edit-save', { detail: { messageId: editingChatMessageId, text: message } }));
        setEditingChatMessageId(null);
        setDescription('');
        return;
      }
      if (!message && !images.length) return;
      window.dispatchEvent(new CustomEvent('simatu:chat-send', { detail: { text: message, attachments: images } }));
      playMessageCloudEffect(message);
      setDescription('');
      setImages([]);
      setAttachmentError('');
    }
  };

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
          {dockPanel === 'saved' && <section className="simatu-library-panel simatu-saved-panel" aria-label="Saved Services">
            <DockPanelHeader icon={<FaBookmark />} title="Saved Services" />
            <DockPanelBody className="simatu-saved-body">
              {savedDiscoveries.length ? <div className="simatu-library-list">{savedDiscoveries.slice(0, 8).map((item) => <button type="button" key={item.id} className="simatu-library-item" onClick={() => { onSavedDiscoverySelect?.(item); setDockPanelSmoothly(null); }}><img src={item.image} alt="" loading="lazy"/><span>{item.title}</span></button>)}</div> : <p className="simatu-library-empty">Services you save will appear here.</p>}
            </DockPanelBody>
          </section>}
          {conversationHistoryOpen && <ConversationPanel onDraftChange={setDescription} onThreadChange={setChatThreadOpen} />}
          {assistantConversationOpen && <SmartChatPanel
            assistantThreadOpen={assistantThreadOpen}
            assistantReturningToList={assistantReturningToList}
            assistantConversations={assistantConversations}
            activeAssistantConversation={activeAssistantConversation}
            assistantMessages={assistantMessages}
            onBackToList={() => {
              setAssistantReturningToList(true);
              setAssistantThreadOpen(false);
              setDescription('');
              setImages([]);
              setChatAttachmentOpen(false);
              setAttachmentError('');
            }}
            onOpenConversation={(conversationId) => {
              setActiveAssistantConversationId(conversationId);
              setAssistantThreadOpen(true);
              setDescription('');
              setImages([]);
            }}
            onAnimationEnd={(event) => {
              if (event.target === event.currentTarget && !assistantThreadOpen) setAssistantReturningToList(false);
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

      <DockPanelFooter className={`simatu-request-area ${dockPanel ? 'is-dock-panel' : ''} ${libraryPanelOpen || (libraryPanelVisible && !conversationHistoryOpen && !assistantConversationOpen) || (conversationHistoryOpen && !chatThreadOpen) ? 'is-panel-reserved' : ''}`} ariaHidden={libraryPanelOpen || (conversationHistoryOpen && !chatThreadOpen) || (libraryPanelVisible && !conversationHistoryOpen && !assistantConversationOpen)}>
      <div className={`simatu-request-row is-chat-composer ${editingChatMessageId ? 'is-editing' : ''}`} role="group" aria-label="Let me help you">
        <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => addImages(event.target.files)} aria-label="Choose photos" />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={(event) => addImages(event.target.files)} aria-label="Take a photo" />
        <div className={`simatu-chat-composer-shell ${description.length > 0 ? 'is-composing' : ''}`}>
          {(conversationHistoryOpen || assistantConversationOpen || dockPanel === null) && <div className="simatu-chat-attachment-slot">
            {(chatThreadOpen || (assistantConversationOpen && assistantThreadOpen) || dockPanel === null) && chatAttachmentOpen && <div className="simatu-attachment-menu simatu-chat-attachment-menu" role="menu" aria-label="Add an attachment">
              <button type="button" role="menuitem" className="simatu-attachment-option" onClick={() => { setChatAttachmentOpen(false); fileInputRef.current?.click(); }}><FaImage aria-hidden="true" /><span>Choose a photo</span></button>
              <button type="button" role="menuitem" className="simatu-attachment-option" onClick={() => { setChatAttachmentOpen(false); cameraInputRef.current?.click(); }}><FaCamera aria-hidden="true" /><span>Take a photo</span></button>
            </div>}
            {(chatThreadOpen || (assistantConversationOpen && assistantThreadOpen) || dockPanel === null) && imagePreviews.length > 0 && <div className="simatu-dock-preview simatu-chat-attachment-preview" aria-label="Selected photos">
              {imagePreviews.map(({ file, url }, index) => <div className="simatu-dock-image" key={file.name + file.lastModified + index}>
                <img src={url} alt={file.name} />
                <button type="button" onClick={() => removeImage(index)} aria-label={'Remove ' + file.name}>×</button>
              </div>)}
            </div>}
            {(chatThreadOpen || (assistantConversationOpen && assistantThreadOpen) || dockPanel === null) && attachmentError && <p className="simatu-chat-attachment-error" role="alert">{attachmentError}</p>}
          </div>}
          {outgoingMessage && <div className="simatu-message-cloud-flight" aria-hidden="true">
            <span className="simatu-message-cloud-flight-text">{outgoingMessage}</span>
            <i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" />
          </div>}
          <div className="simatu-attachment-wrap">
            <button type="button" className="simatu-dock-action simatu-attachment-toggle" aria-label={chatAttachmentOpen ? 'Close attachments' : 'Add attachment'} title={chatAttachmentOpen ? 'Close attachments' : 'Add attachment'} aria-haspopup="menu" aria-expanded={chatAttachmentOpen} onClick={() => setChatAttachmentOpen((open) => !open)}><FaPaperclip aria-hidden="true" /></button>
          </div>
          <textarea ref={messageInputRef} className="simatu-request-input is-chat-input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder={conversationHistoryOpen && chatThreadOpen ? (editingChatMessageId ? 'Edit message...' : 'Message your provider...') : assistantConversationOpen && assistantThreadOpen ? 'Ask me anything about your service...' : assistantConversationOpen ? 'Tell me what service you need...' : discoveryPlaceholder} rows={1} aria-label={conversationHistoryOpen && chatThreadOpen ? 'Message' : 'Let me help you'} />
          {conversationHistoryOpen && chatThreadOpen && editingChatMessageId && <button type="button" className="simatu-dock-action simatu-chat-cancel-edit" onClick={() => { window.dispatchEvent(new CustomEvent('simatu:chat-edit-cancel')); setEditingChatMessageId(null); setDescription(''); }} aria-label="Cancel editing message" title="Cancel edit">×</button>}
          <button type="button" className="simatu-dock-action simatu-send" onClick={submit} disabled={!(description.trim() || images.length || editingChatMessageId)} aria-label={conversationHistoryOpen && chatThreadOpen ? (editingChatMessageId ? 'Save edited message' : 'Send message')  : 'Send message'} title={editingChatMessageId ? 'Save edit' : 'Send'}><FaPaperPlane aria-hidden="true" /></button>
        </div>
      </div>

      {imagePreviews.length > 0 && !(conversationHistoryOpen && chatThreadOpen || assistantConversationOpen) && <div className="simatu-dock-preview" aria-live="polite">
        {imagePreviews.map(({ file, url }, index) => <div className="simatu-dock-image" key={file.name + file.lastModified + index}>
          <img src={url} alt={file.name} />
          <button type="button" onClick={() => removeImage(index)} aria-label={'Remove ' + file.name}>×</button>
        </div>)}
      </div>}
      </DockPanelFooter>

      {moreMenuOpen && createPortal(
        <>
          <button type="button" className="simatu-more-backdrop" aria-label="Close More menu" onClick={() => setMoreMenuOpen(false)} />
          <nav className="simatu-more-menu" aria-label="More navigation">
            <section className="simatu-more-section">
              <h2>Your Services</h2>
              <button type="button" className="simatu-more-link" onClick={() => { setMoreMenuOpen(false); navigate('/saved'); }}><FaBookmark aria-hidden="true" />Saved Services</button>
            </section>
            <section className="simatu-more-section">
              <h2>Your Account</h2>
              <button type="button" className="simatu-more-link" onClick={() => { setMoreMenuOpen(false); navigate('/profile'); }}><FaUser aria-hidden="true" />My Profile</button>
              <button type="button" className="simatu-more-link" onClick={() => { setMoreMenuOpen(false); navigate('/settings'); }}><FaCog aria-hidden="true" />Settings</button>
            </section>
            <section className="simatu-more-section">
              <h2>Safety</h2>
              <button type="button" className="simatu-more-link" onClick={() => { setMoreMenuOpen(false); navigate('/safety-services'); }}><FaShieldAlt aria-hidden="true" />Safety Services</button>
            </section>
            <section className="simatu-more-section">
              <h2>Support</h2>
              <button type="button" className="simatu-more-link" onClick={() => { setMoreMenuOpen(false); navigate('/help'); }}><FaQuestionCircle aria-hidden="true" />Help &amp; Support</button>
              <button type="button" className="simatu-more-link" onClick={() => { setMoreMenuOpen(false); navigate('/contact'); }}><FaComments aria-hidden="true" />Contact Simatu</button>
            </section>
          </nav>
        </>,
        document.body
      )}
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