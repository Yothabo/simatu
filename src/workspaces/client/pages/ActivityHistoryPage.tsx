import React, { useEffect, useMemo, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { FaCalendarCheck, FaHistory, FaTools } from 'react-icons/fa';
import { DiscoveryPageShell } from '../../../design-system';
import { usePageNavigation } from '../../../shared/hooks/usePageNavigation';
import { ACTIVITY_SECTIONS, PREVIEW_ACTIVITY, type ActivityType } from './activity-data';
import { DISCOVERY_MARKETS } from '../../../systems/homepage/discover/discovery-taxonomy';
import './ActivityHistoryPage.css';

const PAGE_SIZE = 6;
const ACTIVITY_TYPES: ActivityType[] = ['services', 'requests', 'bookings'];
const ACTIVITY_ICONS = { services: FaHistory, requests: FaTools, bookings: FaCalendarCheck };

function readRecentServices() {
  try {
    const value = JSON.parse(window.localStorage.getItem('simatu-recent-discovery-categories') || '[]');
    return Array.isArray(value) ? value.filter((item): item is string => typeof item === 'string') : [];
  } catch { return []; }
}

export default function ActivityHistoryPage() {
  const { type: routeType } = useParams<{ type: string }>();
  const { goBack, location } = usePageNavigation('/');
  const type = ACTIVITY_TYPES.includes(routeType as ActivityType) ? routeType as ActivityType : null;
  const [page, setPage] = useState(1);
  useEffect(() => setPage(1), [type]);

  const services = useMemo(() => readRecentServices().map((category) => {
    const item = DISCOVERY_MARKETS.find((market) => market.category === category);
    return { id: category, title: category, detail: 'You viewed services in this category.', image: item?.image || '', time: 'Recently viewed' };
  }), []);
  const records = type === 'services' ? services : PREVIEW_ACTIVITY.filter((item) => item.type === type);
  const pageCount = Math.max(1, Math.ceil(records.length / PAGE_SIZE));
  const visibleRecords = records.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);
  const section = type ? ACTIVITY_SECTIONS[type] : null;
  const Icon = type ? ACTIVITY_ICONS[type] : FaHistory;
  const hero = DISCOVERY_MARKETS[0];

  return (
    <DiscoveryPageShell title={section?.title || 'Recent activity'} heroImage={hero.image} heroAlt={hero.alt} onBack={goBack} backLabel="Back to previous page">
      <div className="simatu-activity-page">
        {!type && <p className="simatu-activity-page__intro">Choose the activity you want to view.</p>}
        {type && <p className="simatu-activity-page__intro">{section?.description}</p>}
        <nav className="simatu-activity-page__tabs" aria-label="Activity types">
          {ACTIVITY_TYPES.map((item) => (
            <Link key={item} className={`simatu-activity-page__tab ${item === type ? 'is-active' : ''}`} to={'/activity/' + item} state={location.state} aria-current={item === type ? 'page' : undefined}>
              {ACTIVITY_SECTIONS[item].title}
            </Link>
          ))}
        </nav>
        {visibleRecords.length ? (
          <div className="simatu-activity-page__records" aria-live="polite">
            {visibleRecords.map((item) => (
              <article key={item.id} className="simatu-activity-page__record">
                {type === 'services' && 'image' in item && item.image
                  ? <img src={item.image} alt="" loading="lazy" />
                  : <span className="simatu-activity-page__record-icon"><Icon aria-hidden="true" /></span>}
                <span className="simatu-activity-page__record-copy">
                  <strong>{item.title}</strong>
                  <span>{item.detail}</span>
                  <small>{item.time}{'status' in item ? ' · ' + item.status : ''}</small>
                </span>
              </article>
            ))}
          </div>
        ) : (
          <div className="simatu-activity-page__empty">Nothing here yet. Your activity will appear here when you start using Simatu.</div>
        )}
        {records.length > PAGE_SIZE && (
          <div className="simatu-activity-page__pagination">
            <button type="button" onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page === 1}>Previous</button>
            <span>Page {page} of {pageCount}</span>
            <button type="button" onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page === pageCount}>Next</button>
          </div>
        )}
      </div>
    </DiscoveryPageShell>
  );
}
