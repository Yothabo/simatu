import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaCamera, FaImage, FaLink, FaPaperPlane, FaPlus, FaRandom, FaThLarge } from 'react-icons/fa';

export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
}

interface ServiceRequestComposerProps {
  category: string;
  subcategory: string;
  onSubmit?: (request: ServiceRequestDraft) => void;
  onHome?: () => void;
  onExploreRandomly?: () => void;
}

const ServiceRequestComposer: React.FC<ServiceRequestComposerProps> = ({ category, subcategory, onSubmit, onHome, onExploreRandomly }) => {
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [attachmentMenuOpen, setAttachmentMenuOpen] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const attachmentMenuRef = useRef<HTMLDivElement>(null);
  const imagePreviews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images]);
  const hasDraft = Boolean(description.trim() || images.length);

  useEffect(() => () => imagePreviews.forEach(({ url }) => URL.revokeObjectURL(url)), [imagePreviews]);

  useEffect(() => {
    if (!attachmentMenuOpen) return;
    const closeOnOutsideClick = (event: PointerEvent) => {
      if (!attachmentMenuRef.current?.contains(event.target as Node)) setAttachmentMenuOpen(false);
    };
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') setAttachmentMenuOpen(false);
    };
    document.addEventListener('pointerdown', closeOnOutsideClick);
    document.addEventListener('keydown', closeOnEscape);
    return () => {
      document.removeEventListener('pointerdown', closeOnOutsideClick);
      document.removeEventListener('keydown', closeOnEscape);
    };
  }, [attachmentMenuOpen]);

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

  const shareMoodboardLink = async () => {
    const shareData = { title: 'Simatu', url: window.location.href };
    try {
      if (navigator.share) await navigator.share(shareData);
      else if (navigator.clipboard?.writeText) await navigator.clipboard.writeText(window.location.href);
      else window.dispatchEvent(new CustomEvent('simatu:share-link', { detail: shareData }));
    } catch (error) {
      if (error instanceof Error && error.name !== 'AbortError') {
        window.dispatchEvent(new CustomEvent('simatu:share-link', { detail: shareData }));
      }
    }
  };

  const exploreRandomly = () => {
    if (onExploreRandomly) onExploreRandomly();
    else window.dispatchEvent(new CustomEvent('simatu:explore-randomly'));
  };

  return (
    <div className="simatu-client-dock">
      <style>{`
        .simatu-client-dock{position:absolute;z-index:20;left:50%;right:auto;bottom:0;width:min(620px,calc(100% - 24px));max-width:620px;margin:0;padding:7px 10px max(7px,env(safe-area-inset-bottom));box-sizing:border-box;border:1px solid var(--hp-color-border-strong);border-radius:24px;background:var(--hp-color-surface);box-shadow:0 12px 36px rgba(0,0,0,.2);color:var(--hp-color-text);transform:translateX(-50%)}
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
        .simatu-attachment-expansion{display:grid;grid-template-rows:0fr;opacity:0;transition:grid-template-rows .24s ease,opacity .18s ease}
        .simatu-attachment-expansion.is-open{grid-template-rows:1fr;opacity:1}
        .simatu-attachment-expansion-inner{min-height:0;overflow:hidden}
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
        .simatu-client-nav{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));align-items:center;width:100%;min-height:54px;margin:3px auto 0;padding:5px 5px 0;border-top:1px solid var(--hp-color-border);background:transparent}
        .simatu-nav-button{display:grid;place-items:center;justify-self:center;width:46px;height:46px;padding:0;border:0;border-radius:14px;background:transparent;color:var(--hp-color-text-muted);font-size:19px;cursor:pointer;-webkit-tap-highlight-color:transparent}
        .simatu-nav-button:hover,.simatu-nav-button:active{background:transparent;color:var(--hp-color-text-muted)}
        .kinetic-moodboard__subcategory-panel{padding-bottom:calc(132px + env(safe-area-inset-bottom))!important}
        @media(max-width:640px){.simatu-client-dock{width:calc(100% - 20px);padding:6px 8px max(6px,env(safe-area-inset-bottom));border-radius:21px}.simatu-request-row{min-height:50px;gap:4px;padding:2px 3px}.simatu-dock-action{flex-basis:38px;width:38px;height:38px}.simatu-attachment-wrap{flex-basis:38px}.simatu-client-nav{min-height:52px;margin-top:2px;padding-top:4px}.simatu-nav-button{width:44px;height:44px}}
        @media(prefers-reduced-motion:reduce){.simatu-dock-action,.simatu-nav-button{transition:none}}
      `}</style>

      <div className={`simatu-attachment-expansion ${attachmentMenuOpen ? 'is-open' : ''}`} aria-hidden={!attachmentMenuOpen}>
        <div className="simatu-attachment-expansion-inner">
          <div className="simatu-attachment-menu" role="menu" aria-label="Add an attachment">
            <button type="button" role="menuitem" tabIndex={attachmentMenuOpen ? 0 : -1} className="simatu-attachment-option" onClick={() => { setAttachmentMenuOpen(false); fileInputRef.current?.click(); }}><FaImage aria-hidden="true" /><span>Choose a photo</span></button>
            <button type="button" role="menuitem" tabIndex={attachmentMenuOpen ? 0 : -1} className="simatu-attachment-option" onClick={() => { setAttachmentMenuOpen(false); cameraInputRef.current?.click(); }}><FaCamera aria-hidden="true" /><span>Take a photo</span></button>
          </div>
        </div>
      </div>

      <div className="simatu-request-row" role="group" aria-label="Ask Simatu">
        <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => addImages(event.target.files)} aria-label="Choose photos" />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={(event) => addImages(event.target.files)} aria-label="Take a photo" />
        <div className="simatu-attachment-wrap" ref={attachmentMenuRef}>
          <button type="button" className={`simatu-dock-action simatu-attachment-toggle ${attachmentMenuOpen ? 'is-open' : ''}`} aria-label={attachmentMenuOpen ? 'Close attachments' : 'Add attachment'} title={attachmentMenuOpen ? 'Close attachments' : 'Add attachment'} aria-haspopup="menu" aria-expanded={attachmentMenuOpen} onClick={() => setAttachmentMenuOpen((open) => !open)}><FaPlus aria-hidden="true" /></button>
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

      <nav className="simatu-client-nav" aria-label="Client navigation">
        {category ? <button type="button" className="simatu-nav-button" aria-label="Moodboard" title="Moodboard" onClick={onHome}><FaThLarge aria-hidden="true" /></button> : <button type="button" className="simatu-nav-button" aria-label="Explore randomly" title="Explore randomly" onClick={exploreRandomly}><FaRandom aria-hidden="true" /></button>}
        <button type="button" className="simatu-nav-button" aria-label="Share Simatu link" title="Share link" onClick={shareMoodboardLink}><FaLink aria-hidden="true" /></button>
      </nav>
    </div>
  );
};

export default ServiceRequestComposer;
