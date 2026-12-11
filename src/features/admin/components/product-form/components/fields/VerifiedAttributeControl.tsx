import { useState } from 'react';
import { verifyMarketplaceAttribute } from '../../utils/verifyMarketplaceAttribute';

type Props = {
  productId?: string;
  variantId?: string;
  variantOwned?: boolean;
  attributeKey: string;
  value: unknown;
  onValueChange: (value: unknown) => void;
  decision?: 'verified' | 'rejected' | null;
  verifierEmail?: string | null;
  verifiedAt?: string | null;
  evidenceReference?: string | null;
  notes?: string | null;
};

const inputStyle = {
  width: '100%', minHeight: 38, boxSizing: 'border-box' as const,
  border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-md)',
  background: 'var(--admin-surface)', color: 'var(--admin-text-primary)',
  padding: '7px 9px', font: 'inherit',
};

export default function VerifiedAttributeControl(props: Props) {
  const [evidence, setEvidence] = useState(props.evidenceReference || '');
  const [notes, setNotes] = useState(props.notes || '');
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState('');
  const canVerify = Boolean(props.productId && props.value != null && props.value !== '' && (!props.variantOwned || props.variantId));
  const submit = async (decision: 'verified' | 'rejected') => {
    if (!props.productId || !evidence.trim()) {
      setMessage('A saved product and evidence reference are required.');
      return;
    }
    setBusy(true);
    setMessage('');
    try {
      const result = await verifyMarketplaceAttribute({
        productId: props.productId,
        variantId: props.variantId,
        attributeKey: props.attributeKey,
        evidenceReference: evidence.trim(),
        decision,
        notes: notes.trim(),
      });
      setMessage(result.decision === 'verified' ? 'Verified. Refresh to confirm publication.' : 'Rejection recorded. This value remains hidden.');
    } catch (error) {
      setMessage(error instanceof Error ? error.message : 'Verification failed.');
    } finally {
      setBusy(false);
    }
  };
  return (
    <div style={{ display: 'grid', gap: 7, padding: 9, border: '1px solid var(--admin-border)', borderRadius: 'var(--ds-radius-md)' }}>
      <input style={inputStyle} value={props.value == null ? '' : String(props.value)} onChange={(event) => props.onValueChange(event.target.value)} placeholder="Enter value to verify" aria-label="Attribute value requiring verification" />
      {props.decision && <small style={{ color: 'var(--admin-text-secondary)' }}>Latest decision: {props.decision}{props.verifierEmail ? ' · ' + props.verifierEmail : ''}{props.verifiedAt ? ' · ' + new Date(props.verifiedAt).toLocaleString() : ''}</small>}
      <input style={inputStyle} value={evidence} onChange={(event) => setEvidence(event.target.value)} placeholder="Evidence reference / document URL" aria-label="Verification evidence reference" />
      <textarea style={{ ...inputStyle, minHeight: 64, resize: 'vertical' }} value={notes} onChange={(event) => setNotes(event.target.value)} placeholder="Verification notes (optional)" aria-label="Verification notes" />
      <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8 }}>
        <button type="button" disabled={!canVerify || busy || !evidence.trim()} onClick={() => void submit('verified')}> {busy ? 'Saving…' : 'Verify value'} </button>
        <button type="button" disabled={!canVerify || busy || !evidence.trim()} onClick={() => void submit('rejected')}>Reject value</button>
      </div>
      {message && <small role="status" style={{ color: 'var(--admin-text-secondary)' }}>{message}</small>}
    </div>
  );
}
