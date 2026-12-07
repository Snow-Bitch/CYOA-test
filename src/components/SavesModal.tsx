import React, { useRef, useState } from 'react';
import { Download, Trash2, Upload, X } from 'lucide-react';
import type { SaveSlot } from '../engine/types';

interface SavesModalProps {
  open: boolean;
  slots: Array<SaveSlot | null>;
  currentSceneTitle: string;
  onClose: () => void;
  onSaveToSlot: (index: number) => void;
  onLoadFromSlot: (index: number) => void;
  onDeleteSlot: (index: number) => void;
  onExportJson: () => void;
  onImportJson: (raw: string) => boolean;
}

export const SavesModal: React.FC<SavesModalProps> = ({
  open,
  slots,
  currentSceneTitle,
  onClose,
  onSaveToSlot,
  onLoadFromSlot,
  onDeleteSlot,
  onExportJson,
  onImportJson,
}) => {
  const fileInputRef = useRef<HTMLInputElement>(null);
  const [statusMsg, setStatusMsg] = useState<string | null>(null);

  if (!open) return null;

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      const ok = onImportJson(String(reader.result ?? ''));
      setStatusMsg(ok ? 'Save file loaded.' : 'Invalid save file format.');
    };
    reader.readAsText(file);
    e.target.value = '';
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="saves-modal-title"
    >
      <div className="w-full max-w-lg rounded-2xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] p-6 shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cyoa-border)] pb-4">
          <div>
            <h2 id="saves-modal-title" className="font-display text-xl font-semibold text-[var(--cyoa-text)]">
              Story Saves
            </h2>
            <p className="mt-1 text-xs text-[var(--cyoa-text-muted)]">
              Current passage: {currentSceneTitle}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close saves dialog"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--cyoa-border)] text-[var(--cyoa-text-secondary)] hover:bg-[var(--cyoa-surface-hover)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-5 space-y-3">
          {slots.map((slot, index) => (
            <div
              key={index}
              className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] px-4 py-3"
            >
              <div className="min-w-0">
                <p className="text-xs font-medium text-[var(--cyoa-text-muted)]">
                  Slot {index + 1}
                </p>
                {slot ? (
                  <>
                    <p className="truncate text-sm font-medium text-[var(--cyoa-text)]">
                      {slot.sceneTitle}
                    </p>
                    <p className="text-xs tabular-nums text-[var(--cyoa-text-muted)]">
                      {new Date(slot.timestamp).toLocaleString()}
                    </p>
                  </>
                ) : (
                  <p className="text-sm text-[var(--cyoa-text-muted)]">Empty slot</p>
                )}
              </div>

              <div className="flex items-center gap-2 shrink-0">
                <button
                  type="button"
                  onClick={() => {
                    onSaveToSlot(index);
                    setStatusMsg(`Saved to Slot ${index + 1}.`);
                  }}
                  className="rounded-lg border border-[var(--cyoa-border-strong)] bg-[var(--cyoa-surface-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--cyoa-text)] hover:bg-[var(--cyoa-surface-hover)]"
                >
                  Save
                </button>
                {slot && (
                  <>
                    <button
                      type="button"
                      onClick={() => {
                        onLoadFromSlot(index);
                        onClose();
                      }}
                      className="rounded-lg bg-[var(--cyoa-accent)] px-3 py-1.5 text-xs font-medium text-[var(--cyoa-accent-text)] hover:bg-[var(--cyoa-accent-hover)]"
                    >
                      Load
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        onDeleteSlot(index);
                        setStatusMsg(`Cleared Slot ${index + 1}.`);
                      }}
                      aria-label={`Delete slot ${index + 1}`}
                      className="flex h-8 w-8 items-center justify-center rounded-lg border border-[var(--cyoa-border)] text-[var(--cyoa-text-muted)] hover:text-[var(--cyoa-danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </>
                )}
              </div>
            </div>
          ))}
        </div>

        <div className="mt-5 flex flex-wrap items-center justify-between gap-3 border-t border-[var(--cyoa-border)] pt-4">
          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onExportJson}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cyoa-border)] px-3 py-1.5 text-xs font-medium text-[var(--cyoa-text)] hover:bg-[var(--cyoa-surface-hover)]"
            >
              <Download className="h-3.5 w-3.5" aria-hidden="true" />
              Export JSON
            </button>
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--cyoa-border)] px-3 py-1.5 text-xs font-medium text-[var(--cyoa-text)] hover:bg-[var(--cyoa-surface-hover)]"
            >
              <Upload className="h-3.5 w-3.5" aria-hidden="true" />
              Import JSON
            </button>
            <input
              ref={fileInputRef}
              type="file"
              accept="application/json"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>
          {statusMsg && (
            <p className="text-xs text-[var(--cyoa-text-secondary)]">{statusMsg}</p>
          )}
        </div>
      </div>
    </div>
  );
};
