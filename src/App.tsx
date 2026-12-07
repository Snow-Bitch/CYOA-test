import { useEffect, useMemo, useState } from 'react';
import { Menu, Moon, ScrollText, Sun } from 'lucide-react';
import { loadStory } from './engine/loader';
import { applyOperations, enterScene } from './engine/variables';
import { cloneVariables } from './engine/expression';
import type {
  HistoryFrame,
  SaveSlot,
  SceneChoice,
  ThemeMode,
  VariableOperation,
  VariableValue,
} from './engine/types';
import { AuthorGuideModal } from './components/AuthorGuideModal';
import { DevUnlockModal } from './components/DevUnlockModal';
import { ImageLightbox } from './components/ImageLightbox';
import { InspectorModal } from './components/InspectorModal';
import { PassageView } from './components/PassageView';
import { SavesModal } from './components/SavesModal';
import { Sidebar } from './components/Sidebar';

const THEME_STORAGE_KEY = 'cyoa_theme_mode';
const FONT_SIZE_STORAGE_KEY = 'cyoa_font_size';
const SESSION_STORAGE_KEY = 'cyoa_active_session_v1';
const SAVES_STORAGE_KEY = 'cyoa_save_slots_v1';
const DEV_MODE_STORAGE_KEY = 'cyoa_dev_mode_unlocked';
const DEV_MODE_PASSWORD = 'password';
const SAVE_SLOT_COUNT = 4;

function readStoredTheme(): ThemeMode {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    if (val === 'light' || val === 'sepia' || val === 'dark') return val;
  } catch {
    // ignore storage errors
  }
  return 'light';
}

function readStoredFontSize(): 'sm' | 'md' | 'lg' {
  try {
    const val = localStorage.getItem(FONT_SIZE_STORAGE_KEY);
    if (val === 'sm' || val === 'md' || val === 'lg') return val;
  } catch {
    // ignore
  }
  return 'md';
}

function readSaveSlots(): Array<SaveSlot | null> {
  try {
    const raw = localStorage.getItem(SAVES_STORAGE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw);
      if (Array.isArray(parsed)) {
        return Array.from({ length: SAVE_SLOT_COUNT }, (_, i) => parsed[i] ?? null);
      }
    }
  } catch {
    // ignore
  }
  return Array.from({ length: SAVE_SLOT_COUNT }, () => null);
}

