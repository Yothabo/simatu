import './ChatComposer.css';
import '../shared/DockAttachmentMenu.css';
import React from 'react';
import type { RefObject } from 'react';
import { FaCamera, FaImage, FaPlus, FaPaperPlane } from 'react-icons/fa';
import { DockPanelFooter } from '../shared/DockPanelPrimitives';
import FloatingDialog from '../shared/FloatingDialog';

interface ChatComposerProps {
  dockPanelOpen: boolean;
  libraryPanelOpen: boolean;
  libraryPanelVisible: boolean;
  conversationHistoryOpen: boolean;
  chatThreadOpen: boolean;
  assistantConversationOpen: boolean;
  assistantThreadOpen: boolean;
  editingChatMessageId: string | null;
  description: string;
  discoveryPlaceholder: string;
  outgoingMessage: string;
  chatAttachmentOpen: boolean;
  imagePreviews: Array<{ file: File; url: string }>;
  images: File[];
  attachmentError: string;
  fileInputRef: RefObject<HTMLInputElement>;
  cameraInputRef: RefObject<HTMLInputElement>;
  messageInputRef: RefObject<HTMLTextAreaElement>;
  onAddImages: (files: FileList | null) => void;
  onRemoveImage: (index: number) => void;
  onDescriptionChange: (value: string) => void;
  onAttachmentToggle: () => void;
  onAttachmentClose: () => void;
  onCancelEdit: () => void;
  onSubmit: () => void;
}

const ChatComposer: React.FC<ChatComposerProps> = ({
  dockPanelOpen, libraryPanelOpen, libraryPanelVisible, conversationHistoryOpen,
  chatThreadOpen, assistantConversationOpen, assistantThreadOpen, editingChatMessageId,
  description, discoveryPlaceholder, outgoingMessage, chatAttachmentOpen, imagePreviews,
  images, attachmentError, fileInputRef, cameraInputRef, messageInputRef, onAddImages,
  onRemoveImage, onDescriptionChange, onAttachmentToggle, onAttachmentClose, onCancelEdit, onSubmit,
}) => {
  const attachmentButtonRef = React.useRef<HTMLButtonElement>(null);
  const panelReserved = libraryPanelOpen
    || (libraryPanelVisible && !conversationHistoryOpen && !assistantConversationOpen)
    || (conversationHistoryOpen && !chatThreadOpen);
  const composerVisible = conversationHistoryOpen || assistantConversationOpen || dockPanelOpen === false;
  const attachmentAreaVisible = chatThreadOpen || (assistantConversationOpen && assistantThreadOpen) || !dockPanelOpen;
  const placeholder = conversationHistoryOpen && chatThreadOpen
    ? (editingChatMessageId ? 'Edit message...' : 'Message your provider...')
    : assistantConversationOpen && assistantThreadOpen
      ? 'Ask me anything about your service...'
      : assistantConversationOpen ? 'Tell me what service you need...' : discoveryPlaceholder;

  return (
    <DockPanelFooter
      className={`simatu-request-area ${dockPanelOpen ? 'is-dock-panel' : ''} ${conversationHistoryOpen && chatThreadOpen ? 'is-provider-chat-composer' : ''} ${panelReserved ? 'is-panel-reserved' : ''}`}
      ariaHidden={panelReserved || (conversationHistoryOpen && !chatThreadOpen)}
    >
      <div className={`simatu-request-row is-chat-composer ${editingChatMessageId ? 'is-editing' : ''}`} role="group" aria-label="Let me help you">
        <input ref={fileInputRef} type="file" accept="image/*" multiple hidden onChange={(event) => onAddImages(event.target.files)} aria-label="Choose photos" />
        <input ref={cameraInputRef} type="file" accept="image/*" capture="environment" hidden onChange={(event) => onAddImages(event.target.files)} aria-label="Take a photo" />
        <div className={`simatu-chat-composer-shell ${description.trim().length > 0 ? 'is-composing has-send-action' : ''}`}>
          <div className="simatu-chat-attachment-slot">
            <FloatingDialog open={chatAttachmentOpen} anchorRef={attachmentButtonRef} onClose={onAttachmentClose} className="simatu-attachment-menu simatu-chat-attachment-menu" ariaLabel="Add an attachment" width={360}>
              <div role="menu" aria-label="Add an attachment">
                <button type="button" role="menuitem" className="simatu-attachment-option" onClick={() => { onAttachmentClose(); fileInputRef.current?.click(); }}><FaImage aria-hidden="true" /><span>Choose a photo</span></button>
                <button type="button" role="menuitem" className="simatu-attachment-option" onClick={() => { onAttachmentClose(); cameraInputRef.current?.click(); }}><FaCamera aria-hidden="true" /><span>Take a photo</span></button>
              </div>
            </FloatingDialog>
            {composerVisible && attachmentAreaVisible && imagePreviews.length > 0 && <div className="simatu-dock-preview simatu-chat-attachment-preview" aria-label="Selected photos">
              {imagePreviews.map(({ file, url }, index) => <div className="simatu-dock-image" key={file.name + file.lastModified + index}>
                <img src={url} alt={file.name} />
                <button type="button" onClick={() => onRemoveImage(index)} aria-label={'Remove ' + file.name}>×</button>
              </div>)}
            </div>}
            {composerVisible && attachmentAreaVisible && attachmentError && <p className="simatu-chat-attachment-error" role="alert">{attachmentError}</p>}
          </div>
          {outgoingMessage && <div className="simatu-message-cloud-flight" aria-hidden="true">
            <span className="simatu-message-cloud-flight-text">{outgoingMessage}</span>
            <i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" /><i className="simatu-message-cloud-particle" />
          </div>}
          <div className="simatu-attachment-wrap">
            <button ref={attachmentButtonRef} type="button" className="simatu-dock-action simatu-attachment-toggle" aria-label={chatAttachmentOpen ? 'Close attachments' : 'Add attachment'} title={chatAttachmentOpen ? 'Close attachments' : 'Add attachment'} aria-haspopup="menu" aria-expanded={chatAttachmentOpen} onClick={onAttachmentToggle}><FaPlus aria-hidden="true" /></button>
          </div>
          <textarea ref={messageInputRef} className="simatu-request-input is-chat-input" value={description} onChange={(event) => onDescriptionChange(event.target.value)} placeholder={placeholder} rows={1} aria-label={conversationHistoryOpen && chatThreadOpen ? 'Message' : 'Let me help you'} />
          {conversationHistoryOpen && chatThreadOpen && editingChatMessageId && <button type="button" className="simatu-dock-action simatu-chat-cancel-edit" onClick={onCancelEdit} aria-label="Cancel editing message" title="Cancel edit">×</button>}
          {description.trim().length > 0 && <button type="button" className="simatu-dock-action simatu-send" onClick={onSubmit} aria-label={conversationHistoryOpen && chatThreadOpen ? (editingChatMessageId ? 'Save edited message' : 'Send message') : 'Send message'} title={editingChatMessageId ? 'Save edit' : 'Send'}><FaPaperPlane aria-hidden="true" /></button>}
        </div>
      </div>
      {imagePreviews.length > 0 && !(conversationHistoryOpen && chatThreadOpen || assistantConversationOpen) && <div className="simatu-dock-preview" aria-live="polite">
        {imagePreviews.map(({ file, url }, index) => <div className="simatu-dock-image" key={file.name + file.lastModified + index}>
          <img src={url} alt={file.name} />
          <button type="button" onClick={() => onRemoveImage(index)} aria-label={'Remove ' + file.name}>×</button>
        </div>)}
      </div>}
    </DockPanelFooter>
  );
};

export default ChatComposer;
