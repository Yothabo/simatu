import { useEffect, useState, type FormEvent } from 'react';
import toast from 'react-hot-toast';
import Modal from '../../../../shared/components/Modal';
import { supabase } from '../../../../utils/supabase';

type Props = { isOpen: boolean; onClose: () => void; initialEmail: string };

export default function ForgotPasswordModal({ isOpen, onClose, initialEmail }: Props) {
  const [email, setEmail] = useState(initialEmail);
  const [isSending, setIsSending] = useState(false);
  useEffect(() => { if (isOpen) setEmail(initialEmail); }, [initialEmail, isOpen]);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const normalizedEmail = email.trim();
    if (!normalizedEmail) return;
    setIsSending(true);
    try {
      const redirectTo = new URL('/update-password', window.location.origin).toString();
      const { error } = await supabase.auth.resetPasswordForEmail(normalizedEmail, { redirectTo });
      if (error) { toast.error(error.message); return; }
      toast.success('Password reset instructions have been sent.');
      onClose();
    } catch {
      toast.error('Unable to send password reset instructions. Please try again.');
    } finally { setIsSending(false); }
  }

  return (
    <Modal isOpen={isOpen} onClose={isSending ? () => {} : onClose} maxWidth="max-w-md">
      <form onSubmit={handleSubmit} className="flex flex-col gap-4 p-6 sm:p-8">
        <div>
          <h2 className="text-xl font-semibold text-[#4d4d4d]">Reset your password</h2>
          <p className="mt-2 text-sm leading-relaxed text-[#4d4d4d]/65">Enter your administrator email address and we will send you a secure password reset link.</p>
        </div>
        <label className="flex flex-col gap-2 text-xs font-semibold uppercase tracking-wider text-[#4d4d4d]/65">
          Email address
          <input type="email" required autoComplete="email" value={email} onChange={(event) => setEmail(event.target.value)} className="h-12 w-full border border-[#4d4d4d]/20 bg-[#f5f5f5] px-3 text-sm font-normal normal-case tracking-normal text-[#4d4d4d] outline-none focus:border-[#4d4d4d]/60" />
        </label>
        <div className="mt-2 flex gap-3">
          <button type="button" onClick={onClose} disabled={isSending} className="h-11 flex-1 bg-[#f1f1ee] text-sm text-[#4d4d4d] disabled:opacity-50">Cancel</button>
          <button type="submit" disabled={isSending} className="h-11 flex-1 bg-[#4d4d4d] text-sm font-semibold text-white disabled:opacity-50">{isSending ? 'Sending…' : 'Send reset link'}</button>
        </div>
      </form>
    </Modal>
  );
}
