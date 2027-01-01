import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export function useChatAttachments() {
  const [images, setImages] = useState<File[]>([]);
  const [attachmentError, setAttachmentError] = useState('');
  const fileInputRef = useRef<HTMLInputElement>(null);
  const cameraInputRef = useRef<HTMLInputElement>(null);
  const imagePreviews = useMemo(() => images.map((file) => ({ file, url: URL.createObjectURL(file) })), [images]);

  useEffect(() => () => {
    imagePreviews.forEach(({ url }) => {
      if (typeof URL.revokeObjectURL === 'function') URL.revokeObjectURL(url);
    });
  }, [imagePreviews]);

  const addImages = useCallback((files: FileList | null) => {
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
  }, [images.length]);

  const removeImage = useCallback((index: number) => {
    setImages((current) => current.filter((_, itemIndex) => itemIndex !== index));
    setAttachmentError('');
  }, []);

  return { images, setImages, attachmentError, setAttachmentError, imagePreviews, addImages, removeImage, fileInputRef, cameraInputRef };
}
