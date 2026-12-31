import React, { useEffect, useMemo, useRef, useState } from 'react';
import { FaCamera, FaHome, FaImage, FaLink, FaMicrophone, FaPaperPlane, FaStop } from 'react-icons/fa';

export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
  voiceNote: Blob | null;
}

interface SpeechRecognitionAlternativeLike { transcript: string }
interface SpeechRecognitionResultLike extends ArrayLike<SpeechRecognitionAlternativeLike> { isFinal: boolean }
interface SpeechRecognitionEventLike { resultIndex: number; results: ArrayLike<SpeechRecognitionResultLike> }
interface SpeechRecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}
type SpeechRecognitionConstructor = new () => SpeechRecognitionLike;

interface ServiceRequestComposerProps {
  category: string;
  subcategory: string;
  onSubmit?: (request: ServiceRequestDraft) => void;
  onHome?: () => void;
}

const ServiceRequestComposer: React.FC<ServiceRequestComposerProps> = ({ category, subcategory, onSubmit, onHome }) => {
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [voiceNote, setVoiceNote] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingError, setRecordingError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const transcriptRef = useRef('');
  const imagePreviews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images]);
  const hasDraft = Boolean(description.trim() || images.length || voiceNote);

  useEffect(() => () => imagePreviews.forEach(({ url }) => URL.revokeObjectURL(url)), [imagePreviews]);
  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    recognitionRef.current?.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const addImages = (files: FileList | null) => {
    if (!files) return;
    const selected = Array.from(files).filter((file) => file.type.startsWith('image/'));
    setImages((current) => [...current, ...selected].slice(0, 5));
    if (fileInputRef.current) fileInputRef.current.value = '';
    if (cameraInputRef.current) cameraInputRef.current.value = '';
  };
  const removeImage = (index: number) => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));

  const toggleRecording = async () => {
    setRecordingError('');
    if (recording && recorderRef.current) {
      recorderRef.current.stop();
      recognitionRef.current?.stop();
      setRecording(false);
      return;
    }

    const speechWindow = window as Window & {
      SpeechRecognition?: SpeechRecognitionConstructor;
      webkitSpeechRecognition?: SpeechRecognitionConstructor;
    };
    const Recognition = speechWindow.SpeechRecognition || speechWindow.webkitSpeechRecognition;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordingError('Voice recording is not supported on this device.');
      return;
    }
    if (!Recognition) {
      setRecordingError('Speech transcription is not supported in this browser. Try a supported browser to record and transcribe.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      transcriptRef.current = '';

      const recognition = new Recognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = navigator.language || 'en-ZA';
      recognition.onresult = (event) => {
        transcriptRef.current = Array.from(event.results)
          .filter((result) => result.isFinal)
          .map((result) => result[0]?.transcript.trim() || '')
          .filter(Boolean)
          .join(' ');
      };
      recognition.onerror = () => {
        setRecordingError('The recording was saved, but speech recognition could not finish. You can type or edit the request.');
      };
      recognition.onend = () => {
        const transcript = transcriptRef.current.trim();
        if (transcript) {
          setDescription((current) => [current.trim(), transcript].filter(Boolean).join(current.trim() ? ' ' : ''));
          setRecordingError('');
        } else {
          setRecordingError('No speech was transcribed. You can type your request or try recording again.');
        }
        recognitionRef.current = null;
      };

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size) setVoiceNote(blob);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };

      recognitionRef.current = recognition;
      recognition.start();
      recorder.start();
      setRecording(true);
    } catch {
      streamRef.current?.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
      recognitionRef.current?.stop();
      recognitionRef.current = null;
      setRecordingError('Microphone or speech-recognition access was not available. Check browser permissions and try again.');
    }
  };

  const submit = () => {
    if (!hasDraft) return;
    const request = { category, subcategory, description: description.trim(), images, voiceNote };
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

  return (
    <div className="simatu-client-dock">
      <style>{`
        .simatu-client-dock{position:absolute;z-index:20;left:50%;right:auto;bottom:0;width:min(620px,calc(100% - 24px));max-width:620px;margin:0;padding:7px 10px max(7px,env(safe-area-inset-bottom));box-sizing:border-box;border:1px solid var(--hp-color-border-strong);border-radius:24px;background:var(--hp-color-surface);box-shadow:0 12px 36px rgba(0,0,0,.2);color:var(--hp-color-text);transform:translateX(-50%)}
        .simatu-request-row{position:relative;display:flex;align-items:center;gap:8px;min-height:54px;padding:3px 5px;border:0;border-radius:16px;background:transparent;box-shadow:none}
        .simatu-request-input{display:block;flex:1;min-width:0;max-height:96px;min-height:38px;margin:0;padding:9px 2px;resize:none;overflow-y:auto;border:0;outline:0;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-regular) var(--hp-font-size-sm)/1.4 var(--hp-font-family)}
        .simatu-request-input::placeholder{color:var(--hp-color-text-muted);opacity:.9}
        .simatu-request-input:focus-visible{outline:none}
        .simatu-dock-action{display:grid;place-items:center;flex:0 0 40px;width:40px;height:40px;padding:0;border:0;border-radius:50%;background:transparent;color:var(--hp-color-text);font-size:17px;cursor:pointer;transition:background .18s ease,transform .18s ease}
        .simatu-dock-action:hover{background:var(--hp-color-background)}
        .simatu-dock-action:active{transform:scale(.94)}
        .simatu-dock-action:focus-visible,.simatu-nav-button:focus-visible{outline:2px solid var(--hp-color-border-strong);outline-offset:2px}
        .simatu-dock-action.is-recording{border-radius:12px;color:#e14d58;background:rgba(225,77,88,.1)}
        .simatu-send{background:var(--hp-color-text);color:var(--hp-color-background)}
        .simatu-send:hover{background:var(--hp-color-text);opacity:.86}
        .simatu-attachment-menu{position:absolute;left:0;bottom:calc(100% + 10px);z-index:30;display:flex;flex-direction:column;gap:3px;min-width:190px;padding:7px;border:1px solid var(--hp-color-border-strong);border-radius:16px;background:var(--hp-color-surface);box-shadow:0 12px 34px rgba(0,0,0,.2)}
        .simatu-attachment-option{display:flex;align-items:center;gap:11px;min-height:44px;padding:0 12px;border:0;border-radius:10px;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1 var(--hp-font-family);text-align:left;cursor:pointer}
        .simatu-attachment-option:hover{background:var(--hp-color-background)}
        .simatu-attachment-option svg{font-size:17px}
        .simatu-dock-preview{display:flex;align-items:center;flex-wrap:wrap;gap:7px;padding:8px 8px 0}
        .simatu-dock-image{position:relative;width:42px;height:42px;overflow:hidden;border-radius:9px;background:var(--hp-color-background)}
        .simatu-dock-image img{display:block;width:100%;height:100%;object-fit:cover}
        .simatu-dock-image button,.simatu-dock-voice button{position:absolute;top:2px;right:2px;display:grid;place-items:center;width:17px;height:17px;padding:0;border:0;border-radius:50%;background:rgba(0,0,0,.76);color:#fff;font-size:10px;cursor:pointer}
        .simatu-dock-voice{position:relative;display:flex;align-items:center;gap:8px;min-height:34px;padding:0 27px 0 11px;border-radius:999px;background:var(--hp-color-surface);color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-xs)/1 var(--hp-font-family)}
        .simatu-dock-voice button{top:8px;right:5px}
        .simatu-dock-error{margin:6px 12px 0;color:#e14d58;font:var(--hp-font-weight-regular) var(--hp-font-size-xs)/1.4 var(--hp-font-family)}
        .simatu-client-nav{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));align-items:center;width:100%;min-height:54px;margin:3px auto 0;padding:5px 5px 0;border-top:1px solid var(--hp-color-border);background:transparent}
        .simatu-nav-button{display:grid;place-items:center;justify-self:center;width:46px;height:46px;padding:0;border:0;border-radius:14px;background:transparent;color:var(--hp-color-text-muted);font-size:19px;cursor:pointer;transition:background .18s ease,color .18s ease}
        .simatu-nav-button[aria-current=page]{color:var(--hp-color-text)}
        .simatu-nav-button:hover{background:var(--hp-color-surface);color:var(--hp-color-text)}
        .simatu-client-menu{position:absolute;right:20px;bottom:calc(100% + 8px);z-index:30;display:flex;flex-direction:column;gap:3px;width:min(230px,calc(100vw - 40px));padding:8px;border:1px solid var(--hp-color-border-strong);border-radius:16px;background:var(--hp-color-surface);box-shadow:0 12px 34px rgba(0,0,0,.2)}
        .simatu-client-menu button{min-height:42px;padding:0 12px;border:0;border-radius:9px;background:transparent;color:var(--hp-color-text);font:var(--hp-font-weight-medium) var(--hp-font-size-sm)/1 var(--hp-font-family);text-align:left;cursor:pointer}
        .simatu-client-menu button:hover{background:var(--hp-color-background)}
        .kinetic-moodboard__subcategory-panel{padding-bottom:calc(132px + env(safe-area-inset-bottom))!important}
        @media(max-width:640px){.simatu-client-dock{width:calc(100% - 20px);padding:6px 8px max(6px,env(safe-area-inset-bottom));border-radius:21px}.simatu-request-row{min-height:50px;gap:4px;padding:2px 3px}.simatu-dock-action{flex-basis:38px;width:38px;height:38px}.simatu-client-nav{min-height:52px;margin-top:2px;padding-top:4px}.simatu-nav-button{width:44px;height:44px}}
        @media(prefers-reduced-motion:reduce){.simatu-dock-action,.simatu-nav-button{transition:none}}
      `}</style>

      <div className="simatu-request-row" role="group" aria-label="Ask Simatu">
        <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => addImages(event.target.files)} aria-label="Choose photos" />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={(event) => addImages(event.target.files)} aria-label="Take a photo" />
        <textarea className="simatu-request-input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Ask Simatu..." rows={1} aria-label="Ask Simatu" />
        {(recording || !description.trim()) && <button type="button" className={'simatu-dock-action' + (recording ? ' is-recording' : '')} onClick={toggleRecording} aria-label={recording ? 'Stop voice recording' : 'Record a voice message'} title={recording ? 'Stop recording' : 'Voice message'}>
          {recording ? <FaStop aria-hidden="true" /> : <FaMicrophone aria-hidden="true" />}
        </button>}
        {hasDraft && <button type="button" className="simatu-dock-action simatu-send" onClick={submit} aria-label="Send request"><FaPaperPlane aria-hidden="true" /></button>}
      </div>

      {(imagePreviews.length > 0 || voiceNote) && <div className="simatu-dock-preview" aria-live="polite">
        {imagePreviews.map(({ file, url }, index) => <div className="simatu-dock-image" key={file.name + file.lastModified + index}>
          <img src={url} alt={file.name} />
          <button type="button" onClick={() => removeImage(index)} aria-label={'Remove ' + file.name}>×</button>
        </div>)}
        {voiceNote && <div className="simatu-dock-voice"><span>Voice message attached</span><button type="button" onClick={() => setVoiceNote(null)} aria-label="Remove voice message">×</button></div>}
      </div>}
      {recordingError && <p className="simatu-dock-error" role="status">{recordingError}</p>}

      <nav className="simatu-client-nav" aria-label="Client navigation">
        <button type="button" className="simatu-nav-button" aria-label="Home, Moodboard" aria-current="page" onClick={onHome}><FaHome aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button" aria-label="Choose a photo" title="Choose a photo" onClick={() => fileInputRef.current?.click()}><FaImage aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button" aria-label="Take a photo" title="Take a photo" onClick={() => cameraInputRef.current?.click()}><FaCamera aria-hidden="true" /></button>
        <button type="button" className="simatu-nav-button" aria-label="Share Simatu link" title="Share link" onClick={shareMoodboardLink}><FaLink aria-hidden="true" /></button>
      </nav>
    </div>
  );
};

export default ServiceRequestComposer;
