import './CalendarPanel.css';
import React from 'react';
import { FaCalendarAlt, FaChevronLeft, FaChevronRight } from 'react-icons/fa';
import { DockPanelBody, DockPanelHeader } from '../../shared/DockPanelPrimitives';
import type { CalendarEntry, CalendarNotification } from './calendar.types';

interface CalendarPanelProps {
  calendarMonth: Date;
  monthLabel: string;
  calendarDays: number[];
  calendarEntries: CalendarEntry[];
  calendarError: string;
  calendarLoading: boolean;
  selectedEntries: CalendarEntry[];
  selectedCalendarDate: string;
  todayCalendarDate: string;
  calendarNotifications: CalendarNotification[];
  onPreviousMonth: () => void;
  onNextMonth: () => void;
  onSelectDate: (dateKey: string) => void;
}

const toDateKey = (date: Date) => date.getFullYear() + '-' + String(date.getMonth() + 1).padStart(2, '0') + '-' + String(date.getDate()).padStart(2, '0');
const calendarDateKey = (value: string, timezone: string) => new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: '2-digit', day: '2-digit', timeZone: timezone }).format(new Date(value));
const formatBookingDate = (date: string) => new Date(date + 'T12:00:00').toLocaleDateString(undefined, { day: 'numeric', month: 'short', year: 'numeric' });
const formatCalendarTime = (value: string, timezone: string) => new Intl.DateTimeFormat(undefined, { hour: 'numeric', minute: '2-digit', timeZone: timezone }).format(new Date(value));
const formatCalendarStatus = (value: string) => value.replace(/_/g, ' ').replace(/\b\w/g, (letter) => letter.toUpperCase());

const CalendarPanel: React.FC<CalendarPanelProps> = ({
  calendarMonth, monthLabel, calendarDays, calendarEntries, calendarError, calendarLoading,
  selectedEntries, selectedCalendarDate, todayCalendarDate, calendarNotifications,
  onPreviousMonth, onNextMonth, onSelectDate,
}) => (
  <section className="simatu-library-panel" aria-label="Calendar">
    <DockPanelHeader icon={<FaCalendarAlt />} title="Calendar" />
    <DockPanelBody className="simatu-calendar-body">
      <section className="simatu-calendar-group" aria-label="Monthly calendar">
        <div className="simatu-calendar-month">
          <button type="button" className="simatu-calendar-month-nav" aria-label="Previous month" onClick={onPreviousMonth}><FaChevronLeft aria-hidden="true" /></button>
          <h3 className="simatu-activity-group-heading">{monthLabel}</h3>
          <button type="button" className="simatu-calendar-month-nav" aria-label="Next month" onClick={onNextMonth}><FaChevronRight aria-hidden="true" /></button>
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
              <button type="button" className={'simatu-calendar-day' + (isDisabled ? ' simatu-calendar-day-disabled' : '') + (dayEntries.length ? ' is-booked' : '')} aria-label={new Date(calendarMonth.getFullYear(), calendarMonth.getMonth(), day).toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' }) + (dayEntries.length ? ', ' + dayEntries.length + (dayEntries.length === 1 ? ' appointment' : ' appointments') : '')} aria-pressed={selectedCalendarDate === dateKey} disabled={isDisabled} onClick={() => onSelectDate(dateKey)}>{day}</button>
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
  </section>
);

export default CalendarPanel;
