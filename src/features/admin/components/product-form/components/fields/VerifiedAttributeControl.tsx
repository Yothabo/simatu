import { useState } from 'react';
import { verifyMarketplaceAttribute } from '../../utils/verifyMarketplaceAttribute';

type Props = {
  productId?: string;
  variantId?: string;
  variantOwned?: boolean;
  attributeKey: string;
  dataType?: 'text' | 'number' | 'boolean' | 'date' | 'measurement' | 'select' | 'multi_select';
  options?: string[];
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
      {props.dataType === 'boolean' ? (
        <select
          style={inputStyle}
          value={typeof props.value === 'boolean' ? String(props.value) : ''}
          onChange={(event) => props.onValueChange(event.target.value === '' ? null : event.target.value === 'true')}
          aria-label="Attribute value requiring verification"
        >
          <option value="">Not specified</option>
          <option value="true">Yes</option>
          <option value="false">No</option>
        </select>
      ) : props.dataType === 'select' && props.options?.length ? (
        <select
          style={inputStyle}
          value={typeof props.value === 'string' ? props.value : ''}
          onChange={(event) => props.onValueChange(event.target.value)}
          aria-label="Attribute value requiring verification"
        >
          <option value="">Select an option</option>
          {props.options.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}
        </select>
      ) : props.dataType === 'multi_select' && props.options?.length ? (
        <select
          multiple
          style={{ ...inputStyle, minHeight: 84 }}
          value={Array.isArray(props.value) ? props.value.filter((item): item is string => typeof item === 'string') : []}
          onChange={(event) => props.onValueChange(Array.from(event.target.selectedOptions, (option) => option.value))}
          aria-label="Attribute values requiring verification"
        >
          {props.options.map((option) => <option key={option} value={option}>{option.replace(/_/g, ' ')}</option>)}
        </select>
      ) : props.dataType === 'multi_select' ? (
        <textarea
          style={{ ...inputStyle, minHeight: 72, resize: 'vertical' }}
          value={Array.isArray(props.value) ? props.value.join(', ') : ''}
          onChange={(event) => props.onValueChange(event.target.value.split(/[\\n,]+/).map((item) => item.trim()).filter(Boolean))}
          placeholder="Enter values separated by commas"
          aria-label="Attribute values requiring verification"
        />
      ) : (
        <input
          style={inputStyle}
          type={props.dataType === 'number' ? 'number' : props.dataType === 'date' ? 'date' : 'text'}
          value={props.value == null ? '' : String(props.value)}
          onChange={(event) => props.onValueChange(
            props.dataType === 'number'
              ? (event.target.value === '' ? null : Number(event.target.value))
              : event.target.value,
          )}
          placeholder={props.dataType === 'measurement' ? 'e.g. 400 ml' : 'Enter value to verify'}
          aria-label="Attribute value requiring verification"
        />
      )}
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
