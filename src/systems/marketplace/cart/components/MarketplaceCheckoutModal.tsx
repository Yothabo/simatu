import { useRef, useState } from 'react';
import PhoneInput from 'react-phone-number-input';
import { customerSupabase } from '../../../customer-identity';
import Modal from '../../../../shared/components/Modal';
import toast from 'react-hot-toast';
import type { CartItem } from '../../../../shared/cart/CartContext';

type Props = { isOpen: boolean; onClose: () => void; items: CartItem[]; onSuccess: () => void };
type CheckoutAttempt = { fingerprint: string; key: string };

async function fingerprintCheckoutPayload(payload: unknown): Promise<string> {
  const bytes = new TextEncoder().encode(JSON.stringify(payload));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), (value) => value.toString(16).padStart(2, '0')).join('');
}

type CreatedOrder = { order_number: string; subtotal: number; status: string; payment_status: string; payment_provider?: string | null; payment_reference?: string | null; confirmation_email_status?: 'pending' | 'sent' | 'failed' | 'not_configured' };

export default function MarketplaceCheckoutModal({ isOpen, onClose, items, onSuccess }: Props) {
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [address, setAddress] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [order, setOrder] = useState<CreatedOrder | null>(null);
  const [otp, setOtp] = useState('');
  const [activationStatus, setActivationStatus] = useState<'idle' | 'sending' | 'sent' | 'verifying' | 'done'>('idle');
  const [activationMessage, setActivationMessage] = useState('');
  const checkoutAttempt = useRef<CheckoutAttempt | null>(null);
  const subtotal = items.reduce((sum, item) => sum + Number(item.price.replace(/[^0-9.]/g, '')) * item.quantity, 0);

  async function submit() {
    if (loading) return;
    if (name.trim().length < 2 || !phone || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || !address.trim() || address.trim().length < 8) {
      setError('Complete your name, valid email address, contact number and delivery address.');
      return;
    }
    setLoading(true); setError('');
    try {
      const payload = {
        customer_name: name.trim(), customer_phone: phone, customer_email: email.trim(),
        delivery_address: address.trim(),
        items: items.map((item) => ({ product_id: item.id, variant_id: item.variantId || null, quantity: item.quantity })),
      };
      const fingerprint = await fingerprintCheckoutPayload(payload);
      if (!checkoutAttempt.current || checkoutAttempt.current.fingerprint !== fingerprint) {
        const storageKey = 'simatu.marketplace-checkout-attempt';
        let attempt: CheckoutAttempt | null = null;
        try {
          const saved = sessionStorage.getItem(storageKey);
          if (saved) {
            const parsed = JSON.parse(saved) as CheckoutAttempt;
            if (parsed.fingerprint === fingerprint && /^[0-9a-f-]{36}$/i.test(parsed.key)) attempt = parsed;
          }
        } catch {
          // Session storage is optional; the in-memory attempt still protects retries.
        }
        if (!attempt) {
          attempt = { fingerprint, key: crypto.randomUUID() };
          try { sessionStorage.setItem(storageKey, JSON.stringify(attempt)); } catch {
            // Storage may be unavailable in privacy-restricted browser contexts.
          }
        }
        checkoutAttempt.current = attempt;
      }
      const attemptKey = checkoutAttempt.current?.key;
      if (!attemptKey) throw new Error('Unable to create a secure checkout attempt. Please try again.');
      const response = await fetch('/api/marketplace-orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'Idempotency-Key': attemptKey },
        body: JSON.stringify(payload),
      });
      const data = await response.json();
      if (!response.ok || !data.order) throw new Error(data.error || 'Order submission failed.');
      setOrder(data.order);
      checkoutAttempt.current = null;
      try { sessionStorage.removeItem('simatu.marketplace-checkout-attempt'); } catch {
        // Storage may be unavailable in privacy-restricted browser contexts.
      }
      onSuccess(); toast.success('Marketplace order created');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Unable to submit order.');
    } finally { setLoading(false); }
  }

  async function sendActivationCode() {
    if (!order || !phone || activationStatus === 'sending') return;
    setActivationStatus('sending'); setActivationMessage('');
    try {
      const { error: otpError } = await customerSupabase.auth.signInWithOtp({ phone, options: { shouldCreateUser: true } });
      if (otpError) throw otpError;
      setActivationStatus('sent'); setActivationMessage('We sent a verification code to your phone.');
    } catch (caught) {
      setActivationStatus('idle');
      setActivationMessage(caught instanceof Error ? caught.message : 'We could not send a code. Please try again.');
    }
  }

  async function verifyAndClaimOrder() {
    if (!order || !phone || !/^\d{6}$/.test(otp.trim()) || activationStatus === 'verifying') return;
    setActivationStatus('verifying'); setActivationMessage('');
    try {
      const { data, error: verifyError } = await customerSupabase.auth.verifyOtp({ phone, token: otp.trim(), type: 'sms' });
      if (verifyError) throw verifyError;
      const accessToken = data.session?.access_token;
      if (!accessToken) throw new Error('Verification completed without an active customer session.');
      const response = await fetch('/api/customer-account', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${accessToken}` },
        body: JSON.stringify({ action: 'claim_marketplace_order', order_number: order.order_number }),
      });
      const result = await response.json();
      if (!response.ok || !result.linked) throw new Error(result.error || 'Your order could not be linked.');
      setActivationStatus('done');
      setActivationMessage('Your Simatu profile is secured and this order is now linked to it.');
      toast.success('Customer profile secured');
    } catch (caught) {
      setActivationStatus('sent');
      setActivationMessage(caught instanceof Error ? caught.message : 'We could not verify your code. Please try again.');
    }
  }

  function closeModal() {
    setOrder(null); setOtp(''); setActivationStatus('idle'); setActivationMessage(''); onClose();
  }

  return (
    <Modal isOpen={isOpen || Boolean(order)} onClose={closeModal} maxWidth="max-w-lg">
      <div className="p-6 text-gray-900 sm:p-8">
        {order ? (
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold">{order.payment_status === 'paid' ? 'Order confirmed' : 'Order received'}</h2>
            <p>{order.payment_status === 'paid' ? 'Your payment was recorded and the order is confirmed.' : 'Your marketplace order has been created.'}</p>
            <div className="space-y-2 border p-4">
              <p><strong>Order:</strong> {order.order_number}</p>
              <p><strong>Subtotal:</strong> R{Number(order.subtotal).toFixed(2)}</p>
              <p><strong>Status:</strong> {order.status}</p>
              <p><strong>Payment:</strong> {order.payment_status}</p>
              {order.payment_reference && <p><strong>Payment reference:</strong> {order.payment_reference}</p>}
              <p><strong>Confirmation email:</strong> {order.confirmation_email_status || 'pending'}</p>
            </div>
            <p className="text-sm opacity-70" role={order.confirmation_email_status === 'failed' ? 'alert' : 'status'}>
              {order.confirmation_email_status === 'sent'
                ? `Your ${order.payment_status === 'paid' ? 'order confirmation and payment receipt' : 'order confirmation'} was sent to ${email}.`
                : order.confirmation_email_status === 'failed'
                  ? `Your order is saved, but we could not send the confirmation email to ${email}. Please keep your order reference.`
                  : order.confirmation_email_status === 'not_configured'
                    ? 'Your order is saved, but email delivery is not configured yet. Please keep your order reference.'
                    : 'Your order is saved. Email delivery is being checked; keep your order reference.'}
            </p>
            {order.payment_provider === 'simulated' && <p className="rounded-lg border border-amber-300 bg-amber-50 p-3 text-sm text-amber-900">Test payment only: no money was collected. This receipt is not proof of a bank or card transaction.</p>}
            {activationStatus === 'done' ? (
              <div className="rounded-lg border p-4" role="status">
                <p className="font-semibold">Your profile is ready</p>
                <p className="mt-1 text-sm">{activationMessage}</p>
              </div>
            ) : (
              <div className="space-y-3 rounded-lg border p-4">
                <div>
                  <h3 className="font-semibold">Secure your Simatu profile</h3>
                  <p className="mt-1 text-sm opacity-70">Verify your number to keep this order with your profile and make future purchases easier. No password or extra profile form.</p>
                </div>
                {(activationStatus === 'idle' || activationStatus === 'sending') ? (
                  <button type="button" onClick={() => void sendActivationCode()} disabled={activationStatus === 'sending'} className="w-full rounded-full bg-black px-5 py-3 text-white disabled:opacity-50">
                    {activationStatus === 'sending' ? 'Sending code…' : 'Secure my profile'}
                  </button>
                ) : (
                  <div className="space-y-2">
                    <label className="block text-sm">Verification code
                      <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp}
                        onChange={(event) => setOtp(event.target.value.replace(/\D/g, '').slice(0, 6))}
                        className="mt-1 w-full border p-3" placeholder="6-digit code" />
                    </label>
                    <button type="button" onClick={() => void verifyAndClaimOrder()} disabled={activationStatus === 'verifying' || otp.trim().length !== 6} className="w-full rounded-full bg-black px-5 py-3 text-white disabled:opacity-50">
                      {activationStatus === 'verifying' ? 'Verifying…' : 'Verify and secure profile'}
                    </button>
                    <button type="button" onClick={() => void sendActivationCode()} className="w-full py-2 text-sm underline">Send another code</button>
                  </div>
                )}
                {activationMessage && <p className="text-sm" role="status">{activationMessage}</p>}
              </div>
            )}
            <button type="button" className="w-full rounded-full border px-5 py-3" onClick={closeModal}>Close</button>
          </div>
        ) : (
          <div className="space-y-4">
            <h2 className="text-2xl font-semibold">Marketplace checkout</h2>
            <p className="text-sm opacity-70">Your order is placed directly with Simatu Marketplace. No account is required.</p>
            <div className="space-y-2 border p-4">
              {items.map((item, index) => (
                <div key={item.id + '-' + item.variantId + '-' + index} className="flex justify-between gap-3 text-sm">
                  <span>{item.name} × {item.quantity}</span>
                  <span>R{(Number(item.price.replace(/[^0-9.]/g, '')) * item.quantity).toFixed(2)}</span>
                </div>
              ))}
              <div className="flex justify-between border-t pt-3 font-semibold"><span>Subtotal</span><span>R{subtotal.toFixed(2)}</span></div>
            </div>
            <label className="block text-sm">Full name
              <input className="mt-1 w-full border p-3" value={name} onChange={(event) => setName(event.target.value)} autoComplete="name" />
            </label>
            <label className="block text-sm">Email address
              <input type="email" required autoComplete="email" className="mt-1 w-full border p-3" value={email} onChange={(event) => setEmail(event.target.value)} placeholder="you@example.com" />
            </label>
            <label className="block text-sm">Contact number
              <PhoneInput defaultCountry="ZA" international countryCallingCodeEditable={false}
                value={phone || undefined} onChange={(value) => setPhone(value || '')}
                numberInputProps={{ autoComplete: 'tel', 'aria-label': 'Contact number', placeholder: '+27 71 234 5678' }}
                className="mt-1 flex w-full items-center gap-3 border p-3" />
            </label>
            <label className="block text-sm">Delivery address
              <textarea className="mt-1 w-full border p-3" value={address} onChange={(event) => setAddress(event.target.value)} rows={3} autoComplete="street-address" />
            </label>
            {error && <p role="alert" className="text-sm text-red-600">{error}</p>}
            <button disabled={loading || !items.length} onClick={() => void submit()} className="w-full rounded-full bg-black px-5 py-3 text-white disabled:opacity-50">
              {loading ? 'Submitting…' : 'Place order'}
            </button>
          </div>
        )}
      </div>
    </Modal>
  );
}
