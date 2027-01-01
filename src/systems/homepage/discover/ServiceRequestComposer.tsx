import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { clientSupabase } from '../../../utils/client-supabase';
import { FaArrowLeft, FaBookmark, FaCalendarAlt, FaCamera, FaChevronLeft, FaChevronRight, FaComments, FaEllipsisH, FaImage, FaPlus, FaPaperPlane, FaPaperclip, FaQuestionCircle, FaRandom, FaThLarge, FaTimes, FaUser, FaCog } from 'react-icons/fa';
import { BsStars } from 'react-icons/bs';
import ConversationPanel from './ConversationPanel';
import { DockPanelHeader, DockPanelBody, DockPanelFooter, DockPanelTabs } from './DockPanelPrimitives';

export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
}

type SavedDiscovery = { id: string; image: string; alt: string; category: string; title: string; objectPosition?: string };
type RecentCategory = { id: string; category: string; title: string; image: string; alt: string };
type CalendarNotification = { id: string; title: string; message: string; createdAt: string; readAt: string | null };
type CalendarEntry = { id: string; type: 'personal_plan' | 'provider_booking'; title: string; description: string; startsAt: string; endsAt: string | null; timezone: string; reminderMinutesBefore: number | null; status: string; sourceBookingId: string | null; providerName: string | null; serviceName: string | null; bookedAt: string | null; createdAt: string; updatedAt: string };

const defaultCalendarTime = () => new Date(Date.now() + 60 * 60 * 1000).toTimeString().slice(0, 5);
const formatCalendarTime = (value: string, timezone: string) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(value));
const calendarDateKey = (value: string, timezone: string) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timezone }).format(new Date(value));
const formatCalendarStatus = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());
const createAssistantConversationTitle = (message: string) => {
  const normalized = message.replace(/\s+/g, ' ').trim().replace(/[.!?]+$/, '');
  if (!normalized) return 'Photo request';
  const title = normalized.charAt(0).toLocaleUpperCase() + normalized.slice(1);
  if (title.length <= 56) return title;
  const wordBoundary = title.lastIndexOf(' ', 55);
  return title.slice(0, wordBoundary > 24 ? wordBoundary : 55).trimEnd() + '…';
};

