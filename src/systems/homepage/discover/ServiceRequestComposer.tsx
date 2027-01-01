import './ServiceRequestComposer.css';
import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { clientSupabase } from '../../../utils/client-supabase';
import { FaArrowLeft, FaBookmark, FaCalendarAlt, FaCamera, FaChevronLeft, FaChevronRight, FaComments, FaEllipsisH, FaImage, FaPlus, FaPaperPlane, FaPaperclip, FaQuestionCircle, FaRandom, FaShieldAlt, FaThLarge, FaTimes, FaUser, FaCog } from 'react-icons/fa';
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