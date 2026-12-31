import React, { useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { FaArrowLeft, FaCalendarCheck, FaCommentDots, FaHistory, FaTools } from 'react-icons/fa';
import { ACTIVITY_SECTIONS, PREVIEW_ACTIVITY, type ActivityType } from './activity-data';
import { DISCOVERY_MARKETS } from '../discover/discovery-taxonomy';

const PAGE_SIZE = 6;
const ACTIVITY_TYPES: ActivityType[] = ['services', 'requests', 'bookings', 'conversations'];
const ACTIVITY_ICONS = { services: FaHistory, requests: FaTools, bookings: FaCalendarCheck, conversations: FaCommentDots };

function readRecentServices() {
  try {
    const value = JSON.parse(window.localStorage.getItem('simatu-recent-discovery-categories') || '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch { return []; }
}

export default function ActivityHistoryPage() {
  const { type: routeType } = useParams<{ type: string }>();
  const navigate = useNavigate();
  const type = ACTIVITY_TYPES.includes(routeType as ActivityType) ? routeType as ActivityType : null;
  const [page, setPage] = useState(1);
  const services = useMemo(() => readRecentServices().map((category) => {
    const item = DISCOVERY_MARKETS.find((market) => market.category === category);
    return { id: category, title: category, detail: 'You viewed services in this category.', image: item?.image || '', time: 'Recently viewed' };
  }), []);
  const records = type === 'services' ? services : PREVIEW_ACTIVITY.filter((item) => item.type === type);
  const pageCount = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const visibleRecords = records.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const section = type ? ACTIVITY_SECTIONS[type] : null;
  const Icon = type ? ACTIVITY_ICONS[type] : FaHistory;

  return (
    <main className="min-h-screen bg-[#181715] px-4 py-7 text-[#f1eee8] sm:px-7 sm:py-10">
      <div className="mx-auto w-full max-w-3xl">
        <button type="button" className="inline-flex items-center gap-2 py-2 text-sm text-[#b8b2a8]" onClick={() => navigate('/')}>
          <FaArrowLeft aria-hidden="true" /> Back to Moodboard
        </button>
        {!type ? (
          <>
            <div className="mt-8 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#292722]"><FaHistory /></span><h1 className="text-3xl font-semibold tracking-tight">Recent activity</h1></div>
            <p className="mb-6 mt-2 text-sm text-[#aaa49a]">Choose the activity you want to view.</p>
            <nav className="flex flex-wrap gap-2" aria-label="Activity types">
              {ACTIVITY_TYPES.map((item) => <Link key={item} className="rounded-full border border-[#393630] px-4 py-2 text-xs text-[#b8b2a8]" to={'/activity/' + item}>{ACTIVITY_SECTIONS[item].title}</Link>)}
            </nav>
          </>
        ) : (
          <>
            <div className="mt-8 flex items-center gap-3"><span className="grid h-11 w-11 place-items-center rounded-xl bg-[#292722]"><Icon /></span><h1 className="text-3xl font-semibold tracking-tight">{section?.title}</h1></div>
            <p className="mb-5 mt-2 text-sm text-[#aaa49a]">{section?.description}</p>
            <nav className="mb-5 flex gap-2 overflow-x-auto pb-2" aria-label="Activity type">
              {ACTIVITY_TYPES.map((item) => <Link key={item} className={'shrink-0 rounded-full border px-3 py-2 text-xs ' + (item === type ? 'border-[#eee9df] bg-[#eee9df] text-[#181715]' : 'border-[#393630] text-[#b8b2a8]')} to={'/activity/' + item} aria-current={item === type ? 'page' : undefined}>{ACTIVITY_SECTIONS[item].title}</Link>)}
            </nav>
            {visibleRecords.length ? (
              <div className="grid gap-2" aria-live="polite">
                {visibleRecords.map((item) => (
                  <article key={item.id} className="flex min-w-0 items-center gap-3 rounded-2xl border border-[#302e29] bg-[#211f1b] p-3 sm:p-4">
                    {type === 'services' && 'image' in item && item.image ? <img className="h-10 w-10 shrink-0 rounded-xl object-cover" src={item.image} alt="" /> : <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-[#302e29]"><Icon /></span>}
                    <span className="grid min-w-0 flex-1 gap-1">
                      <span className="truncate text-sm font-semibold">{item.title}</span>
                      <span className="text-xs leading-relaxed text-[#aaa49a]">{item.detail}</span>
                      <span className="mt-1 flex flex-wrap gap-x-4 gap-y-1 text-[10px] text-[#918b81]"><span>{item.time}</span>{'status' in item && <span className="text-[#e4dfd5]">{item.status}</span>}</span>
                    </span>
                  </article>
                ))}
              </div>
            ) : <div className="rounded-2xl border border-dashed border-[#393630] px-5 py-10 text-center text-sm leading-relaxed text-[#aaa49a]">Nothing here yet. Your activity will appear here when you start using Simatu.</div>}
            {records.length > PAGE_SIZE && <div className="mt-5 flex items-center justify-between gap-3">
              <button type="button" className="rounded-full border border-[#393630] px-4 py-2 text-xs disabled:opacity-30" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>Previous</button>
              <span className="text-xs tabular-nums text-[#aaa49a]">Page {page} of {pageCount}</span>
              <button type="button" className="rounded-full border border-[#393630] px-4 py-2 text-xs disabled:opacity-30" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount}>Next</button>
            </div>}
          </>
        )}
      </div>
    </main>
  );
}