export function App() {
  const story = useMemo(() => loadStory(), []);
  const { config, scenes, diagnostics } = story;

  const createInitialTimeline = (): { history: HistoryFrame[]; index: number } => {
    const startScene = scenes[config.startSceneId];
    if (!startScene) {
      return {
        history: [
          {
            sceneId: config.startSceneId,
            variables: cloneVariables(config.initialVariables),
            visits: {},
            step: 1,
            seed: Math.floor(Math.random() * 0x7fffffff) + 1,
          },
        ],
        index: 0,
      };
    }
    const firstFrame = enterScene(
      startScene,
      cloneVariables(config.initialVariables),
      {},
      0
    );
    return { history: [firstFrame], index: 0 };
  };

  const [timeline, setTimeline] = useState<{ history: HistoryFrame[]; index: number }>(() => {
    try {
      const raw = localStorage.getItem(SESSION_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          Array.isArray(parsed.history) &&
          parsed.history.length > 0 &&
          typeof parsed.index === 'number' &&
          scenes[parsed.history[parsed.index]?.sceneId]
        ) {
          return parsed;
        }
      }
    } catch {
      // ignore invalid session
    }
    return createInitialTimeline();
  });

  const [theme, setTheme] = useState<ThemeMode>(readStoredTheme);
  const [fontSize, setFontSize] = useState<'sm' | 'md' | 'lg'>(readStoredFontSize);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);
  const [savesOpen, setSavesOpen] = useState(false);
  const [inspectorOpen, setInspectorOpen] = useState(false);
  const [guideOpen, setGuideOpen] = useState(false);
  const [devUnlockOpen, setDevUnlockOpen] = useState(false);
  const [devModeUnlocked, setDevModeUnlocked] = useState<boolean>(() => {
    try {
      return sessionStorage.getItem(DEV_MODE_STORAGE_KEY) === 'true';
    } catch {
      return false;
    }
  });
  const [lightboxImage, setLightboxImage] = useState<{
    src: string;
    alt: string;
    caption?: string;
  } | null>(null);
  const [saveSlots, setSaveSlots] = useState<Array<SaveSlot | null>>(readSaveSlots);

  const currentFrame = timeline.history[timeline.index];
  const currentScene = scenes[currentFrame.sceneId];

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    try {
      localStorage.setItem(THEME_STORAGE_KEY, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  useEffect(() => {
    try {
      localStorage.setItem(FONT_SIZE_STORAGE_KEY, fontSize);
    } catch {
      // ignore
    }
  }, [fontSize]);

  useEffect(() => {
    try {
      localStorage.setItem(SESSION_STORAGE_KEY, JSON.stringify(timeline));
    } catch {
      // ignore
    }
  }, [timeline]);

  const persistSaveSlots = (nextSlots: Array<SaveSlot | null>) => {
    setSaveSlots(nextSlots);
    try {
      localStorage.setItem(SAVES_STORAGE_KEY, JSON.stringify(nextSlots));
    } catch {
      // ignore
    }
  };

  const handleSelectChoice = (choice: SceneChoice) => {
    const targetScene = scenes[choice.target];
    if (!targetScene) return;

    const nextFrame = enterScene(
      targetScene,
      currentFrame.variables,
      currentFrame.visits,
      currentFrame.step,
      choice.effects
    );

    const truncated = timeline.history.slice(0, timeline.index + 1);
    setTimeline({
      history: [...truncated, nextFrame],
      index: truncated.length,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoBack = () => {
    if (timeline.index <= 0) return;
    setTimeline((prev) => ({ ...prev, index: prev.index - 1 }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleGoForward = () => {
    if (timeline.index >= timeline.history.length - 1) return;
    setTimeline((prev) => ({ ...prev, index: prev.index + 1 }));
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleRestart = () => {
    setTimeline(createInitialTimeline());
    setMobileMenuOpen(false);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSaveToSlot = (slotIndex: number) => {
    const nextSlots = [...saveSlots];
    nextSlots[slotIndex] = {
      id: `slot-${slotIndex + 1}`,
      label: `Slot ${slotIndex + 1}`,
      timestamp: Date.now(),
      sceneId: currentFrame.sceneId,
      sceneTitle: currentScene?.title ?? currentFrame.sceneId,
      frame: {
        ...currentFrame,
        variables: cloneVariables(currentFrame.variables),
        visits: { ...currentFrame.visits },
      },
    };
    persistSaveSlots(nextSlots);
  };

  const handleLoadFromSlot = (slotIndex: number) => {
    const slot = saveSlots[slotIndex];
    if (!slot || !scenes[slot.frame.sceneId]) return;
    setTimeline({
      history: [slot.frame],
      index: 0,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDeleteSlot = (slotIndex: number) => {
    const nextSlots = [...saveSlots];
    nextSlots[slotIndex] = null;
    persistSaveSlots(nextSlots);
  };

  const handleExportJson = () => {
    const payload = JSON.stringify(
      {
        storyTitle: config.title,
        exportedAt: new Date().toISOString(),
        frame: currentFrame,
      },
      null,
      2
    );
    const blob = new Blob([payload], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${config.title.toLowerCase().replace(/[^a-z0-9]+/g, '-')}-save.json`;
    link.click();
    URL.revokeObjectURL(url);
  };

  const handleImportJson = (raw: string): boolean => {
    try {
      const parsed = JSON.parse(raw);
      const frame = parsed?.frame as HistoryFrame | undefined;
      if (!frame || !frame.sceneId || !scenes[frame.sceneId]) {
        return false;
      }
      setTimeline({ history: [frame], index: 0 });
      return true;
    } catch {
      return false;
    }
  };

  const handleSetVariable = (key: string, value: VariableValue) => {
    setTimeline((prev) => {
      const nextHistory = [...prev.history];
      const active = nextHistory[prev.index];
      nextHistory[prev.index] = {
        ...active,
        variables: {
          ...active.variables,
          [key]: Array.isArray(value) ? [...value] : value,
        },
      };
      return { ...prev, history: nextHistory };
    });
  };

  const handleDeleteVariable = (key: string) => {
    setTimeline((prev) => {
      const nextHistory = [...prev.history];
      const active = nextHistory[prev.index];
      const nextVars = cloneVariables(active.variables);
      delete nextVars[key];
      nextHistory[prev.index] = { ...active, variables: nextVars };
      return { ...prev, history: nextHistory };
    });
  };

  const handleJumpToScene = (sceneId: string) => {
    const targetScene = scenes[sceneId];
    if (!targetScene) return;
    const nextFrame = enterScene(
      targetScene,
      currentFrame.variables,
      currentFrame.visits,
      currentFrame.step
    );
    const truncated = timeline.history.slice(0, timeline.index + 1);
    setTimeline({
      history: [...truncated, nextFrame],
      index: truncated.length,
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleSubmitInputBlock = (
    key: string,
    value: string,
    effects?: VariableOperation[],
    target?: string
  ) => {
    const baseVars = {
      ...cloneVariables(currentFrame.variables),
      [key]: value,
    };
    const updatedVars = applyOperations(effects, baseVars, currentFrame.visits);

    if (target && scenes[target]) {
      const targetScene = scenes[target];
      const nextFrame = enterScene(
        targetScene,
        updatedVars,
        currentFrame.visits,
        currentFrame.step
      );
      const truncated = timeline.history.slice(0, timeline.index + 1);
      setTimeline({
        history: [...truncated, nextFrame],
        index: truncated.length,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setTimeline((prev) => {
      const nextHistory = [...prev.history];
      const active = nextHistory[prev.index];
      nextHistory[prev.index] = {
        ...active,
        variables: updatedVars,
      };
      return { ...prev, history: nextHistory };
    });
  };

  const cycleMobileTheme = () => {
    const order: ThemeMode[] = ['light', 'sepia', 'dark'];
    const idx = order.indexOf(theme);
    setTheme(order[(idx + 1) % order.length]);
  };

  return (
    <div className="min-h-screen bg-[var(--cyoa-bg)] text-[var(--cyoa-text)]">
      {/* SugarCube-style Collapsible Left Sidebar */}
      <Sidebar
        config={config}
        variables={currentFrame.variables}
        theme={theme}
        fontSize={fontSize}
        collapsed={sidebarCollapsed}
        mobileOpen={mobileMenuOpen}
        canGoBack={timeline.index > 0}
        canGoForward={timeline.index < timeline.history.length - 1}
        historyIndex={timeline.index}
        historyLength={timeline.history.length}
        onToggleCollapse={() => setSidebarCollapsed((c) => !c)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        onChangeTheme={setTheme}
        onChangeFontSize={setFontSize}
        onGoBack={handleGoBack}
        onGoForward={handleGoForward}
        onRestart={handleRestart}
        onOpenSaves={() => {
          setMobileMenuOpen(false);
          setSavesOpen(true);
        }}
        onOpenInspector={() => {
          setMobileMenuOpen(false);
          if (devModeUnlocked) {
            setInspectorOpen(true);
          } else {
            setDevUnlockOpen(true);
          }
        }}
        onOpenGuide={() => {
          setMobileMenuOpen(false);
          setGuideOpen(true);
        }}
        devModeUnlocked={devModeUnlocked}
        onOpenDevUnlock={() => {
          setMobileMenuOpen(false);
          setDevUnlockOpen(true);
        }}
        onLockDevMode={() => {
          setDevModeUnlocked(false);
          setInspectorOpen(false);
          try {
            sessionStorage.removeItem(DEV_MODE_STORAGE_KEY);
          } catch {
            // ignore
          }
        }}
      />

      {/* Mobile Compact Header (< lg) */}
      <header className="sticky top-0 z-10 flex items-center justify-between gap-4 border-b border-[var(--cyoa-border)] bg-[var(--cyoa-surface)]/95 px-4 py-2.5 backdrop-blur-sm lg:hidden">
        <button
          type="button"
          onClick={() => setMobileMenuOpen(true)}
          aria-label="Open story sidebar"
          className="flex h-10 w-10 items-center justify-center rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] text-[var(--cyoa-text)]"
        >
          <Menu className="h-4 w-4" aria-hidden="true" />
        </button>
        <span className="font-display truncate text-base font-semibold text-[var(--cyoa-text)]">
          {config.title}
        </span>
        <button
          type="button"
          onClick={cycleMobileTheme}
          aria-label={`Switch reading mode (current: ${theme})`}
          className="flex h-10 items-center gap-1.5 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] px-3 text-xs font-medium text-[var(--cyoa-text)]"
        >
          {theme === 'light' && <Sun className="h-3.5 w-3.5" aria-hidden="true" />}
          {theme === 'sepia' && <ScrollText className="h-3.5 w-3.5" aria-hidden="true" />}
          {theme === 'dark' && <Moon className="h-3.5 w-3.5" aria-hidden="true" />}
          <span className="capitalize">{theme}</span>
        </button>
      </header>

      {/* Main Story Passage Viewport */}
      <main
        className={`transition-[padding] duration-200 ${
          sidebarCollapsed ? 'lg:pl-12' : 'lg:pl-76'
        }`}
      >
        <div className="mx-auto max-w-4xl px-5 py-10 sm:px-10 sm:py-14 lg:py-16">
          {currentScene ? (
            <PassageView
              scene={currentScene}
              variables={currentFrame.variables}
              visits={currentFrame.visits}
              frameSeed={currentFrame.seed ?? 1}
              fontSize={fontSize}
              canGoBack={timeline.index > 0}
              onSelectChoice={handleSelectChoice}
              onChangeVariable={handleSetVariable}
              onSubmitInputBlock={handleSubmitInputBlock}
              onGoBack={handleGoBack}
              onRestart={handleRestart}
              onZoomImage={(src, alt, caption) => setLightboxImage({ src, alt, caption })}
            />
          ) : (
            <div className="mx-auto max-w-xl rounded-2xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-8">
              <h1 className="font-display text-2xl font-semibold text-[var(--cyoa-danger)]">
                Scene Not Found
              </h1>
              <p className="mt-2 text-sm text-[var(--cyoa-text-secondary)]">
                The passage ID <code className="font-mono-code">{currentFrame.sceneId}</code> could
                not be found in <code className="font-mono-code">src/stories/scenes/</code>.
              </p>
              <button
                type="button"
                onClick={handleRestart}
                className="mt-5 rounded-lg bg-[var(--cyoa-accent)] px-4 py-2 text-xs font-medium text-[var(--cyoa-accent-text)]"
              >
                Return to Start
              </button>
            </div>
          )}
        </div>
      </main>

      {/* Modals */}
      <SavesModal
        open={savesOpen}
        slots={saveSlots}
        currentSceneTitle={currentScene?.title ?? currentFrame.sceneId}
        onClose={() => setSavesOpen(false)}
        onSaveToSlot={handleSaveToSlot}
        onLoadFromSlot={handleLoadFromSlot}
        onDeleteSlot={handleDeleteSlot}
        onExportJson={handleExportJson}
        onImportJson={handleImportJson}
      />

      <InspectorModal
        open={devModeUnlocked && inspectorOpen}
        variables={currentFrame.variables}
        currentSceneId={currentFrame.sceneId}
        scenes={scenes}
        diagnostics={diagnostics}
        onClose={() => setInspectorOpen(false)}
        onSetVariable={handleSetVariable}
        onDeleteVariable={handleDeleteVariable}
        onJumpToScene={handleJumpToScene}
      />

      <DevUnlockModal
        open={devUnlockOpen}
        onClose={() => setDevUnlockOpen(false)}
        onUnlock={(attempt) => {
          if (attempt === DEV_MODE_PASSWORD) {
            setDevModeUnlocked(true);
            try {
              sessionStorage.setItem(DEV_MODE_STORAGE_KEY, 'true');
            } catch {
              // ignore
            }
            return true;
          }
          return false;
        }}
      />

      <AuthorGuideModal open={guideOpen} onClose={() => setGuideOpen(false)} />

      <ImageLightbox image={lightboxImage} onClose={() => setLightboxImage(null)} />
    </div>
  );
}

export default App;