const toDateKey = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
const formatBookingDate = (date: string) => new Date(date + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });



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
  type AssistantMessage = { id: string; text: string; attachments: Array<{ name: string; url: string }>; createdAt: number };
  type AssistantConversation = { id: string; title: string; preview: string; updatedAt: number; messages: AssistantMessage[] };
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
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => toDateKey(new Date()));
  const [calendarEntries, setCalendarEntries] = useState<CalendarEntry[]>([]);
  const [calendarNotifications, setCalendarNotifications] = useState<CalendarNotification[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarSignedIn, setCalendarSignedIn] = useState(false);
  const [calendarEmail, setCalendarEmail] = useState('');
  const [calendarAuthLoading, setCalendarAuthLoading] = useState(false);
  const [calendarAuthMessage, setCalendarAuthMessage] = useState('');
  const [calendarError, setCalendarError] = useState('');
  const [calendarTitle, setCalendarTitle] = useState('');
  const [calendarDescription, setCalendarDescription] = useState('');
  const [calendarFormDate, setCalendarFormDate] = useState(() => toDateKey(new Date()));
  const [calendarTime, setCalendarTime] = useState(defaultCalendarTime);
  const [calendarReminder, setCalendarReminder] = useState('30');
  const [editingCalendarEntryId, setEditingCalendarEntryId] = useState<string | null>(null);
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
  useEffect(() => () => imagePreviews.forEach(({ url }) => URL.revokeObjectURL(url)), [imagePreviews]);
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
  const calendarDays = useMemo(() => {
    const firstDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay();
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    return [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  }, [calendarMonth]);
  const selectedEntries = calendarEntries.filter((entry) => calendarDateKey(entry.startsAt, entry.timezone) === selectedCalendarDate).sort((a, b) => a.startsAt.localeCompare(b.startsAt));
  const todayCalendarDate = toDateKey(new Date());
  const monthLabel = calendarMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' });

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

  const loadCalendar = React.useCallback(async (sessionToken?: string) => {
    setCalendarLoading(true);
    setCalendarError('');
    try {
      const token = sessionToken || (clientSupabase ? (await clientSupabase.auth.getSession()).data.session?.access_token : undefined);
      if (!token) {
        setCalendarSignedIn(false);
        setCalendarEntries([]);
        setCalendarNotifications([]);
        setCalendarError('');
        return;
      }
      setCalendarSignedIn(true);
      const response = await fetch('/api/calendar', { headers: { Authorization: 'Bearer ' + token } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) {
        if (response.status === 401) setCalendarSignedIn(false);
        throw new Error(payload.error || 'I couldn’t load your calendar.');
      }
      setCalendarEntries(Array.isArray(payload.entries) ? payload.entries : []);
      setCalendarNotifications(Array.isArray(payload.notifications) ? payload.notifications : []);
    } catch (error) {
      setCalendarError(error instanceof Error ? error.message : 'I couldn’t load your calendar.');
    } finally {
      setCalendarLoading(false);
    }
  }, []);

  useEffect(() => {
    if (dockPanel === 'recent') void loadCalendar();
  }, [dockPanel, loadCalendar]);

  useEffect(() => {
    if (!clientSupabase) return;
    const { data: { subscription } } = clientSupabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token && dockPanel === 'recent') void loadCalendar(session.access_token);
      if (!session) {
        setCalendarSignedIn(false);
        setCalendarEntries([]);
        setCalendarNotifications([]);
      }
    });
    return () => subscription.unsubscribe();
  }, [dockPanel, loadCalendar]);

  const sendCalendarSignInLink = async () => {
    const email = calendarEmail.trim().toLowerCase();
    if (!email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setCalendarAuthMessage('Enter a valid email address.');
      return;
    }
    if (!clientSupabase) {
      setCalendarAuthMessage('Client sign-in is not configured in this environment.');
      return;
    }
    setCalendarAuthLoading(true);
    setCalendarAuthMessage('');
    try {
      const { error } = await clientSupabase.auth.signInWithOtp({
        email,
        options: {
          shouldCreateUser: true,
          emailRedirectTo: window.location.origin,
        },
      });
      if (error) throw error;
      setCalendarAuthMessage('Check your email for a secure sign-in link. Open it on this device to access your calendar.');
    } catch (error) {
      setCalendarAuthMessage(error instanceof Error ? error.message : 'I couldn’t send the sign-in link.');
    } finally {
      setCalendarAuthLoading(false);
    }
  };

  const selectCalendarDate = (dateKey: string) => {
    setSelectedCalendarDate(dateKey);
    setCalendarFormDate(dateKey);
    setEditingCalendarEntryId(null);
    setCalendarTitle('');
    setCalendarDescription('');
    setCalendarTime(defaultCalendarTime());
    setCalendarReminder('30');
    setCalendarError('');
  };

  const saveCalendarPlan = async () => {
    if (!calendarTitle.trim()) {
      setCalendarError('Add a name for your plan.');
      return;
    }
    const localStart = new Date(calendarFormDate + 'T' + calendarTime + ':00');
    if (!Number.isFinite(localStart.getTime()) || localStart <= new Date()) {
      setCalendarError('Choose a future date and time.');
      return;
    }
    try {
      const token = clientSupabase ? (await clientSupabase.auth.getSession()).data.session?.access_token : undefined;
      if (!token) throw new Error('Sign in to save a calendar plan.');
      const response = await fetch(editingCalendarEntryId ? '/api/calendar?id=' + encodeURIComponent(editingCalendarEntryId) : '/api/calendar', {
        method: editingCalendarEntryId ? 'PATCH' : 'POST',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({
          title: calendarTitle.trim(),
          description: calendarDescription.trim(),
          startsAt: localStart.toISOString(),
          timezone: Intl.DateTimeFormat().resolvedOptions().timeZone || 'Africa/Johannesburg',
          reminderMinutesBefore: calendarReminder === '' ? null : Number(calendarReminder),
        }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'I couldn’t save this plan.');
      const savedDate = calendarFormDate;
      setEditingCalendarEntryId(null);
      setCalendarTitle('');
      setCalendarDescription('');
      await loadCalendar();
      selectCalendarDate(savedDate);
    } catch (error) {
      setCalendarError(error instanceof Error ? error.message : 'I couldn’t save this plan.');
    }
  };

  const editCalendarPlan = (entry: CalendarEntry) => {
    setEditingCalendarEntryId(entry.id);
    setCalendarTitle(entry.title);
    setCalendarDescription(entry.description || '');
    setCalendarFormDate(toDateKey(new Date(entry.startsAt)));
    setCalendarTime(new Date(entry.startsAt).toTimeString().slice(0, 5));
    setCalendarReminder(entry.reminderMinutesBefore === null ? '' : String(entry.reminderMinutesBefore));
    setCalendarError('');
  };

  const updateCalendarPlanStatus = async (entry: CalendarEntry, status: 'completed' | 'cancelled') => {
    try {
      const token = clientSupabase ? (await clientSupabase.auth.getSession()).data.session?.access_token : undefined;
      if (!token) throw new Error('Sign in to update this plan.');
      const response = await fetch('/api/calendar?id=' + encodeURIComponent(entry.id), {
        method: 'PATCH',
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ status }),
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'I couldn’t update this plan.');
      await loadCalendar();
    } catch (error) {
      setCalendarError(error instanceof Error ? error.message : 'I couldn’t update this plan.');
    }
  };

  const deleteCalendarPlan = async (entry: CalendarEntry) => {
    try {
      const token = clientSupabase ? (await clientSupabase.auth.getSession()).data.session?.access_token : undefined;
      if (!token) throw new Error('Sign in to remove this plan.');
      const response = await fetch('/api/calendar?id=' + encodeURIComponent(entry.id), {
        method: 'DELETE', headers: { Authorization: 'Bearer ' + token },
      });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'I couldn’t remove this plan.');
      await loadCalendar();
    } catch (error) {
      setCalendarError(error instanceof Error ? error.message : 'I couldn’t remove this plan.');
    }
  };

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
      <style>{`
        .simatu-client-dock{position:fixed;z-index:20;left:50%;right:auto;bottom:max(8px,env(safe-area-inset-bottom),var(--simatu-dock-bottom,8px));display:flex;flex-direction:column;width:min(620px,calc(100vw - 24px));max-width:620px;max-height:min(680px,calc(var(--simatu-visible-height,100dvh) - 16px));min-height:0;margin:0;padding:10px;box-sizing:border-box;overflow:hidden;overscroll-behavior:contain;border:1px solid color-mix(in srgb,var(--hp-color-text) 18%,transparent);border-radius:24px;background:linear-gradient(145deg,color-mix(in srgb,var(--hp-color-surface) 76%,transparent),color-mix(in srgb,var(--hp-color-surface) 48%,transparent));-webkit-backdrop-filter:blur(26px) saturate(165%);backdrop-filter:blur(26px) saturate(165%);box-shadow:0 12px 36px rgba(0,0,0,.2),inset 0 1px 0 color-mix(in srgb,var(--hp-color-text) 12%,transparent);color:var(--hp-color-text);transform:translateX(-50%);transition:transform .28s cubic-bezier(.2,.7,.2,1)}.simatu-client-dock.is-scroll-hidden{transform:translate(-50%,calc(100% + 28px));pointer-events:none}.simatu-client-dock.is-expanded{height:min(680px,calc(var(--simatu-visible-height,100dvh) - 16px));min-height:min(680px,calc(var(--simatu-visible-height,100dvh) - 16px));display:flex;flex-direction:column}.simatu-client-dock.is-expanded>.simatu-request-area{position:relative;z-index:40;flex:0 0 auto;margin-top:auto}.simatu-request-area .simatu-chat-composer-shell{position:relative;z-index:41}.simatu-client-dock.is-expanded>.simatu-library-panel,.simatu-client-dock.is-expanded>.simatu-conversations-panel,.simatu-client-dock.is-expanded>.simatu-assistant-panel{flex:1 1 auto;min-height:0}
        .simatu-request-status{display:flex;align-items:center;justify-content:center;gap:8px;width:100%;box-sizing:border-box;margin:0 0 7px;padding:7px 10px;border:0;border-radius:0;background:transparent;color:var(--hp-color-text-muted);text-align:center;font:var(--hp-font-weight-medium) 10px/1.4 var(--hp-font-family)}.simatu-request-status-spinner{width:11px;height:11px;flex:0 0 11px;border:1.5px solid var(--hp-color-border-strong);border-top-color:var(--hp-color-text);border-radius:50%;animation:simatu-request-spin .7s linear infinite}@keyframes simatu-request-spin{to{transform:rotate(360deg)}}.simatu-request-status-dots{display:flex;gap:3px;margin-left:0}.simatu-request-status-dots i{width:3px;height:3px;border-radius:50%;background:currentColor;animation:simatu-request-dot 1s ease-in-out infinite}.simatu-request-status-dots i:nth-child(2){animation-delay:.15s}.simatu-request-status-dots i:nth-child(3){animation-delay:.3s}@keyframes simatu-request-dot{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-2px)}}@media(prefers-reduced-motion:reduce){.simatu-request-status-spinner,.simatu-request-status-dots i{animation:none}}
        .simatu-request-row{position:relative;display:flex;align-items:flex-end;gap:8px;min-height:54px;padding:3px 5px 11px;border:0;border-radius:16px;background:transparent;box-shadow:none;box-sizing:border-box}
        .simatu-request-input{display:block;align-self:flex-end;flex:1 1 0%;flex-shrink:0;min-width:0;height:38px;max-height:min(180px,30dvh);min-height:38px;margin:0;padding:10px 8px!important;box-sizing:border-box;resize:none;overflow-x:hidden;overflow-y:auto;line-height:1.4;border:0;outline:0;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.4 var(--hp-font-family)}
        .simatu-request-row.is-chat-composer{position:relative;width:100%;margin-inline:0;height:auto;min-height:54px;flex:0 0 auto;padding:0;overflow:visible;box-sizing:border-box}
         .simatu-chat-composer-shell{position:relative;display:grid;grid-template-columns:38px minmax(0,1fr) 36px;grid-template-rows:auto;align-items:center;column-gap:3px;row-gap:2px;width:100%;min-width:0;min-height:50px;padding:4px;box-sizing:border-box;border:1px solid color-mix(in srgb,var(--hp-color-text) 15%,transparent);border-radius:18px;background:linear-gradient(145deg,color-mix(in srgb,var(--hp-color-surface) 78%,transparent),color-mix(in srgb,var(--hp-color-surface) 52%,transparent));-webkit-backdrop-filter:blur(20px) saturate(155%);backdrop-filter:blur(20px) saturate(155%);box-shadow:0 8px 22px rgba(0,0,0,.16),inset 0 1px 0 color-mix(in srgb,var(--hp-color-text) 12%,transparent)}
          .simatu-chat-composer-shell.is-composing{grid-template-rows:auto 38px}
          .simatu-chat-composer-shell .simatu-attachment-wrap{display:flex;align-items:center;justify-content:center;grid-column:1;grid-row:1;flex:0 0 38px;width:38px}
          .simatu-chat-composer-shell .simatu-dock-action{flex:0 0 36px;width:36px;height:38px}
          .simatu-chat-composer-shell .simatu-request-input.is-chat-input{position:static;display:block;grid-column:2;grid-row:1;flex:1 1 auto;width:100%;min-width:0;height:38px;min-height:38px;max-height:var(--simatu-chat-input-max-height,120px);margin:0;padding:9px 3px!important;overflow-x:hidden;overflow-y:auto;scrollbar-width:none;-ms-overflow-style:none;-webkit-mask-image:none;mask-image:none}
          .simatu-chat-composer-shell.is-composing .simatu-request-input.is-chat-input{grid-column:1/-1;grid-row:1;height:auto;min-height:38px}
          .simatu-chat-composer-shell .simatu-request-input.is-chat-input::-webkit-scrollbar{display:none}
          .simatu-chat-composer-shell .simatu-attachment-wrap{grid-row:1}
          .simatu-chat-composer-shell.is-composing .simatu-attachment-wrap{grid-column:1;grid-row:2}
          .simatu-chat-composer-shell .simatu-chat-cancel-edit{grid-column:2;grid-row:2;justify-self:end}
          .simatu-chat-composer-shell .simatu-send{grid-column:3;grid-row:1}
          .simatu-chat-composer-shell.is-composing .simatu-send{grid-column:3;grid-row:2}
          .simatu-message-cloud-flight{position:absolute;z-index:5;inset:3px;display:flex;align-items:center;justify-content:center;overflow:visible;border-radius:13px;background:var(--hp-color-surface);pointer-events:none;animation:simatu-message-cloud-flight .76s cubic-bezier(.2,.72,.25,1) forwards}
          .simatu-message-cloud-flight-text{position:relative;z-index:2;max-width:82%;overflow:hidden;color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1.35 var(--hp-font-family);text-overflow:ellipsis;white-space:nowrap;animation:simatu-message-cloud-text .76s ease-out forwards}
          .simatu-message-cloud-particle{position:absolute;z-index:1;width:20px;height:14px;border-radius:50%;background:color-mix(in srgb,var(--hp-color-text) 32%,transparent);filter:blur(7px);opacity:0;animation:simatu-message-cloud-particle .76s ease-out forwards}
          .simatu-message-cloud-particle:nth-of-type(2){--cloud-x:-44px;--cloud-y:-27px;left:40%;top:48%;animation-delay:0ms}
          .simatu-message-cloud-particle:nth-of-type(3){--cloud-x:42px;--cloud-y:-32px;left:56%;top:50%;animation-delay:35ms}
          .simatu-message-cloud-particle:nth-of-type(4){--cloud-x:-72px;--cloud-y:5px;left:45%;top:48%;animation-delay:55ms}
          .simatu-message-cloud-particle:nth-of-type(5){--cloud-x:70px;--cloud-y:8px;left:52%;top:48%;animation-delay:25ms}
          .simatu-message-cloud-particle:nth-of-type(6){--cloud-x:-18px;--cloud-y:-45px;left:50%;top:48%;animation-delay:70ms}
          .simatu-message-cloud-particle:nth-of-type(7){--cloud-x:20px;--cloud-y:35px;left:48%;top:48%;animation-delay:45ms}
          @keyframes simatu-message-cloud-flight{0%{opacity:0;transform:translateY(5px) scale(.98)}12%{opacity:1}55%{opacity:1}100%{opacity:0;transform:translateY(-28px) scale(1.04)}}
          @keyframes simatu-message-cloud-text{0%{opacity:0;transform:translateY(5px);filter:blur(0)}15%{opacity:1}48%{opacity:.9;transform:translateY(-10px)}100%{opacity:0;transform:translateY(-34px);filter:blur(5px)}}
          @keyframes simatu-message-cloud-particle{0%{opacity:0;transform:translate(0,8px) scale(.55)}25%{opacity:.7}100%{opacity:0;transform:translate(var(--cloud-x,0),var(--cloud-y,-35px)) scale(2.2)}}
          @media(prefers-reduced-motion:reduce){.simatu-message-cloud-flight,.simatu-message-cloud-flight-text,.simatu-message-cloud-particle{animation-duration:.12s}}
          .simatu-chat-composer-shell .simatu-dock-action:focus-visible{outline-offset:-2px}
        .simatu-request-input::placeholder{color:var(--hp-color-text-muted);opacity:.9}
        .simatu-ask-ai-icon{position:absolute;left:14px;bottom:22px;z-index:2;display:grid;place-items:center;width:16px;height:16px;color:var(--hp-color-text-muted);font-size:15px;pointer-events:none}.simatu-ask-ai-icon-layer{position:absolute;display:grid;place-items:center;inset:0;opacity:0;transform:scale(.78) rotate(-12deg);transition:opacity .28s ease,transform .38s cubic-bezier(.2,.8,.2,1)}.simatu-ask-ai-icon-layer.is-visible{opacity:1;transform:scale(1) rotate(0)}.simatu-ask-ai-icon.is-processing .simatu-ask-ai-icon-layer.is-visible{animation:simatu-stars-breathe 1.05s ease-in-out infinite alternate}@keyframes simatu-stars-breathe{from{transform:scale(.92) rotate(-8deg)}to{transform:scale(1.12) rotate(8deg)}}@media(prefers-reduced-motion:reduce){.simatu-ask-ai-icon-layer{transition:none;transform:none}.simatu-ask-ai-icon.is-processing .simatu-ask-ai-icon-layer.is-visible{animation:none}}
        .simatu-request-row:not(.is-chat-composer)>.simatu-request-input{padding-left:34px!important}.simatu-request-row.is-chat-composer>.simatu-ask-ai-icon{left:31px}
        .simatu-request-input:focus-visible{outline:none}
        .simatu-dock-action{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text-muted);font-size:17px;cursor:pointer;transition:color .16s ease}
        .simatu-dock-action:hover:not(:disabled),.simatu-dock-action:active:not(:disabled){background:transparent;color:var(--hp-color-text-muted);transform:none}
        .simatu-dock-action[aria-expanded='true'],.simatu-dock-action.is-active{color:#fff}
        .simatu-dock-action.simatu-send:not(:disabled){color:#fff}
        .simatu-dock-action:focus-visible,.simatu-nav-button:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:2px}
        .simatu-attachment-wrap{flex:0 0 40px}
        .simatu-attachment-toggle{background:transparent!important;border:0!important;box-shadow:none!important;transition:color .16s ease!important}
        .simatu-attachment-toggle:hover,.simatu-attachment-toggle:active{background:transparent!important;transform:none!important}
                .simatu-attachment-toggle svg{transition:transform .24s ease}
        .simatu-attachment-expansion{height:0;min-height:0;overflow:hidden;opacity:0;transition:opacity .18s ease;pointer-events:none}.simatu-client-dock.is-expanded>.simatu-attachment-expansion{display:flex;flex:1 1 0%;min-height:0;flex-direction:column}
        .simatu-attachment-expansion.is-open{opacity:1;pointer-events:auto}
        .simatu-attachment-expansion.is-floating-attachments{position:fixed!important;left:50%;right:auto;bottom:calc(var(--simatu-dock-bottom,8px) + 122px);width:min(560px,calc(100vw - 48px));z-index:25;height:auto!important;max-height:min(240px,calc(var(--simatu-visible-height,100dvh) - 180px));overflow:visible;transform:translateX(-50%);pointer-events:none}
        .simatu-attachment-expansion.is-floating-attachments .simatu-attachment-expansion-inner{height:auto!important;min-height:0;max-height:inherit;overflow:visible}
        .simatu-attachment-expansion.is-floating-attachments.is-open{pointer-events:auto}
        .simatu-client-dock:has(.simatu-attachment-expansion.is-floating-attachments){overflow:visible}.simatu-client-dock:has(.simatu-chat-attachment-slot .simatu-chat-attachment-menu){overflow:visible}
        .simatu-request-area.is-hidden{display:none}
        .simatu-request-area.is-dock-panel{min-height:0;flex:0 0 auto;margin-top:auto}.simatu-client-dock.is-expanded>.simatu-client-nav{margin:0}.simatu-client-dock.is-expanded:has(.simatu-library-panel[aria-label="Calendar"])>.simatu-client-nav{margin-top:0}
        .simatu-request-area.is-panel-reserved{visibility:hidden;pointer-events:none}
        .simatu-attachment-expansion-inner{display:flex;flex:1 1 auto;flex-direction:column;height:auto;min-height:0;overflow-y:hidden;overscroll-behavior:contain}
        .simatu-attachment-expansion-inner{touch-action:pan-y}
        .simatu-attachment-menu{position:relative;z-index:7;display:flex;align-items:center;gap:8px;padding:0 5px}
        .simatu-chat-attachment-slot{position:absolute;z-index:60;left:0;right:0;bottom:calc(100% + 9px);display:flex;flex-direction:column;align-items:flex-start;min-height:0;pointer-events:none}
        .simatu-request-area{position:relative;z-index:50}.simatu-chat-attachment-slot .simatu-attachment-menu{position:relative;z-index:61;width:max-content;max-width:100%;isolation:isolate;pointer-events:auto}.simatu-request-row.is-chat-composer .simatu-request-input.is-chat-input{position:relative;z-index:1}.simatu-request-row.is-chat-composer .simatu-attachment-wrap,.simatu-request-row.is-chat-composer .simatu-send{position:relative;z-index:9}
        .simatu-chat-attachment-preview{display:flex;flex-wrap:wrap;gap:9px;overflow:visible;padding:10px 8px 9px}
        .simatu-chat-attachment-preview .simatu-dock-image{position:relative;flex:0 0 64px;width:64px;height:64px;overflow:visible}
        .simatu-chat-attachment-preview .simatu-dock-image img{width:100%;height:100%;object-fit:cover;border-radius:9px}
        .simatu-chat-attachment-preview .simatu-dock-image button{position:absolute;z-index:2;top:-8px;right:-8px;display:grid;place-items:center;width:22px;height:22px;padding:0;border:2px solid var(--hp-color-surface);border-radius:50%;background:var(--hp-color-text);color:var(--hp-color-background);font-size:14px;line-height:1;box-shadow:0 2px 7px rgba(0,0,0,.28);cursor:pointer}
        .simatu-chat-attachment-error{margin:0;padding:0 5px 5px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-attachment-option{display:flex;align-items:center;justify-content:center;gap:9px;flex:1;min-width:0;min-height:48px;padding:0 10px;border:1px solid color-mix(in srgb,var(--hp-color-text) 9%,transparent);border-radius:12px;background-color:var(--hp-color-surface)!important;background-image:none;color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1.2 var(--hp-font-family);box-shadow:0 5px 14px rgba(0,0,0,.16),0 1px 3px rgba(0,0,0,.12);transform:translateY(-1px);cursor:pointer;transition:background-color .18s ease,box-shadow .18s ease,transform .18s ease}
        .simatu-attachment-option:hover{background-color:var(--hp-color-surface)!important;box-shadow:0 7px 17px rgba(0,0,0,.2),0 2px 4px rgba(0,0,0,.12);transform:translateY(-2px)}
        .simatu-attachment-option:active{transform:translateY(0);box-shadow:0 2px 6px rgba(0,0,0,.14)}
        .simatu-attachment-option svg{width:17px;height:17px;flex:0 0 auto;color:var(--hp-color-text-muted)}
        .simatu-attachment-expansion.is-open .simatu-attachment-menu{padding-top:4px;padding-bottom:7px}
        .simatu-attachment-expansion.is-open .simatu-attachment-menu{width:max-content;max-width:100%;justify-content:flex-start;gap:8px}
        .simatu-attachment-expansion.is-open .simatu-attachment-option{flex:0 0 auto;width:auto;min-width:0;padding-inline:14px;white-space:nowrap}
        .simatu-send{flex-basis:32px;width:32px;height:38px;border-radius:0;background:transparent;color:#fff;box-shadow:none}
        .simatu-send:hover:not(:disabled),.simatu-send:active:not(:disabled){background:transparent;color:#fff;opacity:1;transform:none}
        .simatu-dock-preview{display:flex;align-items:center;flex-wrap:wrap;gap:7px;padding:8px 8px 0}
        .simatu-dock-image{position:relative;width:42px;height:42px;overflow:hidden;border-radius:9px;background:var(--hp-color-background)}
        .simatu-dock-image img{display:block;width:100%;height:100%;object-fit:cover}
        .simatu-dock-image button{position:absolute;top:2px;right:2px;display:grid;place-items:center;width:17px;height:17px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.76);color:#fff;font-size:10px;cursor:pointer}
                .simatu-assistant-back,.simatu-assistant-new{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}.simatu-assistant-back:hover,.simatu-assistant-new:hover{background:var(--hp-color-background)}.simatu-assistant-history{display:grid;gap:2px;min-width:0}.simatu-assistant-history-item{display:grid;grid-template-columns:36px minmax(0,1fr) auto;align-items:center;gap:9px;width:100%;min-width:0;padding:10px 7px;border:0;border-radius:12px;background:transparent;color:var(--hp-color-text);text-align:left;cursor:pointer}.simatu-assistant-history-item:hover{background:var(--hp-color-background)}.simatu-assistant-history-icon{display:grid;place-items:center;width:34px;height:34px;border-radius:50%;background:var(--hp-color-background);font-size:17px}.simatu-assistant-history-copy{display:grid;gap:4px;min-width:0}.simatu-assistant-history-copy strong,.simatu-assistant-history-copy span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}.simatu-assistant-history-copy strong{font:var(--hp-font-weight-semibold) 10px/1.3 var(--hp-font-family)}.simatu-assistant-history-copy span,.simatu-assistant-history-item time{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}.simatu-assistant-panel{display:flex;flex:1 1 0%;flex-direction:column;gap:8px;width:100%;height:auto;max-height:none;min-width:0;min-height:0;padding:4px 2px 8px;box-sizing:border-box;color:var(--hp-color-text);font-family:var(--hp-font-family)}
        .simatu-assistant-panel{position:relative;display:flex;flex:1 1 0%;height:auto;max-height:none;min-height:0;overflow:hidden}
        .simatu-assistant-panel.is-thread-view{animation:simatu-assistant-thread-enter .28s cubic-bezier(.22,.61,.36,1) both}
        .simatu-assistant-panel.is-list-view.is-returning{animation:simatu-assistant-list-enter .28s cubic-bezier(.22,.61,.36,1) both}
        @keyframes simatu-assistant-thread-enter{from{transform:translate3d(100%,0,0)}to{transform:translate3d(0,0,0)}}
        @keyframes simatu-assistant-list-enter{from{transform:translate3d(-100%,0,0)}to{transform:translate3d(0,0,0)}}
        @media(prefers-reduced-motion:reduce){.simatu-assistant-panel{animation:none!important}}
.simatu-assistant-heading{width:100%;box-sizing:border-box}.simatu-assistant-heading .simatu-conversation-options{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;margin-left:auto;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}.simatu-assistant-heading .simatu-conversation-options:hover{background:var(--hp-color-background)}
        .simatu-assistant-panel>.simatu-conversations-heading{flex:0 0 auto}
        .simatu-assistant-preview-label{margin-left:auto;padding:4px 8px;border:1px solid var(--hp-color-border);border-radius:999px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 8px/1 var(--hp-font-family)}
        .simatu-assistant-messages{display:flex;flex:0 0 auto;flex-direction:column;align-items:flex-end;gap:9px;min-height:0;overflow:visible;padding:12px 5px 76px}
        .simatu-assistant-intro{align-self:stretch;max-width:none;margin:auto 0;padding:12px 8px;border:0;border-radius:0;background:transparent;color:var(--hp-color-text-muted);text-align:center;font:var(--hp-font-weight-regular) 10px/1.5 var(--hp-font-family)}
        .simatu-assistant-message{display:grid;gap:5px;max-width:86%;padding:9px 11px;border-radius:13px;border-bottom-right-radius:4px;background:var(--hp-color-text);color:var(--hp-color-background);font:var(--hp-font-weight-regular) 10px/1.45 var(--hp-font-family);overflow-wrap:anywhere}
        .simatu-assistant-message p{margin:0;white-space:pre-wrap}
        .simatu-assistant-message time{justify-self:end;font-size:8px;opacity:.7}
        .simatu-assistant-message-media{display:grid;grid-template-columns:repeat(auto-fit,minmax(90px,1fr));gap:5px}
        .simatu-assistant-message-media figure{min-width:0;margin:0}
        .simatu-assistant-message-media img{display:block;width:100%;max-height:150px;aspect-ratio:1/1;object-fit:cover;border-radius:7px}
        .simatu-assistant-message-media figcaption{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font-size:8px;opacity:.75}
        .simatu-assistant-unavailable{flex:0 0 auto;align-self:stretch;margin:8px 0;padding:8px 10px;border:0;border-radius:0;background:transparent;color:var(--hp-color-text-muted);text-align:center;font:var(--hp-font-weight-regular) 9px/1.4 var(--hp-font-family)}
        .simatu-library-panel{display:flex;flex:1 1 auto;flex-direction:column;gap:8px;min-height:0;max-height:none;overflow:hidden;padding:4px 2px 8px}.simatu-saved-body{padding-top:0}.simatu-calendar-body{display:flex;flex-direction:column;padding-top:0}
        .simatu-library-heading{display:flex;align-items:center;gap:8px;margin:0 4px 9px;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) var(--hp-font-size-sm)/1.3 var(--hp-font-family)}
        .simatu-library-heading svg{flex:0 0 auto;font-size:14px;color:var(--hp-color-text-muted)}
        .simatu-library-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
        .simatu-library-panel[aria-label="Calendar"]{display:flex;flex:1 1 auto;flex-direction:column;gap:8px;min-height:0;max-height:none;overflow:hidden;padding:4px 2px 8px}.simatu-calendar-heading{display:flex;align-items:center;gap:4px;min-height:42px;padding:2px 4px 9px;border-bottom:1px solid var(--hp-color-border)}.simatu-calendar-heading h2{margin:0;font:var(--hp-font-weight-semibold) 11px/1.3 var(--hp-font-family)}.simatu-calendar-heading .simatu-conversations-heading-icon{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;color:var(--hp-color-text);font-size:15px}.simatu-calendar-heading .simatu-conversation-options{display:grid;place-items:center;flex:0 0 32px;width:32px;height:32px;margin-left:auto;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);cursor:pointer}.simatu-calendar-heading .simatu-conversation-options:hover{background:var(--hp-color-background)}
        
        .simatu-calendar-group{display:grid;gap:8px;min-width:0}
        .simatu-calendar-month{display:grid;grid-template-columns:36px minmax(0,1fr) 36px;align-items:center;gap:8px}
        .simatu-calendar-month .simatu-calendar-month-nav{display:grid;place-items:center;flex:0 0 36px;width:36px;height:36px;min-height:36px;padding:0;border:1px solid var(--hp-color-border);border-radius:50%;background:transparent;color:var(--hp-color-text);font-size:13px;line-height:1;text-align:center;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .simatu-calendar-month .simatu-calendar-month-nav:focus-visible,.simatu-calendar-day:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:2px}
        .simatu-calendar-month .simatu-calendar-month-nav:active{transform:scale(.96)}
        .simatu-calendar-month .simatu-activity-group-heading{justify-self:center;margin:0;text-align:center}
        .simatu-calendar-grid{width:100%;table-layout:fixed;border-collapse:collapse;text-align:center}
        .simatu-calendar-grid th,.simatu-calendar-grid td{width:14.285%;padding:3px 0;text-align:center;vertical-align:middle}
        .simatu-calendar-grid th{height:24px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 10px/1.2 var(--hp-font-family);text-align:center}
        .simatu-calendar-grid td{height:40px}
        .simatu-calendar-grid td .simatu-calendar-day{position:relative;display:grid;place-items:center;box-sizing:border-box;width:36px;height:36px;min-width:36px;min-height:36px;margin:0 auto;padding:0;border:1px solid transparent;border-radius:50%;background:transparent;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 11px/1 var(--hp-font-family);font-variant-numeric:tabular-nums;text-align:center;line-height:1;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .simatu-calendar-grid td .simatu-calendar-day[aria-pressed=true]{border-color:var(--hp-color-text);background:var(--hp-color-text);color:var(--hp-color-background)}
        .simatu-calendar-grid td .simatu-calendar-day.is-booked:not([aria-pressed=true])::after{position:absolute;bottom:4px;left:50%;width:3px;height:3px;border-radius:50%;background:currentColor;content:"";transform:translateX(-50%)}
        .simatu-calendar-grid td .simatu-calendar-day-disabled{opacity:.28;cursor:not-allowed}
        .simatu-calendar-editor{display:grid;gap:8px}
        .simatu-calendar-auth{display:grid;gap:8px}
        .simatu-calendar-auth input{width:100%;min-width:0;box-sizing:border-box;padding:10px 11px;border:1px solid var(--hp-color-border);border-radius:10px;background:var(--hp-color-background);color:var(--hp-color-text);font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.4 var(--hp-font-family)}
        .simatu-calendar-auth button{min-height:38px;padding:8px 12px;border:1px solid var(--hp-color-border);border-radius:10px;background:var(--hp-color-text);color:var(--hp-color-background);font:var(--hp-font-weight-medium) var(--hp-font-size-xs)/1.2 var(--hp-font-family);cursor:pointer}
        .simatu-calendar-auth button:disabled{opacity:.55;cursor:wait}
        .simatu-calendar-editor input,.simatu-calendar-editor textarea,.simatu-calendar-editor select{width:100%;min-width:0;box-sizing:border-box;padding:10px 11px;border:1px solid var(--hp-color-border);border-radius:10px;background:var(--hp-color-background);color:var(--hp-color-text);font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.4 var(--hp-font-family)}
        .simatu-calendar-editor-row{display:grid;grid-template-columns:1fr 1fr;gap:8px}
        .simatu-calendar-editor-actions,.simatu-calendar-actions{display:flex;flex-wrap:wrap;gap:8px}
        .simatu-calendar-editor-actions button,.simatu-calendar-actions button{padding:7px 10px;border:1px solid var(--hp-color-border);border-radius:9px;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-medium) 10px/1.2 var(--hp-font-family);cursor:pointer}
        .simatu-calendar-notification{display:grid;gap:4px;padding:8px;border-radius:10px;background:var(--hp-color-background)}
        .simatu-library-panel[aria-label="Calendar"] .simatu-activity-group{display:grid;gap:8px}
        .simatu-library-panel[aria-label="Calendar"] .simatu-activity-list{gap:8px}
        .simatu-activity-filters{gap:8px;padding:0 4px}
        .simatu-activity-group{margin:0;padding:0;border:0}
        .simatu-activity-group-heading{margin:0 4px 8px}
        .simatu-activity-list{gap:8px}
        .simatu-library-item{display:flex;align-items:center;gap:8px;min-width:0;min-height:54px;padding:5px;border:0;border-radius:12px;background:var(--hp-color-background);color:var(--hp-color-text);text-align:left;font:var(--hp-font-weight-medium) var(--hp-font-size-xs)/1.25 var(--hp-font-family);cursor:pointer}
        .simatu-library-item:hover{filter:brightness(1.06)}
        .simatu-library-item img{width:42px;height:42px;flex:0 0 42px;object-fit:cover;border-radius:8px}
        .simatu-library-item span{min-width:0;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
        .simatu-library-empty{align-self:stretch;margin:auto 0;padding:12px 8px;border:0;border-radius:0;background:transparent;color:var(--hp-color-text-muted);text-align:center;font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.5 var(--hp-font-family)}
        .simatu-saved-body:has(>.simatu-library-empty){display:flex;align-items:center;justify-content:center}.simatu-saved-body>.simatu-library-empty{width:100%;margin:0}
        .simatu-assistant-body:has(>.simatu-assistant-intro){display:flex;align-items:center;justify-content:center}.simatu-assistant-body>.simatu-assistant-intro{width:100%;box-sizing:border-box;margin:0}
        .simatu-assistant-messages:has(>.simatu-assistant-intro){flex:1 1 auto;min-height:100%;justify-content:center;align-items:center}.simatu-assistant-messages:has(>.simatu-assistant-intro)>.simatu-assistant-intro,.simatu-assistant-messages:has(>.simatu-assistant-intro)>.simatu-assistant-unavailable{width:100%;box-sizing:border-box;margin:0}
        .simatu-calendar-ai-hint{display:flex;flex:1 1 auto;align-items:center;justify-content:center;box-sizing:border-box;width:100%;margin:0;text-align:center}

        .simatu-activity-filters{display:flex;gap:6px;overflow-x:auto;padding:1px 4px 9px;scrollbar-width:none}
        .simatu-activity-filters::-webkit-scrollbar{display:none}
        .simatu-activity-filter{flex:0 0 auto;min-height:30px;padding:0 11px;border:1px solid var(--hp-color-border);border-radius:999px;background:transparent;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 11px/1 var(--hp-font-family);cursor:pointer}
        .simatu-activity-filter[aria-pressed=true]{border-color:var(--hp-color-text);background:var(--hp-color-text);color:var(--hp-color-background)}
        .simatu-activity-group{margin:0;padding:0;border:0}
        .simatu-activity-group-heading{display:flex;align-items:center;gap:8px;margin:0 4px 8px;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) var(--hp-font-size-xs)/1.3 var(--hp-font-family)}
        .simatu-activity-group-heading svg{font-size:13px;color:var(--hp-color-text-muted)}
        .simatu-activity-view-all{margin:0 4px;padding:5px 0;border:0;background:transparent;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 10px/1 var(--hp-font-family);cursor:pointer}
        .simatu-activity-group-top{display:flex;align-items:center;justify-content:space-between;gap:8px}
        .simatu-activity-list{display:grid;gap:5px}
        .simatu-activity-item{display:flex;align-items:flex-start;gap:10px;width:100%;min-width:0;padding:8px 7px;border:0;border-radius:12px;background:var(--hp-color-background);color:var(--hp-color-text);text-align:left;font-family:var(--hp-font-family)}
        .simatu-activity-item:hover{filter:brightness(1.06)}
        .simatu-activity-icon{display:grid;place-items:center;flex:0 0 34px;width:34px;height:34px;border-radius:11px;background:var(--hp-color-background);color:var(--hp-color-text-muted);font-size:14px}
        .simatu-activity-copy{display:grid;gap:3px;flex:1;min-width:0}
        .simatu-activity-title{overflow:hidden;text-overflow:ellipsis;white-space:nowrap;font:var(--hp-font-weight-semibold) var(--hp-font-size-xs)/1.3 var(--hp-font-family)}
        .simatu-activity-detail{color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 10px/1.35 var(--hp-font-family)}
        .simatu-activity-meta{display:flex;align-items:center;justify-content:space-between;gap:8px;margin-top:2px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) 9px/1.3 var(--hp-font-family)}
        .simatu-activity-status{color:var(--hp-color-text);font-weight:var(--hp-font-weight-medium)}

        .simatu-thinking-stars{position:relative;display:inline-flex;align-items:center;justify-content:center;flex:0 0 30px;width:30px;height:30px;vertical-align:middle;color:inherit}
        .simatu-thinking-stars svg{display:block;width:1em;height:1em;color:currentColor;fill:currentColor}
        .simatu-smart-chat-nav{color:var(--hp-color-text)}
         .simatu-client-nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:center;width:100%;min-height:54px;margin:auto auto 0;padding:5px 5px 0;border-top:0;background:transparent}
        .simatu-nav-button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;justify-self:center;width:100%;height:46px;padding:0;border:0;border-radius:14px;background:transparent;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 10px/1 var(--hp-font-family);cursor:pointer;-webkit-tap-highlight-color:transparent;transition:color .16s ease}
        .simatu-nav-button svg{font-size:17px}
        .simatu-more-backdrop{position:fixed;inset:0;z-index:21;border:0;background:transparent;cursor:default}
        .simatu-more-menu{position:fixed;z-index:30;left:50%;bottom:calc(max(8px,env(safe-area-inset-bottom),var(--simatu-dock-bottom,8px)) + 76px);width:min(620px,calc(100vw - 24px));max-height:min(70dvh,560px);overflow-y:auto;box-sizing:border-box;padding:12px;border:1px solid var(--hp-color-border-strong);border-radius:20px;background:var(--hp-color-surface);color:var(--hp-color-text);box-shadow:0 16px 42px rgba(0,0,0,.32);transform:translateX(-50%);animation:simatu-more-rise .22s cubic-bezier(.16,1,.3,1) both}
        .simatu-more-heading{display:flex;align-items:center;justify-content:space-between;padding:2px 6px 9px;border-bottom:1px solid var(--hp-color-border);font:var(--hp-font-weight-semibold) 12px/1.3 var(--hp-font-family)}.simatu-more-close{display:grid;place-items:center;width:30px;height:30px;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text-muted);font-size:13px;cursor:pointer}.simatu-more-close:hover{background:var(--hp-color-background);color:var(--hp-color-text)}.simatu-more-section{display:grid;gap:4px;padding:4px 0 9px}.simatu-more-section+.simatu-more-section{border-top:1px solid var(--hp-color-border);padding-top:10px}.simatu-more-section h2{margin:0 7px 4px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-semibold) 9px/1.3 var(--hp-font-family);letter-spacing:.07em;text-transform:uppercase}.simatu-more-link{display:flex;align-items:center;gap:12px;width:100%;min-height:44px;padding:8px 10px;border:0;border-radius:11px;background:transparent;color:var(--hp-color-text);text-align:left;font:var(--hp-font-weight-medium) 11px/1.3 var(--hp-font-family);cursor:pointer}.simatu-more-link:hover,.simatu-more-link:focus-visible{background:var(--hp-color-background)}.simatu-more-link svg{width:16px;color:var(--hp-color-text-muted)}
        @keyframes simatu-more-rise{from{opacity:0;transform:translate(-50%,10px)}to{opacity:1;transform:translate(-50%,0)}}
        @media(prefers-reduced-motion:reduce){.simatu-more-menu{animation:none}}
        .simatu-nav-button:hover,.simatu-nav-button:active{background:transparent;color:var(--hp-color-text-muted);transform:none}.simatu-nav-button[aria-expanded='true'],.simatu-nav-button.is-active{color:#fff}
        
        @media(max-width:640px){.simatu-client-dock{width:calc(100% - 20px);padding:8px;border-radius:21px}.simatu-request-row{min-height:50px;gap:4px;padding:2px 3px 10px}.simatu-request-row.is-chat-composer{width:100%;height:auto;min-height:50px;flex-basis:auto}.simatu-chat-composer-shell{min-height:46px;padding:3px;grid-template-columns:34px minmax(0,1fr) 34px}.simatu-chat-composer-shell .simatu-attachment-wrap{flex-basis:34px;width:34px}.simatu-chat-composer-shell .simatu-dock-action{flex-basis:34px;width:34px;height:36px}.simatu-dock-action{flex-basis:38px;width:38px;height:38px}.simatu-attachment-wrap{flex-basis:38px}.simatu-client-nav{min-height:52px;margin:auto auto 0;padding-top:4px}.simatu-nav-button{width:44px;height:44px}}
        @media(prefers-reduced-motion:reduce){.simatu-dock-action,.simatu-nav-button,.simatu-attachment-expansion,.simatu-library-expansion{transition:none;transform:none}}
      `}</style>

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
          {assistantConversationOpen && <section
            className={`simatu-assistant-panel ${assistantThreadOpen ? "is-thread-view" : "is-list-view"} ${assistantThreadOpen ? "is-thread-open" : assistantReturningToList ? "is-returning" : ""}`}
            aria-label="Smart Chat"
            onAnimationEnd={(event) => { if (event.target === event.currentTarget && !assistantThreadOpen) setAssistantReturningToList(false); }}
          >
            {assistantThreadOpen ? <>
              <DockPanelHeader title={activeAssistantConversation?.title || "Smart Chat"} leading={<button type="button" className="simatu-dock-panel-header-back" aria-label="Back to Smart Chat conversations" title="Back to conversations" onClick={() => { setAssistantReturningToList(true); setAssistantThreadOpen(false); setDescription(""); setImages([]); setChatAttachmentOpen(false); setAttachmentError(""); }}><FaArrowLeft aria-hidden="true" /></button>} />
              <DockPanelBody className="simatu-assistant-body">
                <div className="simatu-assistant-messages" role="log" aria-label="Your conversation with me">
                  {assistantMessages.length === 0 && <p className="simatu-assistant-intro">Tell me what service you need. You can describe the style, timing, location and budget, and attach reference photos.</p>}
                  {assistantMessages.map((message) => <article className="simatu-assistant-message" key={message.id}>
                    {message.text && <p>{message.text}</p>}
                    {message.attachments.length > 0 && <div className="simatu-assistant-message-media">{message.attachments.map((attachment) => <figure key={attachment.url}><img src={attachment.url} alt={attachment.name} /><figcaption>{attachment.name}</figcaption></figure>)}</div>}
                    <time>{new Date(message.createdAt).toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' })}</time>
                  </article>)}
                  <p className="simatu-assistant-unavailable" role="status">I can keep your messages visible in this session, but I can't analyse your request or look for service providers just yet.</p>
                </div>
              </DockPanelBody>
            </> : <>
              <DockPanelHeader icon={<span className="simatu-thinking-stars" aria-hidden="true"><BsStars /></span>} title="Smart Chat" />
              <DockPanelBody className="simatu-assistant-body">
                {assistantConversations.length ? <div className="simatu-assistant-history" aria-label="Your conversations with me">
                  {assistantConversations.map((conversation) => <button type="button" className="simatu-assistant-history-item" key={conversation.id} onClick={() => { setActiveAssistantConversationId(conversation.id); setAssistantThreadOpen(true); setDescription(''); setImages([]); }}>
                    <span className="simatu-assistant-history-icon" aria-hidden="true"><span className="simatu-thinking-stars" aria-hidden="true"><BsStars /></span></span>
                    <span className="simatu-assistant-history-copy"><strong>{conversation.title}</strong><span>{conversation.preview}</span></span>
                    <time>{new Date(conversation.updatedAt).toLocaleDateString(undefined, { day: 'numeric', month: 'short' })}</time>
                  </button>)}
                </div> : <p className="simatu-assistant-intro">Your conversations with me will appear here. Start by telling me which service you need.</p>}
              </DockPanelBody>
            </>}
          </section>}
          {dockPanel === 'recent' && <section className="simatu-library-panel" aria-label="Calendar">
            <DockPanelHeader icon={<FaCalendarAlt />} title="Calendar" />
            <DockPanelBody className="simatu-calendar-body">
            <section className="simatu-calendar-group" aria-label="Monthly calendar">
              <div className="simatu-calendar-month">
                <button type="button" className="simatu-calendar-month-nav" aria-label="Previous month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() - 1, 1))}><FaChevronLeft aria-hidden="true" /></button>
                <h3 className="simatu-activity-group-heading">{monthLabel}</h3>
                <button type="button" className="simatu-calendar-month-nav" aria-label="Next month" onClick={() => setCalendarMonth((month) => new Date(month.getFullYear(), month.getMonth() + 1, 1))}><FaChevronRight aria-hidden="true" /></button>
              </div>
              <table className="simatu-calendar-grid" aria-label={monthLabel + ' appointments'}>
                <thead><tr>{['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'].map((day) => <th key={day} scope="col">{day}</th>)}</tr></thead>
                <tbody>{Array.from({ length: Math.ceil(calendarDays.length / 7) }, (_, week) => <tr key={week}>{Array.from({ length: 7 }, (_, weekday) => {
                  const day = calendarDays[week * 7 + weekday];
                  if (!day) return <td key={weekday} />;
                  const dateKey = toDateKey(new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day));
                  const dayEntries = calendarEntries.filter((entry) => calendarDateKey(entry.startsAt, entry.timezone) === dateKey);
                  const isPast = dateKey < todayCalendarDate;
                  const isDisabled = isPast && dayEntries.length === 0;
                  return <td key={weekday}>
                    <button type="button" className={'simatu-calendar-day' + (isDisabled ? ' simatu-calendar-day-disabled' : '') + (dayEntries.length ? ' is-booked' : '')} aria-label={new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + (dayEntries.length ? ', ' + dayEntries.length + (dayEntries.length === 1 ? ' appointment' : ' appointments') : '')} aria-pressed={selectedCalendarDate === dateKey} disabled={isDisabled} onClick={() => selectCalendarDate(dateKey)}>{day}</button>
                  </td>;
                })}</tr>)}</tbody>
              </table>
            </section>
            {calendarError && <p className="simatu-library-empty" role="alert">{calendarError}</p>}
            {calendarLoading ? <p className="simatu-library-empty">Loading your calendar…</p> : <>
              {selectedEntries.length ? <section className="simatu-activity-group" aria-label="Calendar entries on selected date">
                <h3 className="simatu-activity-group-heading">{formatBookingDate(selectedCalendarDate)}</h3>
                <div className="simatu-activity-list">{selectedEntries.map((entry) => <article className="simatu-activity-item" key={entry.id}>
                  <span className="simatu-activity-icon"><FaCalendarAlt aria-hidden="true" /></span>
                  <span className="simatu-activity-copy">
                    <span className="simatu-activity-title">{entry.type === 'provider_booking' ? (entry.serviceName || entry.title) : entry.title}</span>
                    <span className="simatu-activity-detail">{entry.type === 'provider_booking' ? 'With ' + (entry.providerName || 'your service provider') : 'Your personal plan'} · {formatCalendarTime(entry.startsAt, entry.timezone)}</span>
                    <span className="simatu-activity-meta"><span>{entry.type === 'provider_booking' ? 'Booked ' + formatBookingDate((entry.bookedAt || entry.createdAt).slice(0, 10)) : 'Added ' + formatBookingDate(entry.createdAt.slice(0, 10))}</span><span className="simatu-activity-status">{formatCalendarStatus(entry.status)}</span></span>
                  </span>
                </article>)}</div>
              </section> : <p className="simatu-library-empty simatu-calendar-ai-hint">Need a service? Tell me what you're looking for and when. For example: “I need a babysitter from 10 PM Thursday to 5 AM Friday.”</p>}
                            {calendarNotifications.length > 0 && <section className="simatu-activity-group" aria-label="Recent calendar reminders">
                <h3 className="simatu-activity-group-heading">Recent reminders</h3>
                <div className="simatu-activity-list">{calendarNotifications.slice(0, 5).map((notification) => <article className="simatu-calendar-notification" key={notification.id}>
                  <span className="simatu-activity-title">{notification.title}</span>
                  <span className="simatu-activity-detail">{notification.message}</span>
                  <span className="simatu-activity-meta">{formatBookingDate(notification.createdAt.slice(0, 10))}</span>
                </article>)}</div>
              </section>}
            </>}
            </DockPanelBody>
          </section>}
        </div>
      </div>

      <DockPanelFooter className={`simatu-request-area ${dockPanel ? 'is-dock-panel' : ''} ${libraryPanelOpen || (libraryPanelVisible && !conversationHistoryOpen && !assistantConversationOpen) || (conversationHistoryOpen && !chatThreadOpen) ? 'is-panel-reserved' : ''}`} aria-hidden={libraryPanelOpen || (conversationHistoryOpen && !chatThreadOpen) || (libraryPanelVisible && !conversationHistoryOpen && !assistantConversationOpen)}>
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