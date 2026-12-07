import React, { useEffect, useRef, useState } from 'react';
import { Eye, EyeOff, Lock, X } from 'lucide-react';

interface DevUnlockModalProps {
  open: boolean;
  onClose: () => void;
  onUnlock: (password: string) => boolean;
}

export const DevUnlockModal: React.FC<DevUnlockModalProps> = ({
  open,
  onClose,
  onUnlock,
}) => {
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (open) {
      setPassword('');
      setError(null);
      setTimeout(() => inputRef.current?.focus(), 20);
    }
  }, [open]);

  if (!open) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const ok = onUnlock(password);
    if (ok) {
      setPassword('');
      setError(null);
      onClose();
    } else {
      setError('Incorrect dev mode password.');
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="dev-unlock-title"
    >
      <div className="w-full max-w-sm rounded-2xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cyoa-border)] pb-4">
          <div className="flex items-center gap-2.5">
            <Lock className="h-4 w-4 text-[var(--cyoa-text-muted)]" aria-hidden="true" />
            <h2
              id="dev-unlock-title"
              className="font-display text-lg font-semibold text-[var(--cyoa-text)]"
            >
              Unlock Dev Mode
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close dev mode prompt"
            className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--cyoa-border)] text-[var(--cyoa-text-secondary)] hover:bg-[var(--cyoa-surface-hover)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          <div>
            <label
              htmlFor="dev-password-input"
              className="block text-xs font-medium text-[var(--cyoa-text-secondary)]"
            >
              Password
            </label>
            <div className="relative mt-1.5">
              <input
                ref={inputRef}
                id="dev-password-input"
                type={showPassword ? 'text' : 'password'}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  setError(null);
                }}
                placeholder="Enter password"
                className="min-h-[40px] w-full rounded-lg border border-[var(--cyoa-border-strong)] bg-[var(--cyoa-bg)] pl-3 pr-10 text-sm text-[var(--cyoa-text)] focus:border-[var(--cyoa-accent)] focus:outline-none"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                className="absolute right-2 top-1/2 -translate-y-1/2 rounded p-1.5 text-[var(--cyoa-text-muted)] hover:text-[var(--cyoa-text)]"
              >
                {showPassword ? (
                  <EyeOff className="h-4 w-4" aria-hidden="true" />
                ) : (
                  <Eye className="h-4 w-4" aria-hidden="true" />
                )}
              </button>
            </div>
            {error && (
              <p className="mt-2 text-xs font-medium text-[var(--cyoa-danger)]" role="alert">
                {error}
              </p>
            )}
          </div>

          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="rounded-lg border border-[var(--cyoa-border)] px-3.5 py-2 text-xs font-medium text-[var(--cyoa-text-secondary)] hover:bg-[var(--cyoa-surface-hover)]"
            >
              Cancel
            </button>
            <button
              type="submit"
              className="rounded-lg bg-[var(--cyoa-accent)] px-4 py-2 text-xs font-medium text-[var(--cyoa-accent-text)] hover:bg-[var(--cyoa-accent-hover)]"
            >
              Unlock
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
