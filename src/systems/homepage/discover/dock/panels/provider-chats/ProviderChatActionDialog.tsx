import './ProviderChatActionDialog.css';
import React, { useState } from 'react';
import { FaExclamationTriangle, FaFlag, FaTrash } from 'react-icons/fa';
import FloatingDialog from '../../shared/FloatingDialog';

type DialogMode = 'report' | 'delete' | null;

interface ProviderChatActionDialogProps {
  mode: DialogMode;
  providerName: string;
  anchorRef: { current: HTMLElement | null };
  onClose: () => void;
  onConfirmDelete: () => void;
}

const REPORT_REASONS = [
  'Inappropriate or abusive behaviour',
  'Suspected fraud or misleading information',
  'Safety concern',
  'Spam or unwanted contact',
  'Other',
];

export default function ProviderChatActionDialog({ mode, providerName, anchorRef, onClose, onConfirmDelete }: ProviderChatActionDialogProps) {
  const [reason, setReason] = useState(REPORT_REASONS[0]);
  const [details, setDetails] = useState('');

  if (!mode) return null;

  return (
    <FloatingDialog
      open={Boolean(mode)}
      anchorRef={anchorRef}
      onClose={onClose}
      className="simatu-provider-chat-action-dialog"
      ariaLabel={mode === 'delete' ? 'Confirm delete conversation' : 'Report provider'}
      width={320}
      gap={8}
    >
      {mode === 'delete' ? (
        <section className="simatu-chat-action-content">
          <span className="simatu-chat-action-icon is-danger"><FaTrash aria-hidden="true" /></span>
          <h3>Delete conversation?</h3>
          <p>This removes your conversation with <strong>{providerName}</strong> from this chat list. This action cannot be undone in this preview.</p>
          <div className="simatu-chat-action-buttons">
            <button type="button" className="simatu-chat-action-button is-secondary" onClick={onClose}>Cancel</button>
            <button type="button" className="simatu-chat-action-button is-danger" onClick={onConfirmDelete}>Delete conversation</button>
          </div>
        </section>
      ) : (
        <section className="simatu-chat-action-content">
          <span className="simatu-chat-action-icon"><FaFlag aria-hidden="true" /></span>
          <h3>Report provider</h3>
          <p>Tell us what happened with <strong>{providerName}</strong>.</p>
          <label className="simatu-chat-report-label" htmlFor="simatu-provider-report-reason">Reason</label>
          <select id="simatu-provider-report-reason" value={reason} onChange={(event) => setReason(event.target.value)}>
            {REPORT_REASONS.map((item) => <option key={item} value={item}>{item}</option>)}
          </select>
          <label className="simatu-chat-report-label" htmlFor="simatu-provider-report-details">Additional details (optional)</label>
          <textarea id="simatu-provider-report-details" value={details} onChange={(event) => setDetails(event.target.value)} rows={3} placeholder="Add context to help explain your concern." />
          <div className="simatu-chat-report-notice" role="status"><FaExclamationTriangle aria-hidden="true" /><span>Reporting is not connected yet. Nothing will be sent or stored.</span></div>
          <div className="simatu-chat-action-buttons">
            <button type="button" className="simatu-chat-action-button is-secondary" onClick={onClose}>Close</button>
            <button type="button" className="simatu-chat-action-button is-disabled" disabled title="Provider reporting is not connected yet">Submit report</button>
          </div>
        </section>
      )}
    </FloatingDialog>
  );
}
