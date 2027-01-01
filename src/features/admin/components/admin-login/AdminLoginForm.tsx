import { useState } from 'react';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import type { AdminLoginFormProps } from './types';

export default function AdminLoginForm({
  email,
  password,
  isLoggingIn,
  onEmailChange,
  onPasswordChange,
  onLogin,
  onForgotPassword,
}: AdminLoginFormProps) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <form onSubmit={onLogin} className="flex flex-col gap-5">
      <div className="flex items-center gap-3 border border-[var(--simatu-color-border)] bg-[var(--simatu-color-surface)] px-4 py-3.5 transition-colors focus-within:border-[var(--simatu-color-primary)]">
        <input
          type="email"
          required
          value={email}
          onChange={(event) => onEmailChange(event.target.value)}
          placeholder="Email address"
          className="w-full border-0 bg-transparent text-sm font-medium text-[var(--simatu-color-text)] outline-none ring-0 placeholder:text-[var(--simatu-color-text-secondary)] focus:outline-none focus:ring-0"
        />
      </div>

      <div className="flex items-center gap-3 border border-[var(--simatu-color-border)] bg-[var(--simatu-color-surface)] px-4 py-3.5 transition-colors focus-within:border-[var(--simatu-color-primary)]">
        <input
          type={showPassword ? 'text' : 'password'}
          required
          value={password}
          onChange={(event) => onPasswordChange(event.target.value)}
          placeholder="Password"
          className="w-full border-0 bg-transparent text-sm font-medium text-[var(--simatu-color-text)] outline-none ring-0 placeholder:text-[var(--simatu-color-text-secondary)] focus:outline-none focus:ring-0"
        />

        <button
          type="button"
          onClick={() => setShowPassword((value) => !value)}
          className="flex h-6 w-6 items-center justify-center border-0 bg-transparent p-0 text-[var(--simatu-color-text-secondary)] outline-none transition-colors hover:text-[var(--simatu-color-text)]"
          aria-label={showPassword ? 'Hide password' : 'Show password'}
        >
          {showPassword ? <FiEyeOff size={18} /> : <FiEye size={18} />}
        </button>
      </div>

      <div className="mt-2 flex justify-end">
        <button
          type="button"
          onClick={onForgotPassword}
          className="border-0 bg-transparent p-0 text-sm text-[var(--simatu-color-text-secondary)] hover:text-[var(--simatu-color-text)]"
        >
          Forgot password?
        </button>
      </div>

      <button
        type="submit"
        disabled={isLoggingIn}
        className="mt-4 flex h-12 w-full items-center justify-between border border-[var(--simatu-color-primary)] bg-[var(--simatu-color-primary)] px-5 text-xs font-semibold uppercase tracking-[0.16em] text-[var(--simatu-color-on-primary)] transition-colors duration-300 hover:bg-transparent hover:text-[var(--simatu-color-text)] disabled:opacity-50"
      >
        <span>{isLoggingIn ? 'Signing in...' : 'Sign In'}</span>
        <span aria-hidden="true">↗</span>
      </button>
    </form>
  );
}
