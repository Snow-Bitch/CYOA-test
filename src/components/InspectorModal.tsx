import React, { useState } from 'react';
import { Plus, Trash2, X } from 'lucide-react';
import { formatVariableValue } from '../engine/variables';
import type { Scene, StoryDiagnostic, VariableStore, VariableValue } from '../engine/types';

interface InspectorModalProps {
  open: boolean;
  variables: VariableStore;
  currentSceneId: string;
  scenes: Record<string, Scene>;
  diagnostics: StoryDiagnostic[];
  onClose: () => void;
  onSetVariable: (key: string, value: VariableValue) => void;
  onDeleteVariable: (key: string) => void;
  onJumpToScene: (sceneId: string) => void;
}

export const InspectorModal: React.FC<InspectorModalProps> = ({
  open,
  variables,
  currentSceneId,
  scenes,
  diagnostics,
  onClose,
  onSetVariable,
  onDeleteVariable,
  onJumpToScene,
}) => {
  const [newKey, setNewKey] = useState('');
  const [newType, setNewType] = useState<'string' | 'number' | 'boolean' | 'list'>('string');
  const [newValue, setNewValue] = useState('');

  if (!open) return null;

  const handleAddVariable = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanKey = newKey.trim().replace(/^\$/, '');
    if (!cleanKey) return;

    let parsed: VariableValue = newValue;
    if (newType === 'number') {
      parsed = Number(newValue || 0);
    } else if (newType === 'boolean') {
      parsed = newValue.trim().toLowerCase() === 'true';
    } else if (newType === 'list') {
      parsed = newValue
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean);
    }

    onSetVariable(cleanKey, parsed);
    setNewKey('');
    setNewValue('');
  };

  const sceneList = Object.values(scenes).sort((a, b) => a.id.localeCompare(b.id));
  const varEntries = Object.entries(variables).sort(([a], [b]) => a.localeCompare(b));

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="inspector-modal-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cyoa-border)] px-6 py-4">
          <div>
            <h2 id="inspector-modal-title" className="font-display text-xl font-semibold text-[var(--cyoa-text)]">
              Variables & Scene Inspector
            </h2>
            <p className="mt-0.5 text-xs text-[var(--cyoa-text-muted)]">
              Inspect live state, create test variables, or jump between loaded scenes.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close inspector"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--cyoa-border)] text-[var(--cyoa-text-secondary)] hover:bg-[var(--cyoa-surface-hover)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-6 overflow-y-auto p-6">
          {/* Diagnostics if any */}
          {diagnostics.length > 0 && (
            <div className="rounded-xl border border-[var(--cyoa-border-strong)] bg-[var(--cyoa-surface)] p-4">
              <p className="mb-2 text-xs font-semibold text-[var(--cyoa-danger)]">
                Scene Validation Notices ({diagnostics.length})
              </p>
              <ul className="space-y-1 text-xs text-[var(--cyoa-text-secondary)]">
                {diagnostics.map((d, i) => (
                  <li key={i}>
                    <span className="font-mono-code font-medium">{d.sceneId}</span> — {d.message}
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Create / Update Variable */}
          <form onSubmit={handleAddVariable} className="space-y-3">
            <p className="text-xs font-semibold text-[var(--cyoa-text-secondary)]">
              Create or Set Variable
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-12">
              <input
                type="text"
                placeholder="Variable name"
                value={newKey}
                onChange={(e) => setNewKey(e.target.value)}
                className="sm:col-span-4 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-bg)] px-3 py-2 text-xs text-[var(--cyoa-text)] focus:border-[var(--cyoa-accent)] focus:outline-none"
              />
              <select
                value={newType}
                onChange={(e) => setNewType(e.target.value as 'string' | 'number' | 'boolean' | 'list')}
                className="sm:col-span-3 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-bg)] px-2.5 py-2 text-xs text-[var(--cyoa-text)] focus:border-[var(--cyoa-accent)] focus:outline-none"
              >
                <option value="string">Text</option>
                <option value="number">Number</option>
                <option value="boolean">Boolean</option>
                <option value="list">List (comma)</option>
              </select>
              <input
                type="text"
                placeholder={newType === 'boolean' ? 'true or false' : 'Value'}
                value={newValue}
                onChange={(e) => setNewValue(e.target.value)}
                className="sm:col-span-3 rounded-lg border border-[var(--cyoa-border)] bg-[var(--cyoa-bg)] px-3 py-2 text-xs text-[var(--cyoa-text)] focus:border-[var(--cyoa-accent)] focus:outline-none"
              />
              <button
                type="submit"
                className="sm:col-span-2 inline-flex items-center justify-center gap-1 rounded-lg bg-[var(--cyoa-accent)] px-3 py-2 text-xs font-medium text-[var(--cyoa-accent-text)] hover:bg-[var(--cyoa-accent-hover)]"
              >
                <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                Set
              </button>
            </div>
          </form>

          {/* Current Variables Table */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--cyoa-text-secondary)]">
              Active Variables ({varEntries.length})
            </p>
            {varEntries.length === 0 ? (
              <p className="text-xs text-[var(--cyoa-text-muted)]">No variables defined yet.</p>
            ) : (
              <div className="divide-y divide-[var(--cyoa-border)] rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)]">
                {varEntries.map(([key, val]) => (
                  <div
                    key={key}
                    className="flex items-center justify-between gap-3 px-4 py-2.5 text-xs"
                  >
                    <div className="flex min-w-0 items-center gap-3">
                      <span className="font-mono-code font-medium text-[var(--cyoa-text)]">
                        ${key}
                      </span>
                      <span className="text-[var(--cyoa-text-muted)]">
                        {Array.isArray(val) ? 'list' : typeof val}
                      </span>
                    </div>
                    <div className="flex items-center gap-3">
                      <span className="font-mono-code tabular-nums text-[var(--cyoa-text-secondary)]">
                        {formatVariableValue(val)}
                      </span>
                      <button
                        type="button"
                        onClick={() => onDeleteVariable(key)}
                        aria-label={`Delete variable ${key}`}
                        className="text-[var(--cyoa-text-muted)] hover:text-[var(--cyoa-danger)]"
                      >
                        <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {/* Loaded Scenes List */}
          <div className="space-y-2">
            <p className="text-xs font-semibold text-[var(--cyoa-text-secondary)]">
              Loaded Scenes ({sceneList.length})
            </p>
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              {sceneList.map((scene) => {
                const isCurrent = scene.id === currentSceneId;
                return (
                  <button
                    key={scene.id}
                    type="button"
                    onClick={() => {
                      onJumpToScene(scene.id);
                      onClose();
                    }}
                    className={`flex flex-col items-start rounded-xl border px-3.5 py-2.5 text-left transition-colors ${
                      isCurrent
                        ? 'border-[var(--cyoa-accent)] bg-[var(--cyoa-accent-soft)]'
                        : 'border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] hover:bg-[var(--cyoa-surface-hover)]'
                    }`}
                  >
                    <span className="font-mono-code text-[11px] text-[var(--cyoa-text-muted)]">
                      {scene.id}
                    </span>
                    <span className="mt-0.5 text-xs font-medium text-[var(--cyoa-text)]">
                      {scene.title}
                    </span>
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
