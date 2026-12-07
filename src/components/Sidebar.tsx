import React, { useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Bookmark,
  ChevronLeft,
  ChevronRight,
  Lock,
  Moon,
  RotateCcw,
  ScrollText,
  SlidersHorizontal,
  Sun,
  Unlock,
  X,
} from 'lucide-react';
import { formatVariableValue } from '../engine/variables';
import type { StoryConfig, ThemeMode, VariableStore } from '../engine/types';

interface SidebarProps {
  config: StoryConfig;
  variables: VariableStore;
  theme: ThemeMode;
  fontSize: 'sm' | 'md' | 'lg';
  collapsed: boolean;
  mobileOpen: boolean;
  canGoBack: boolean;
  canGoForward: boolean;
  historyIndex: number;
  historyLength: number;
  onToggleCollapse: () => void;
  onCloseMobile: () => void;
  onChangeTheme: (theme: ThemeMode) => void;
  onChangeFontSize: (size: 'sm' | 'md' | 'lg') => void;
  onGoBack: () => void;
  onGoForward: () => void;
  onRestart: () => void;
  onOpenSaves: () => void;
  onOpenInspector: () => void;
  onOpenGuide: () => void;
  devModeUnlocked: boolean;
  onOpenDevUnlock: () => void;
  onLockDevMode: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  config,
  variables,
  theme,
  fontSize,
  collapsed,
  mobileOpen,
  canGoBack,
  canGoForward,
  historyIndex,
  historyLength,
  onToggleCollapse,
  onCloseMobile,
  onChangeTheme,
  onChangeFontSize,
  onGoBack,
  onGoForward,
  onRestart,
  onOpenSaves,
  onOpenInspector,
  onOpenGuide,
  devModeUnlocked,
  onOpenDevUnlock,
  onLockDevMode,
}) => {
  const [confirmRestart, setConfirmRestart] = useState(false);

  const themeOptions: Array<{ id: ThemeMode; label: string; icon: React.ReactNode }> = [
    { id: 'light', label: 'Light', icon: <Sun className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: 'sepia', label: 'Sepia', icon: <ScrollText className="h-3.5 w-3.5" aria-hidden="true" /> },
    { id: 'dark', label: 'Dark', icon: <Moon className="h-3.5 w-3.5" aria-hidden="true" /> },
  ];

  const sidebarContent = (
    <div className="flex h-full flex-col justify-between overflow-y-auto px-5 py-6">
      <div className="space-y-6">
        {/* Story Identity + Collapse */}
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <h2 className="font-display text-lg font-semibold leading-snug text-[var(--cyoa-text)]">
              {config.title}
            </h2>
            {config.subtitle && (
              <p className="mt-1 text-xs leading-relaxed text-[var(--cyoa-text-muted)]">
                {config.subtitle}
              </p>
            )}
            {config.author && (
              <p className="mt-1 text-xs text-[var(--cyoa-text-secondary)]">
                By {config.author}
              </p>
            )}
          </div>
          <button
            type="button"
            onClick={mobileOpen ? onCloseMobile : onToggleCollapse}
            aria-label={mobileOpen ? 'Close menu' : 'Collapse sidebar'}
            className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] text-[var(--cyoa-text-secondary)] transition-colors hover:bg-[var(--cyoa-surface-hover)] hover:text-[var(--cyoa-text)]"
          >
            {mobileOpen ? (
              <X className="h-4 w-4" aria-hidden="true" />
            ) : (
              <ChevronLeft className="h-4 w-4" aria-hidden="true" />
            )}
          </button>
        </div>

        {/* SugarCube History Navigation */}
        <div className="space-y-2 border-t border-[var(--cyoa-border)] pt-5">
          <div className="flex items-center justify-between text-xs text-[var(--cyoa-text-muted)]">
            <span className="font-medium text-[var(--cyoa-text-secondary)]">History</span>
            <span className="tabular-nums">
              Step {historyIndex + 1} of {historyLength}
            </span>
          </div>
          <div className="grid grid-cols-2 gap-2">
            <button
              type="button"
              onClick={onGoBack}
              disabled={!canGoBack}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--cyoa-text)] transition-colors hover:bg-[var(--cyoa-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" aria-hidden="true" />
              Back
            </button>
            <button
              type="button"
              onClick={onGoForward}
              disabled={!canGoForward}
              className="inline-flex min-h-[40px] items-center justify-center gap-1.5 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--cyoa-text)] transition-colors hover:bg-[var(--cyoa-surface-hover)] disabled:cursor-not-allowed disabled:opacity-40 whitespace-nowrap"
            >
              Forward
              <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
            </button>
          </div>
        </div>

        {/* Reading Appearance: 3 Modes (Light, Sepia, Dark) + Text Size */}
        <div className="space-y-3 border-t border-[var(--cyoa-border)] pt-5">
          <p className="text-xs font-medium text-[var(--cyoa-text-secondary)]">Reading Mode</p>
          <div
            role="radiogroup"
            aria-label="Reading theme"
            className="grid grid-cols-3 gap-1 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-bg)] p-1"
          >
            {themeOptions.map((opt) => {
              const active = theme === opt.id;
              return (
                <button
                  key={opt.id}
                  type="button"
                  role="radio"
                  aria-checked={active}
                  onClick={() => onChangeTheme(opt.id)}
                  className={`inline-flex min-h-[34px] items-center justify-center gap-1.5 rounded-md px-2 py-1 text-xs font-medium transition-colors whitespace-nowrap ${
                    active
                      ? 'bg-[var(--cyoa-surface-elevated)] text-[var(--cyoa-text)] shadow-xs border border-[var(--cyoa-border)]'
                      : 'text-[var(--cyoa-text-muted)] hover:text-[var(--cyoa-text)]'
                  }`}
                >
                  {opt.icon}
                  {opt.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center justify-between pt-1">
            <span className="text-xs text-[var(--cyoa-text-muted)]">Text Size</span>
            <div className="flex items-center gap-1 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-bg)] p-0.5">
              {(['sm', 'md', 'lg'] as const).map((sz) => (
                <button
                  key={sz}
                  type="button"
                  onClick={() => onChangeFontSize(sz)}
                  className={`rounded px-2.5 py-1 text-xs font-medium transition-colors ${
                    fontSize === sz
                      ? 'bg-[var(--cyoa-surface-elevated)] text-[var(--cyoa-text)]'
                      : 'text-[var(--cyoa-text-muted)] hover:text-[var(--cyoa-text)]'
                  }`}
                >
                  {sz === 'sm' ? 'Small' : sz === 'md' ? 'Medium' : 'Large'}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Tracked Story Variables */}
        {config.trackedStats.length > 0 && (
          <div className="space-y-3 border-t border-[var(--cyoa-border)] pt-5">
            <p className="text-xs font-medium text-[var(--cyoa-text-secondary)]">
              Journal & State
            </p>
            <div className="space-y-3">
              {config.trackedStats.map((stat) => {
                const rawVal = variables[stat.key];
                if (stat.format === 'meter') {
                  const num = Number(rawVal ?? 0);
                  const max = stat.max ?? 10;
                  const pct = Math.max(0, Math.min(100, Math.round((num / max) * 100)));
                  return (
                    <div key={stat.key} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--cyoa-text-secondary)]">{stat.label}</span>
                        <span className="font-mono-code tabular-nums text-[var(--cyoa-text)]">
                          {num} / {max}
                        </span>
                      </div>
                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[var(--cyoa-border)]">
                        <div
                          className="h-full rounded-full bg-[var(--cyoa-accent)] transition-all duration-200"
                          style={{ width: `${pct}%` }}
                        />
                      </div>
                    </div>
                  );
                }

                if (stat.format === 'list') {
                  const list = Array.isArray(rawVal) ? rawVal : [];
                  return (
                    <div key={stat.key} className="space-y-1">
                      <div className="flex items-center justify-between text-xs">
                        <span className="text-[var(--cyoa-text-secondary)]">{stat.label}</span>
                        <span className="font-mono-code tabular-nums text-[var(--cyoa-text-muted)]">
                          {list.length}
                        </span>
                      </div>
                      {list.length === 0 ? (
                        <p className="text-xs italic text-[var(--cyoa-text-muted)]">None yet</p>
                      ) : (
                        <ul className="space-y-1 pl-3 text-xs text-[var(--cyoa-text)] border-l border-[var(--cyoa-border)]">
                          {list.map((item) => (
                            <li key={item} className="leading-snug">
                              {item}
                            </li>
                          ))}
                        </ul>
                      )}
                    </div>
                  );
                }

                return (
                  <div key={stat.key} className="flex items-center justify-between text-xs">
                    <span className="text-[var(--cyoa-text-secondary)]">{stat.label}</span>
                    <span className="font-mono-code tabular-nums font-medium text-[var(--cyoa-text)]">
                      {formatVariableValue(rawVal)}
                    </span>
                  </div>
                );
              })}
            </div>
          </div>
        )}
      </div>

      {/* Bottom Action Menu */}
      <div className="mt-8 space-y-2 border-t border-[var(--cyoa-border)] pt-5">
        <button
          type="button"
          onClick={onOpenSaves}
          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--cyoa-text)] transition-colors hover:bg-[var(--cyoa-surface-hover)] whitespace-nowrap"
        >
          <Bookmark className="h-3.5 w-3.5 text-[var(--cyoa-text-muted)]" aria-hidden="true" />
          Saves
        </button>

        {devModeUnlocked && (
          <button
            type="button"
            onClick={onOpenInspector}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--cyoa-text)] transition-colors hover:bg-[var(--cyoa-surface-hover)] whitespace-nowrap"
          >
            <SlidersHorizontal
              className="h-3.5 w-3.5 text-[var(--cyoa-text-muted)]"
              aria-hidden="true"
            />
            Variables & Scenes
          </button>
        )}

        <button
          type="button"
          onClick={onOpenGuide}
          className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] px-3.5 py-2 text-xs font-medium text-[var(--cyoa-text)] transition-colors hover:bg-[var(--cyoa-surface-hover)] whitespace-nowrap"
        >
          <BookOpen className="h-3.5 w-3.5 text-[var(--cyoa-text-muted)]" aria-hidden="true" />
          Author Guide
        </button>

        {devModeUnlocked ? (
          <button
            type="button"
            onClick={onLockDevMode}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border border-[var(--cyoa-border)] bg-transparent px-3.5 py-2 text-xs font-medium text-[var(--cyoa-text-secondary)] transition-colors hover:bg-[var(--cyoa-surface-hover)] hover:text-[var(--cyoa-text)] whitespace-nowrap"
          >
            <Unlock className="h-3.5 w-3.5 text-[var(--cyoa-accent)]" aria-hidden="true" />
            Lock Dev Mode
          </button>
        ) : (
          <button
            type="button"
            onClick={onOpenDevUnlock}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border border-[var(--cyoa-border)] bg-transparent px-3.5 py-2 text-xs font-medium text-[var(--cyoa-text-secondary)] transition-colors hover:bg-[var(--cyoa-surface-hover)] hover:text-[var(--cyoa-text)] whitespace-nowrap"
          >
            <Lock className="h-3.5 w-3.5 text-[var(--cyoa-text-muted)]" aria-hidden="true" />
            Dev Mode
          </button>
        )}

        {!confirmRestart ? (
          <button
            type="button"
            onClick={() => setConfirmRestart(true)}
            className="flex min-h-[40px] w-full items-center gap-2.5 rounded-lg border border-[var(--cyoa-border)] bg-transparent px-3.5 py-2 text-xs font-medium text-[var(--cyoa-text-secondary)] transition-colors hover:bg-[var(--cyoa-surface-hover)] hover:text-[var(--cyoa-text)] whitespace-nowrap"
          >
            <RotateCcw className="h-3.5 w-3.5 text-[var(--cyoa-text-muted)]" aria-hidden="true" />
            Restart Story
          </button>
        ) : (
          <div className="rounded-lg border border-[var(--cyoa-border-strong)] bg-[var(--cyoa-surface-elevated)] p-2.5">
            <p className="mb-2 text-xs text-[var(--cyoa-text-secondary)]">
              Reset progress and variables?
            </p>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  setConfirmRestart(false);
                  onRestart();
                }}
                className="flex-1 rounded-md bg-[var(--cyoa-accent)] px-2.5 py-1.5 text-xs font-medium text-[var(--cyoa-accent-text)] hover:bg-[var(--cyoa-accent-hover)]"
              >
                Confirm
              </button>
              <button
                type="button"
                onClick={() => setConfirmRestart(false)}
                className="flex-1 rounded-md border border-[var(--cyoa-border)] px-2.5 py-1.5 text-xs font-medium text-[var(--cyoa-text-secondary)] hover:bg-[var(--cyoa-surface-hover)]"
              >
                Cancel
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );

  return (
    <>
      {/* Desktop Collapsible Sidebar */}
      {collapsed ? (
        <aside className="hidden lg:flex fixed left-0 top-0 bottom-0 z-20 w-12 flex-col items-center border-r border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] py-5">
          <button
            type="button"
            onClick={onToggleCollapse}
            aria-label="Expand sidebar"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] text-[var(--cyoa-text-secondary)] transition-colors hover:bg-[var(--cyoa-surface-hover)] hover:text-[var(--cyoa-text)]"
          >
            <ChevronRight className="h-4 w-4" aria-hidden="true" />
          </button>
        </aside>
      ) : (
        <aside className="hidden lg:block fixed left-0 top-0 bottom-0 z-20 w-76 border-r border-[var(--cyoa-border)] bg-[var(--cyoa-surface)]">
          {sidebarContent}
        </aside>
      )}

      {/* Mobile Drawer Overlay */}
      {mobileOpen && (
        <div className="fixed inset-0 z-40 flex lg:hidden">
          <div
            className="fixed inset-0 bg-black/45 backdrop-blur-[1px]"
            onClick={onCloseMobile}
            aria-hidden="true"
          />
          <aside className="relative z-10 h-full w-80 max-w-[85vw] border-r border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] shadow-xl">
            {sidebarContent}
          </aside>
        </div>
      )}
    </>
  );
};
