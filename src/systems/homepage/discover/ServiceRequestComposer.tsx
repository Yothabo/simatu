import React, { useEffect, useMemo, useRef, useState } from 'react';

export interface ServiceRequestDraft {
  category: string;
  subcategory: string;
  description: string;
  images: File[];
  voiceNote: Blob | null;
}

interface ServiceRequestComposerProps {
  category: string;
  subcategory: string;
  onSubmit?: (request: ServiceRequestDraft) => void;
}

const ServiceRequestComposer: React.FC<ServiceRequestComposerProps> = ({ category, subcategory, onSubmit }) => {
  const [description, setDescription] = useState('');
  const [images, setImages] = useState<File[]>([]);
  const [voiceNote, setVoiceNote] = useState<Blob | null>(null);
  const [recording, setRecording] = useState(false);
  const [recordingError, setRecordingError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const imagePreviews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images]);

  useEffect(() => () => imagePreviews.forEach(({ url }) => URL.revokeObjectURL(url)), [imagePreviews]);
  useEffect(() => () => {
    if (recorderRef.current?.state === 'recording') recorderRef.current.stop();
    streamRef.current?.getTracks().forEach((track) => track.stop());
  }, []);

  const addImages = (files: FileList | null) => {
    if (!files) return;
    const selected = Array.from(files).filter((file) => file.type.startsWith('image/'));
    setImages((current) => [...current, ...selected].slice(0, 5));
    if (fileInputRef.current) fileInputRef.current.value = '';
  };
  const removeImage = (index: number) => setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));

  const toggleRecording = async () => {
    setRecordingError('');
    if (recording && recorderRef.current) { recorderRef.current.stop(); setRecording(false); return; }
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      setRecordingError('Voice recording is not supported on this device.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];
      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;
      recorder.ondataavailable = (event) => { if (event.data.size) chunksRef.current.push(event.data); };
      recorder.onstop = () => {
        const blob = new Blob(chunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size) setVoiceNote(blob);
        stream.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
      };
      recorder.start();
      setRecording(true);
    } catch { setRecordingError('Microphone access was not available. Check your browser permission.'); }
  };

  const submit = () => {
    if (!description.trim() && !images.length && !voiceNote) return;
    const request = { category, subcategory, description: description.trim(), images, voiceNote };
    if (onSubmit) onSubmit(request);
    else window.dispatchEvent(new CustomEvent('simatu:service-request-submit', { detail: request }));
    setDescription('');
    setImages([]);
    setVoiceNote(null);
  };

  return (
    <div className="service-request-composer" aria-label="Describe the service you need">
      <div className="service-request-composer__heading">What service are you looking for?</div>
      <textarea className="service-request-composer__input" value={description} onChange={(event) => setDescription(event.target.value)} placeholder="Describe what you have in mind. Include any details that could help a professional understand what you need..." rows={2} aria-label="Describe the service you need" />
      {(imagePreviews.length > 0 || voiceNote) && (
        <div className="service-request-composer__attachments" aria-live="polite">
          {imagePreviews.map(({ file, url }, index) => (
            <div className="service-request-composer__image" key={file.name + file.lastModified + index}>
              <img src={url} alt={file.name} />
              <button type="button" onClick={() => removeImage(index)} aria-label={'Remove ' + file.name}>×</button>
            </div>
          ))}
          {voiceNote && <div className="service-request-composer__voice-note"><span>Voice note added</span><button type="button" onClick={() => setVoiceNote(null)} aria-label="Remove voice note">×</button></div>}
        </div>
      )}
      {recordingError && <p className="service-request-composer__error" role="status">{recordingError}</p>}
      <div className="service-request-composer__actions">
        <div className="service-request-composer__tools">
          <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => addImages(event.target.files)} aria-label="Add reference images" />
          <button type="button" className="service-request-composer__tool" onClick={() => fileInputRef.current?.click()} aria-label="Add images" title="Add images" disabled={images.length >= 5}>
            <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 5.5A1.5 1.5 0 0 1 5.5 4h13A1.5 1.5 0 0 1 20 5.5v13a1.5 1.5 0 0 1-1.5 1.5h-13A1.5 1.5 0 0 1 4 18.5z" fill="none" stroke="currentColor" strokeWidth="1.7"/><circle cx="9" cy="9" r="1.5" fill="currentColor"/><path d="m5 17 4.2-4.2a1.2 1.2 0 0 1 1.7 0l1.4 1.4 2.1-2.1a1.2 1.2 0 0 1 1.7 0L20 16" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round"/></svg>
          </button>
          <button type="button" className={'service-request-composer__tool' + (recording ? ' is-recording' : '')} onClick={toggleRecording} aria-label={recording ? 'Stop voice recording' : 'Record a voice note'} title={recording ? 'Stop recording' : 'Record a voice note'}>
            {recording ? <span className="service-request-composer__recording-dot" /> : <svg viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="3" width="6" height="12" rx="3" fill="currentColor"/><path d="M6 11a6 6 0 0 0 12 0M12 17v4m-3 0h6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"/></svg>}
          </button>
        </div>
        <button type="button" className="service-request-composer__send" onClick={submit} disabled={!description.trim() && !images.length && !voiceNote} aria-label="Send service request">
          <span>Send</span>
          <svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 12 20 4l-5.5 16-3.1-6.4L4 12Z" fill="currentColor"/><path d="m11.4 13.6 4.2-4.2" fill="none" stroke="var(--hp-color-background)" strokeWidth="1.4" strokeLinecap="round"/></svg>
        </button>
      </div>
    </div>
  );
};

export default ServiceRequestComposer;