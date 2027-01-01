type AuthErrorScreenProps = {
  authError: string;
  onRetry: () => void;
  onLogout: () => void;
};

export function AdminVerificationErrorScreen({
  authError,
  onRetry,
  onLogout,
}: AuthErrorScreenProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--simatu-color-canvas)] px-6">
      <div className="w-full max-w-sm text-center">
        <h1 className="font-heading text-3xl italic text-[var(--simatu-color-text)]">
          Verification Unavailable
        </h1>
        <p className="mt-3 text-sm leading-relaxed text-[var(--simatu-color-text-secondary)]">
          {authError}
        </p>
        <button
          type="button"
          onClick={onRetry}
          className="mt-6 h-11 w-full border border-solid border-[var(--simatu-color-primary)] bg-[var(--simatu-color-primary)] text-xs font-semibold text-[var(--simatu-color-on-primary)] hover:bg-transparent hover:text-[var(--simatu-color-text)]"
        >
          Retry Verification
        </button>
        <button
          type="button"
          onClick={onLogout}
          className="mt-3 h-11 w-full border border-solid border-[var(--simatu-color-border)] bg-transparent text-xs font-semibold text-[var(--simatu-color-text)] hover:bg-[var(--simatu-color-surface-hover)]"
        >
          Log Out
        </button>
      </div>
    </main>
  );
}

type AccessDeniedScreenProps = {
  onLogout: () => void;
};

export function AdminAccessDeniedScreen({
  onLogout,
}: AccessDeniedScreenProps) {
  return (
    <main className="flex min-h-screen items-center justify-center bg-[var(--simatu-color-canvas)] px-6">
      <div className="w-full max-w-sm text-center">
        <h1 className="font-heading text-3xl italic text-[var(--simatu-color-text)]">
          Access Denied
        </h1>
        <p className="mt-2 text-sm text-[var(--simatu-color-text-secondary)]">
          This account is not authorized for admin access.
        </p>
        <button
          type="button"
          onClick={onLogout}
          className="mt-6 h-11 w-full border border-solid border-[var(--simatu-color-primary)] bg-[var(--simatu-color-primary)] text-xs font-semibold text-[var(--simatu-color-on-primary)] hover:bg-transparent hover:text-[var(--simatu-color-text)]"
        >
          Log Out
        </button>
      </div>
    </main>
  );
}
