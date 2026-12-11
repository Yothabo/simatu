import { supabase } from '../../../../../utils/supabase';

type VerificationDecision = 'verified' | 'rejected';

type Args = {
  productId: string;
  attributeKey: string;
  evidenceReference: string;
  decision: VerificationDecision;
  variantId?: string;
  notes?: string;
};

export async function verifyMarketplaceAttribute(args: Args) {
  const { data: { session } } = await supabase.auth.getSession();
  if (!session?.access_token) throw new Error('Your session has expired. Please sign in again.');

  const response = await fetch('/api/marketplace-products', {
    method: 'PATCH',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + session.access_token,
    },
    body: JSON.stringify({
      action: 'verify-attribute',
      product_id: args.productId,
      attribute_key: args.attributeKey,
      variant_id: args.variantId,
      decision: args.decision,
      evidence_reference: args.evidenceReference,
      notes: args.notes || '',
    }),
  });
  const payload = await response.json();
  if (!response.ok) throw new Error(payload.error || 'Attribute verification could not be recorded.');
  return payload.verification as {
    decision: VerificationDecision;
    verifier_id: string | null;
    verifier_email: string | null;
    created_at: string;
    evidence_reference: string;
    value_snapshot: unknown;
  };
}
