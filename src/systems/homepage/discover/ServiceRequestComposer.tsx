import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { FaBell, FaBookmark, FaCalendarCheck, FaCamera, FaCommentDots, FaComments, FaHistory, FaImage, FaPaperPlane, FaPlus, FaRandom, FaThLarge, FaTools } from 'react-icons/fa';
import { PREVIEW_ACTIVITY } from '../pages/activity-data';

export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
}

type SavedDiscovery = { id: string; image: string; alt: string; category: string; title: string; objectPosition?: string };
type RecentCategory = { id: string; category: string; title: string; image: string; alt: string };
type RecentActivityFilter = 'all' | 'services' | 'bookings' | 'requests';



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

const ServiceRequestComposer: React.FC<ServiceRequestComposerProps> = ({ category, subcategory, onSubmit, onHome, onExploreRandomly, savedDiscoveries = [], recentCategories = [], onSavedDiscoverySelect, onRecentCategorySelect, onLibraryPanelChange }) => {
  const navigate = useNavigate();
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [dockPanel, setDockPanel] = useState<'attachments' | 'saved' | 'recent' | null>(null);
  const [libraryPanelVisible, setLibraryPanelVisible] = useState(false);
  const [recentActivityFilter, setRecentActivityFilter] = useState<RecentActivityFilter>('all');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const dockPanelRef = useRef<HTMLDivElement>(null);
  const dockAnimationRef = useRef<Animation | null>(null);
  const dockStartHeightRef = useRef<number | null>(null);
  const imagePreviews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images]);
  const hasDraft = Boolean(description.trim() || images.length);
  const libraryPanelOpen = dockPanel === 'saved' || dockPanel === 'recent';

  useLayoutEffect(() => {
    const dock = attachmentMenuRef.current;
    if (!dock) return;
    dock.style.minHeight = `${dock.getBoundingClientRect().height}px`;
  }, []);

  useEffect(() => {
    if (libraryPanelOpen) setLibraryPanelVisible(true);
  }, [libraryPanelOpen]);

  useEffect(() => {
    onLibraryPanelChange?.(libraryPanelVisible);
  }, [libraryPanelVisible, onLibraryPanelChange]);

  useEffect(() => () => imagePreviews.forEach(({ url }) => URL.revokeObjectURL(url)), [imagePreviews]);

  const setDockPanelSmoothly = (nextPanel: 'attachments' | 'saved' | 'recent' | null) => {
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
    const targetHeight = dockPanel ? element.scrollHeight : 0;
    element.style.height = `${startHeight}px`;

    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) {
      element.style.height = dockPanel ? 'auto' : '0px';
      if (!dockPanel) setLibraryPanelVisible(false);
      return;
    }

    if (Math.abs(startHeight - targetHeight) < 1) {
      element.style.height = dockPanel ? 'auto' : '0px';
      if (!dockPanel) setLibraryPanelVisible(false);
      return;
    }

    const animation = element.animate(
      [{ height: `${startHeight}px` }, { height: `${targetHeight}px` }],
      {
        duration: dockPanel ? 320 : 220,
        easing: dockPanel ? 'cubic-bezier(.16,1,.3,1)' : 'cubic-bezier(.4,0,1,1)',
      }
    );
    dockAnimationRef.current = animation;

    animation.onfinish = () => {
      if (dockAnimationRef.current !== animation) return;
      element.style.height = dockPanel ? 'auto' : '0px';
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
    if (dockPanel !== 'attachments') return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!attachmentMenuRef.current?.contains(event.target as Node)) setDockPanelSmoothly(null);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setDockPanelSmoothly(null);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [dockPanel]);

  const addImages = (files: FileList | null) => {
    if (!files) return;
    const selected = Array.from(files).filter((file) => file.type.startsWith('image/'));
    setImages((current) => [...current, ...selected].slice(0, 5));
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };
  const removeImage = (index: number) => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));

  const submit = () => {
    if (!hasDraft) return;
    const request = { category, subcategory, description: description.trim(), images };
    if (onSubmit) onSubmit(request);
    else window.dispatchEvent(new CustomEvent('simatu:service-request-submit', { detail: request }));
  };

  const exploreRandomly = () => {
    if (onExploreRandomly) onExploreRandomly();
    else window.dispatchEvent(new CustomEvent('simatu:explore-randomly'));
  };

  return (
    <div className="simatu-client-dock" ref={attachmentMenuRef}>
      <style>{`
        .simatu-client-dock{position:absolute;z-index:20;left:50%;right:auto;bottom:0;display:flex;flex-direction:column;width:min(620px,calc(100% - 24px));max-width:620px;margin:0;padding:10px;box-sizing:border-box;border:1px solid var(--hp-color-border-strong);border-radius:24px;background:var(--hp-color-surface);box-shadow:0 12px 36px rgba(0,0,0,.2);color:var(--hp-color-text);transform:translateX(-50%)}
        .simatu-request-row{position:relative;display:flex;align-items:center;gap:8px;min-height:54px;padding:3px 5px;border:0;border-radius:16px;background:transparent;box-shadow:none}
        .simatu-request-input{display:block;flex:1;min-width:0;max-height:96px;min-height:38px;margin:0;padding:9px 2px;resize:none;overflow-y:auto;border:0;outline:0;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.4 var(--hp-font-family)}
        .simatu-request-input::placeholder{color:var(--hp-color-text-muted);opacity:.9}
        .simatu-request-input:focus-visible{outline:none}
        .simatu-dock-action{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);font-size:17px;cursor:pointer;transition:background .18s ease,transform .18s ease}
        .simatu-dock-action:hover:not(:disabled){background:var(--hp-color-background)}
        .simatu-dock-action:active:not(:disabled){transform:scale(.94)}
        .simatu-dock-action:focus-visible,.simatu-nav-button:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:2px}
        .simatu-attachment-wrap{flex:0 0 40px}
        .simatu-attachment-toggle{background:transparent!important;border:0!important;box-shadow:none!important;transition:transform .24s ease!important}
        .simatu-attachment-toggle:hover,.simatu-attachment-toggle:active{background:transparent!important}
        .simatu-attachment-toggle.is-open svg{transform:rotate(45deg)}
        .simatu-attachment-toggle svg{transition:transform .24s ease}
        .simatu-attachment-expansion{height:0;overflow:hidden;opacity:0;transition:opacity .18s ease;pointer-events:none}
        .simatu-attachment-expansion.is-open{opacity:1;pointer-events:auto}
        .simatu-request-area.is-hidden{display:none}
        .simatu-attachment-expansion-inner{min-height:0}
        .simatu-attachment-menu{display:flex;align-items:center;gap:8px;padding:0 5px 0 5px}
        .simatu-attachment-option{display:flex;align-items:center;justify-content:center;gap:9px;flex:1;min-width:0;min-height:48px;padding:0 10px;border:0;border-radius:12px;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1.2 var(--hp-font-family);cursor:pointer}
        .simatu-attachment-option:hover{background:var(--hp-color-background)}
        .simatu-attachment-option svg{width:17px;height:17px;flex:0 0 auto;color:var(--hp-color-text-muted)}
        .simatu-attachment-expansion.is-open .simatu-attachment-menu{padding-top:4px;padding-bottom:7px}
        .simatu-send{flex-basis:32px;width:32px;height:38px;border-radius:0;background:transparent;color:#fff;box-shadow:none}
        .simatu-send:hover:not(:disabled){background:transparent;color:#fff;opacity:.82}
        .simatu-dock-preview{display:flex;align-items:center;flex-wrap:wrap;gap:7px;padding:8px 8px 0}
        .simatu-dock-image{position:relative;width:42px;height:42px;overflow:hidden;border-radius:9px;background:var(--hp-color-background)}
        .simatu-dock-image img{display:block;width:100%;height:100%;object-fit:cover}
        .simatu-dock-image button{position:absolute;top:2px;right:2px;display:grid;place-items:center;width:17px;height:17px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.76);color:#fff;font-size:10px;cursor:pointer}
                .simatu-library-panel{max-height:min(34vh,260px);overflow-y:auto;padding:8px 5px 10px}
        .simatu-library-heading{display:flex;align-items:center;gap:8px;margin:0 4px 9px;color:var(--hp-color-text);font:var(--hp-font-weight-semibold) var(--hp-font-size-sm)/1.3 var(--hp-font-family)}
        .simatu-library-heading svg{flex:0 0 auto;font-size:14px;color:var(--hp-color-text-muted)}
        .simatu-library-list{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:7px}
        .simatu-library-panel[aria-label="Recent activity"]{display:grid;gap:24px}
        .simatu-library-panel[aria-label="Recent activity"] .simatu-library-heading{margin-bottom:0}
        .simatu-library-panel[aria-label="Recent activity"] .simatu-library-list{gap:8px}
        .simatu-activity-filters{gap:8px;padding:0 4px}
        .simatu-activity-group{margin:0;padding:0;border:0}
        .simatu-activity-group-heading{margin:0 4px 8px}
        .simatu-activity-list{gap:8px}
        .simatu-library-item{display:flex;align-items:center;gap:8px;min-width:0;min-height:54px;padding:5px;border:0;border-radius:12px;background:var(--hp-color-background);color:var(--hp-color-text);text-align:left;font:var(--hp-font-weight-medium) var(--hp-font-size-xs)/1.25 var(--hp-font-family);cursor:pointer}
        .simatu-library-item:hover{filter:brightness(1.06)}
        .simatu-library-item img{width:42px;height:42px;flex:0 0 42px;object-fit:cover;border-radius:8px}
        .simatu-library-item span{min-width:0;overflow:hidden;text-overflow:ellipsis;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical}
        .simatu-library-empty{margin:8px 4px;color:var(--hp-color-text-muted);font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.4 var(--hp-font-family)}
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
        .simatu-client-nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));align-items:center;width:100%;min-height:54px;margin:auto auto 0;padding:5px 5px 0;border-top:1px solid var(--hp-color-border);background:transparent}
        .simatu-nav-button{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:3px;justify-self:center;width:100%;height:46px;padding:0;border:0;border-radius:14px;background:transparent;color:var(--hp-color-text-muted);font:var(--hp-font-weight-medium) 10px/1 var(--hp-font-family);cursor:pointer;-webkit-tap-highlight-color:transparent}
        .simatu-nav-button svg{font-size:17px}
        .simatu-nav-button:hover,.simatu-nav-button:active{background:transparent;color:var(--hp-color-text-muted)}
        .kinetic-moodboard__subcategory-panel{padding-bottom:calc(132px + env(safe-area-inset-bottom))!important}
        @media(max-width:640px){.simatu-client-dock{width:calc(100% - 20px);padding:8px;border-radius:21px}.simatu-request-row{min-height:50px;gap:4px;padding:2px 3px}.simatu-dock-action{flex-basis:38px;width:38px;height:38px}.simatu-attachment-wrap{flex-basis:38px}.simatu-client-nav{min-height:52px;margin:auto auto 0;padding-top:4px}.simatu-nav-button{width:44px;height:44px}}
        @media(prefers-reduced-motion:reduce){.simatu-dock-action,.simatu-nav-button,.simatu-attachment-expansion,.simatu-library-expansion{transition:none;transform:none}}
      `}</style>

      <div ref={dockPanelRef} className={`simatu-attachment-expansion ${dockPanel ? 'is-open' : ''}`} aria-hidden={!dockPanel}>
        <div className="simatu-attachment-expansion-inner">
          {dockPanel === 'attachments' && <div className="simatu-attachment-menu" role="menu" aria-label="Add an attachment">
            <button type="button" role="menuitem" tabIndex={dockPanel === 'attachments' ? 0 : -1} className="simatu-attachment-option" onClick={() => { setDockPanelSmoothly(null); fileInputRef.current?.click(); }}><FaImage aria-hidden="true" /><span>Choose a photo</span></button>
            <button type="button" role="menuitem" tabIndex={dockPanel === 'attachments' ? 0 : -1} className="simatu-attachment-option" onClick={() => { setDockPanelSmoothly(null); cameraInputRef.current?.click(); }}><FaCamera aria-hidden="true" /><span>Take a photo</span></button>
          </div>}
          {dockPanel === 'saved' && <div className="simatu-library-panel" aria-label="Saved services">
            <h2 className="simatu-library-heading"><FaBookmark aria-hidden="true" />Saved services</h2>
            {savedDiscoveries.length ? <div className="simatu-library-list">{savedDiscoveries.slice(0, 8).map((item) => <button type="button" key={item.id} className="simatu-library-item" onClick={() => { onSavedDiscoverySelect?.(item); setDockPanelSmoothly(null); }}><img src={item.image} alt="" loading="lazy"/><span>{item.title}</span></button>)}</div> : <p className="simatu-library-empty">Services you save will appear here.</p>}
          </div>}
          {dockPanel === 'recent' && <div className="simatu-library-panel" aria-label="Recent activity">
            <h2 className="simatu-library-heading"><FaHistory aria-hidden="true" />Recent activity</h2>
            <div className="simatu-activity-filters" role="group" aria-label="Filter recent activity">
              {([{ id: 'all', label: 'All' }, { id: 'services', label: 'Services' }, { id: 'bookings', label: 'Bookings' }, { id: 'requests', label: 'Requests' }] as const).map((filter) => <button key={filter.id} type="button" className="simatu-activity-filter" aria-pressed={recentActivityFilter === filter.id} onClick={() => setRecentActivityFilter(filter.id)}>{filter.label}</button>)}
            </div>
            {(recentActivityFilter === 'all' || recentActivityFilter === 'services') && <section className="simatu-activity-group" aria-label="Recently viewed services">
              <div className="simatu-activity-group-top"><h3 className="simatu-activity-group-heading"><FaTools aria-hidden="true" />Recently viewed services</h3><button type="button" className="simatu-activity-view-all" onClick={() => navigate('/activity/services')}>View all</button></div>
              {recentCategories.length ? <div className="simatu-library-list">{recentCategories.slice(0, 8).map((item) => <button type="button" key={item.id} className="simatu-library-item" onClick={() => { onRecentCategorySelect?.(item.category); setDockPanelSmoothly(null); }}><img src={item.image} alt="" loading="lazy"/><span>{item.category}</span></button>)}</div> : <p className="simatu-library-empty">Services you view will appear here.</p>}
            </section>}
            {(['bookings', 'requests'] as const).filter((type) => recentActivityFilter === 'all' || recentActivityFilter === type).map((type) => {
              const groupItems = PREVIEW_ACTIVITY.filter((item) => item.type === type).slice(0, 2);
              const group = type === 'bookings'
                ? { title: 'Bookings', icon: FaCalendarCheck }
                : { title: 'Service requests', icon: FaTools };
              if (!groupItems.length) return null;
              const GroupIcon = group.icon;
              return <section className="simatu-activity-group" key={type} aria-label={group.title}>
                <div className="simatu-activity-group-top"><h3 className="simatu-activity-group-heading"><GroupIcon aria-hidden="true" />{group.title}</h3><button type="button" className="simatu-activity-view-all" onClick={() => navigate('/activity/' + type)}>View all</button></div>
                <div className="simatu-activity-list">
                  {groupItems.map((item) => {
                    const ActivityIcon = group.icon;
                    return <div className="simatu-activity-item" key={item.id}>
                      <span className="simatu-activity-icon"><ActivityIcon aria-hidden="true" /></span>
                      <span className="simatu-activity-copy"><span className="simatu-activity-title">{item.title}</span><span className="simatu-activity-detail">{item.detail}</span><span className="simatu-activity-meta"><span>{item.time}</span><span className="simatu-activity-status">{item.status}</span></span></span>
                    </div>;
                  })}
                </div>
              </section>;
            })}
          </div>}
        </div>
      </div>

      <div className={`simatu-request-area ${libraryPanelOpen || libraryPanelVisible ? 'is-hidden' : ''}`} aria-hidden={libraryPanelVisible}>
      <div className="simatu-request-row" role="group" aria-label="Ask Simatu">
        <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => addImages(event.target.files)} aria-label="Choose photos" />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={(event) => addImages(event.target.files)} aria-label="Take a photo" />
        <div className="simatu-attachment-wrap">
          <button type="button" className={`simatu-dock-action simatu-attachment-toggle ${dockPanel === 'attachments' ? 'is-open' : ''}`} aria-label={dockPanel === 'attachments' ? 'Close attachments' : 'Add attachment'} title={dockPanel === 'attachments' ? 'Close attachments' : 'Add attachment'} aria-haspopup="menu" aria-expanded={dockPanel === 'attachments'} onClick={() => setDockPanelSmoothly(dockPanel === 'attachments' ? null : 'attachments')}><FaPlus aria-hidden="true" /></button>
        </div>
        <textarea className="simatu-request-input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ask Simatu..." rows={1} aria-label="Ask Simatu" />
        {hasDraft && <button type="button" className="simatu-dock-action simatu-send" onClick={submit} aria-label="Send request" title="Send"><FaPaperPlane aria-hidden="true" /></button>}
      </div>

      {imagePreviews.length > 0 && <div className="simatu-dock-preview" aria-live="polite">
        {imagePreviews.map(({ file, url }, index) => <div className="simatu-dock-image" key={file.name + file.lastModified + index}>
          <img src={url} alt={file.name} />
          <button type="button" onClick={() => removeImage(index)} aria-label={'Remove ' + file.name}>×</button>
        </div>)}
      </div>}
      </div>

      <nav className="simatu-client-nav" aria-label="Client navigation">
        <button type="button" className="simatu-nav-button" aria-label={category ? 'Return to Moodboard' : 'Explore randomly'} onClick={category ? onHome : exploreRandomly}>{category ? <FaThLarge aria-hidden="true" /> : <FaRandom aria-hidden="true" />}</button>
        <button type="button" className="simatu-nav-button" aria-label="Saved discoveries" title="Saved" aria-expanded={dockPanel === 'saved'} onClick={() => setDockPanelSmoothly(dockPanel === 'saved' ? null : 'saved')}><FaBookmark aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button" aria-label="Recently visited categories" title="Recent" aria-expanded={dockPanel === 'recent'} onClick={() => setDockPanelSmoothly(dockPanel === 'recent' ? null : 'recent')}><FaHistory aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button" aria-label="Conversations" title="Conversations" onClick={() => window.dispatchEvent(new CustomEvent('simatu:open-conversations'))}><FaComments aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button" aria-label="Notifications" title="Notifications" onClick={() => window.dispatchEvent(new CustomEvent('simatu:open-notifications'))}><FaBell aria-hidden="true" /></button>
      </nav>
    </div>
  );
};

export default ServiceRequestComposer;
