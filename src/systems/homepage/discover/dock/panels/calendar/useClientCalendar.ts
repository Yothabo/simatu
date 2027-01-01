import { useCallback, useEffect, useMemo, useState } from 'react';
import { clientSupabase } from '../../../../../../utils/client-supabase';
import type { CalendarEntry, CalendarNotification } from './calendar.types';

const toDateKey = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
const calendarDateKey = (value: string, timezone: string) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timezone }).format(new Date(value));

export function useClientCalendar(active: boolean) {
  const [calendarMonth, setCalendarMonth] = useState(() => new Date(new Date().getFullYear(), new Date().getMonth(), 1));
  const [selectedCalendarDate, setSelectedCalendarDate] = useState(() => toDateKey(new Date()));
  const [calendarEntries, setCalendarEntries] = useState<CalendarEntry[]>([]);
  const [calendarNotifications, setCalendarNotifications] = useState<CalendarNotification[]>([]);
  const [calendarLoading, setCalendarLoading] = useState(false);
  const [calendarError, setCalendarError] = useState('');

  const loadCalendar = useCallback(async (sessionToken?: string) => {
    setCalendarLoading(true);
    setCalendarError('');
    try {
      const token = sessionToken || (clientSupabase ? (await clientSupabase.auth.getSession()).data.session?.access_token : undefined);
      if (!token) {
        setCalendarEntries([]);
        setCalendarNotifications([]);
        return;
      }
      const response = await fetch('/api/calendar', { headers: { Authorization: 'Bearer ' + token } });
      const payload = await response.json().catch(() => ({}));
      if (!response.ok) throw new Error(payload.error || 'I couldn’t load your calendar.');
      setCalendarEntries(Array.isArray(payload.entries) ? payload.entries : []);
      setCalendarNotifications(Array.isArray(payload.notifications) ? payload.notifications : []);
    } catch (error) {
      setCalendarError(error instanceof Error ? error.message : 'I couldn’t load your calendar.');
    } finally {
      setCalendarLoading(false);
    }
  }, []);

  useEffect(() => {
    if (active) void loadCalendar();
  }, [active, loadCalendar]);

  useEffect(() => {
    if (!clientSupabase) return;
    const { data: { subscription } } = clientSupabase.auth.onAuthStateChange((_event, session) => {
      if (session?.access_token && active) void loadCalendar(session.access_token);
      if (!session) {
        setCalendarEntries([]);
        setCalendarNotifications([]);
      }
    });
    return () => subscription.unsubscribe();
  }, [active, loadCalendar]);

  const calendarDays = useMemo(() => {
    const firstDay = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), 1).getDay();
    const daysInMonth = new Date(calendarMonth.getFullYear(), calendarMonth.getMonth() + 1, 0).getDate();
    return [...Array(firstDay).fill(null), ...Array.from({ length: daysInMonth }, (_, index) => index + 1)];
  }, [calendarMonth]);

  const selectedEntries = useMemo(() => calendarEntries
    .filter((entry) => calendarDateKey(entry.startsAt, entry.timezone) === selectedCalendarDate)
    .sort((a, b) => a.startsAt.localeCompare(b.startsAt)), [calendarEntries, selectedCalendarDate]);

  const selectCalendarDate = useCallback((dateKey: string) => {
    setSelectedCalendarDate(dateKey);
    setCalendarError('');
  }, []);

  return {
    calendarMonth,
    setCalendarMonth,
    monthLabel: calendarMonth.toLocaleDateString(undefined, { month: 'long', year: 'numeric' }),
    calendarDays,
    calendarEntries,
    calendarNotifications,
    calendarLoading,
    calendarError,
    selectedEntries,
    selectedCalendarDate,
    todayCalendarDate: toDateKey(new Date()),
    selectCalendarDate,
    reload: loadCalendar,
  };
}
