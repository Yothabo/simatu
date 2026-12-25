import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import PhoneInput from 'react-phone-number-input';
import type { Session } from '@supabase/supabase-js';
import { customerSupabase } from '../../customer-identity';

type AiPreferences = {
  response_style: 'concise' | 'balanced' | 'detailed';
  proactive_assistance: boolean;
  quiet_mode: boolean;
};
type AiConsentState = {
  enabled: boolean;
  decision: 'granted' | 'withdrawn' | 'declined' | null;
  updated_at: string | null;
};
type CustomerProfile = {
  customer_id: string;
  display_name: string | null;
  preferred_name: string | null;
};
type AccountPayload = {
  customer: CustomerProfile;
  ai_preferences: AiPreferences;
  ai_consent: {
    personalisation: AiConsentState;
    persistent_memory: AiConsentState;
  };
};

const DEFAULT_PREFERENCES: AiPreferences = {
  response_style: 'balanced',
  proactive_assistance: false,
  quiet_mode: false,
};
const DEFAULT_CONSENT: AiConsentState = {
  enabled: false,
  decision: null,
  updated_at: null,
};

async function accountRequest<T>(session: Session, method = 'GET', body?: unknown): Promise<T> {
  const response = await fetch('/api/customer-account', {
    method,
    headers: {
      Authorization: `Bearer ${session.access_token}`,
      ...(body === undefined ? {} : { 'Content-Type': 'application/json' }),
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const payload = await response.json().catch(() => ({}));
  if (!response.ok) throw new Error(payload.error || 'Your Simatu profile is temporarily unavailable.');
  return payload as T;
}

export default function CustomerProfilePage() {
  const [session, setSession] = useState<Session | null>(null);
  const [sessionReady, setSessionReady] = useState(false);
  const [profile, setProfile] = useState<CustomerProfile | null>(null);
  const [preferences, setPreferences] = useState<AiPreferences>(DEFAULT_PREFERENCES);
  const [consent, setConsent] = useState({
    personalisation: DEFAULT_CONSENT,
    persistent_memory: DEFAULT_CONSENT,
  });
  const [phone, setPhone] = useState('');
  const [otp, setOtp] = useState('');
  const [otpSent, setOtpSent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [saving, setSaving] = useState(false);
  const [loadingProfile, setLoadingProfile] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    let mounted = true;
    void customerSupabase.auth.getSession().then(({ data, error: sessionError }) => {
      if (!mounted) return;
      if (sessionError) setError(sessionError.message);
      setSession(data.session);
      setSessionReady(true);
    });
    const { data: { subscription } } = customerSupabase.auth.onAuthStateChange((_event, nextSession) => {
      if (!mounted) return;
      setSession(nextSession);
      setSessionReady(true);
    });
    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  useEffect(() => {
    if (!session) {
      setProfile(null);
      setPreferences(DEFAULT_PREFERENCES);
      setConsent({ personalisation: DEFAULT_CONSENT, persistent_memory: DEFAULT_CONSENT });
      setLoadingProfile(false);
      return;
    }
    let mounted = true;
    setLoadingProfile(true);
    setError('');
    void accountRequest<AccountPayload>(session).then((payload) => {
      if (!mounted) return;
      setProfile(payload.customer);
      setPreferences(payload.ai_preferences || DEFAULT_PREFERENCES);
      setConsent(payload.ai_consent || { personalisation: DEFAULT_CONSENT, persistent_memory: DEFAULT_CONSENT });
    }).catch((caught) => {
      if (mounted) setError(caught instanceof Error ? caught.message : 'Unable to load your profile.');
    }).finally(() => {
      if (mounted) setLoadingProfile(false);
    });
    return () => { mounted = false; };
  }, [session]);

  async function sendCode() {
    if (!phone || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const { error: otpError } = await customerSupabase.auth.signInWithOtp({
        phone,
        options: { shouldCreateUser: true },
      });
      if (otpError) throw otpError;
      setOtpSent(true);
      setMessage('A verification code has been sent to your phone.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not send a verification code.');
    } finally {
      setBusy(false);
    }
  }

  async function verifyCode() {
    if (!phone || !/^\\d{6}$/.test(otp.trim()) || busy) return;
    setBusy(true); setError(''); setMessage('');
    try {
      const { data, error: verifyError } = await customerSupabase.auth.verifyOtp({
        phone,
        token: otp.trim(),
        type: 'sms',
      });
      if (verifyError) throw verifyError;
      if (!data.session) throw new Error('Verification completed without an active customer session.');
      setSession(data.session);
      setMessage('Your customer profile is ready.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'We could not verify that code.');
    } finally {
      setBusy(false);
    }
  }

  async function saveProfile() {
    if (!session || saving) return;
    setSaving(true); setError(''); setMessage('');
    try {
      const payload = await accountRequest<AccountPayload>(session, 'PATCH', {
        display_name: profile?.display_name ?? null,
        preferred_name: profile?.preferred_name ?? null,
        ai_preferences: preferences,
      });
      setProfile(payload.customer);
      setPreferences(payload.ai_preferences || preferences);
      setConsent(payload.ai_consent || consent);
      setMessage('Your profile settings have been saved.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your settings could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function setConsentPurpose(purpose: 'ai_personalisation' | 'ai_persistent_memory', enabled: boolean) {
    if (!session || saving) return;
    setSaving(true); setError(''); setMessage('');
    const decision = enabled ? 'granted' : (consent[purpose === 'ai_personalisation' ? 'personalisation' : 'persistent_memory'].enabled ? 'withdrawn' : 'declined');
    try {
      const payload = await accountRequest<{ ai_consent: AccountPayload['ai_consent'] }>(session, 'POST', {
        action: 'set_ai_consent',
        purpose,
        decision,
      });
      setConsent(payload.ai_consent);
      setMessage(enabled ? 'Your consent choice has been saved.' : 'Your consent has been withdrawn or declined.');
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : 'Your consent choice could not be saved.');
    } finally {
      setSaving(false);
    }
  }

  async function signOut() {
    setBusy(true); setError(''); setMessage('');
    const { error: signOutError } = await customerSupabase.auth.signOut();
    if (signOutError) setError(signOutError.message);
    setSession(null);
    setOtp(''); setOtpSent(false);
    setBusy(false);
  }

  return (
    <main className="min-h-screen bg-[#151515] px-4 pb-12 pt-5 text-white sm:px-6">
      <div className="mx-auto w-full max-w-3xl">
        <header className="mb-7 flex items-center gap-4">
          <Link to="/" aria-label="Back to marketplace" className="grid h-11 w-11 place-items-center rounded-full border border-white/15 text-2xl hover:bg-white/10">‹</Link>
          <div>
            <p className="text-xs uppercase tracking-[0.22em] text-white/45">Simatu Marketplace</p>
            <h1 className="text-2xl font-semibold">Your profile</h1>
          </div>
          {session && <button type="button" onClick={() => void signOut()} disabled={busy} className="ml-auto rounded-full border border-white/20 px-4 py-2 text-sm text-white/80 hover:bg-white/10 disabled:opacity-50">Sign out</button>}
        </header>

        {!sessionReady || loadingProfile ? (
          <div className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 text-sm text-white/65" role="status">Loading your profile…</div>
        ) : !session ? (
          <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-6 sm:p-8">
            <h2 className="text-xl font-semibold">Sign in or create your account</h2>
            <p className="mt-2 text-sm leading-6 text-white/65">Guest checkout remains available without an account. A verified account unlocks profile and AI preference controls; creating an account does not enable shopping-history personalisation or persistent memory.</p>
            <label className="mt-6 block text-sm text-white/75">Phone number
              <PhoneInput defaultCountry="ZA" international countryCallingCodeEditable={false}
                value={phone || undefined} onChange={(value) => setPhone(value || '')}
                numberInputProps={{ autoComplete: 'tel', 'aria-label': 'Phone number', placeholder: '+27 71 234 5678' }}
                className="mt-2 flex w-full items-center gap-3 rounded-xl border border-white/15 bg-black/30 p-3 text-white" />
            </label>
            {otpSent && <label className="mt-4 block text-sm text-white/75">Six-digit verification code
              <input inputMode="numeric" autoComplete="one-time-code" maxLength={6} value={otp}
                onChange={(event) => setOtp(event.target.value.replace(/\\D/g, '').slice(0, 6))}
                className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white" placeholder="000000" />
            </label>}
            {error && <p role="alert" className="mt-4 text-sm text-rose-300">{error}</p>}
            {message && <p role="status" className="mt-4 text-sm text-emerald-300">{message}</p>}
            {!otpSent ? (
              <button type="button" onClick={() => void sendCode()} disabled={busy || !phone} className="mt-6 w-full rounded-full bg-white px-5 py-3 font-semibold text-black disabled:opacity-40">{busy ? 'Sending code…' : 'Continue with phone'}</button>
            ) : (
              <div className="mt-6 space-y-3">
                <button type="button" onClick={() => void verifyCode()} disabled={busy || !/^\\d{6}$/.test(otp.trim())} className="w-full rounded-full bg-white px-5 py-3 font-semibold text-black disabled:opacity-40">{busy ? 'Verifying…' : 'Verify and continue'}</button>
                <button type="button" onClick={() => void sendCode()} disabled={busy} className="w-full py-2 text-sm text-white/60 underline">Send another code</button>
              </div>
            )}
          </section>
        ) : (
          <div className="space-y-5">
            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h2 className="text-lg font-semibold">Profile details</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                <label className="text-sm text-white/70">Display name
                  <input value={profile?.display_name || ''} onChange={(event) => setProfile((current) => current ? { ...current, display_name: event.target.value } : current)} className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white" maxLength={120} />
                </label>
                <label className="text-sm text-white/70">Preferred name
                  <input value={profile?.preferred_name || ''} onChange={(event) => setProfile((current) => current ? { ...current, preferred_name: event.target.value } : current)} className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white" maxLength={80} />
                </label>
              </div>
            </section>

            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h2 className="text-lg font-semibold">AI behaviour</h2>
              <p className="mt-1 text-sm leading-6 text-white/60">These are settings you choose directly. They are not inferred shopping memories.</p>
              <label className="mt-4 block text-sm text-white/70">Response style
                <select aria-label="Response style" value={preferences.response_style} onChange={(event) => setPreferences((current) => ({ ...current, response_style: event.target.value as AiPreferences['response_style'] }))} className="mt-2 w-full rounded-xl border border-white/15 bg-black/30 p-3 text-white">
                  <option value="concise">Concise</option>
                  <option value="balanced">Balanced</option>
                  <option value="detailed">Detailed</option>
                </select>
              </label>
              <label className="mt-4 flex items-center justify-between gap-4 text-sm text-white/75">
                <span><strong className="block font-medium text-white">Proactive assistance</strong><span className="text-xs text-white/50">Allow helpful prompts while shopping.</span></span>
                <input type="checkbox" checked={preferences.proactive_assistance} onChange={(event) => setPreferences((current) => ({ ...current, proactive_assistance: event.target.checked }))} />
              </label>
              <label className="mt-4 flex items-center justify-between gap-4 text-sm text-white/75">
                <span><strong className="block font-medium text-white">Quiet mode</strong><span className="text-xs text-white/50">Suppress proactive assistance.</span></span>
                <input type="checkbox" checked={preferences.quiet_mode} onChange={(event) => setPreferences((current) => ({ ...current, quiet_mode: event.target.checked }))} />
              </label>
              <button type="button" onClick={() => void saveProfile()} disabled={saving} className="mt-6 rounded-full bg-white px-5 py-3 text-sm font-semibold text-black disabled:opacity-50">{saving ? 'Saving…' : 'Save profile and AI settings'}</button>
            </section>

            <section className="rounded-2xl border border-white/10 bg-white/[0.04] p-6">
              <h2 className="text-lg font-semibold">AI privacy controls</h2>
              <p className="mt-1 text-sm leading-6 text-white/60">Each purpose is optional and separate from marketing and service updates. Your account alone does not enable either one.</p>
              <label className="mt-5 flex items-start justify-between gap-4 text-sm text-white/75">
                <span><strong className="block font-medium text-white">Personalise assistance using my shopping activity</strong><span className="text-xs leading-5 text-white/50">Allow eligible future shopping activity to inform account-level recommendations. Journey telemetry is not active yet.</span></span>
                <input type="checkbox" checked={consent.personalisation.enabled} disabled={saving} onChange={(event) => void setConsentPurpose('ai_personalisation', event.target.checked)} />
              </label>
              <label className="mt-5 flex items-start justify-between gap-4 text-sm text-white/75">
                <span><strong className="block font-medium text-white">Allow persistent shopping memory</strong><span className="text-xs leading-5 text-white/50">A separate permission for cross-visit memory. Memory processing is not active yet and will not begin from this consent record alone.</span></span>
                <input type="checkbox" checked={consent.persistent_memory.enabled} disabled={saving} onChange={(event) => void setConsentPurpose('ai_persistent_memory', event.target.checked)} />
              </label>
            </section>
            {error && <p role="alert" className="text-sm text-rose-300">{error}</p>}
            {message && <p role="status" className="text-sm text-emerald-300">{message}</p>}
          </div>
        )}
      </div>
    </main>
  );
}
