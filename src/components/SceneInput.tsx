import React, { useId, useState } from 'react';
import { Check } from 'lucide-react';
import { interpolateText } from '../engine/expression';
import { formatNameCapitalization, shouldAutoCapitalizeInput } from '../engine/textFormat';
import type { SceneBlock, VariableOperation, VariableStore } from '../engine/types';

type InputBlock = Extract<SceneBlock, { type: 'input' }>;

interface SceneInputProps {
  block: InputBlock;
  variables: VariableStore;
  visits: Record<string, number>;
  onChangeVariable: (key: string, value: string) => void;
  onSubmitBlock: (
    key: string,
    value: string,
    effects?: VariableOperation[],
    target?: string
  ) => void;
}

export const SceneInput: React.FC<SceneInputProps> = ({
  block,
  variables,
  visits,
  onChangeVariable,
  onSubmitBlock,
}) => {
  const inputId = useId();
  const cleanKey = block.var.startsWith('$') ? block.var.slice(1) : block.var;
  const shouldCapitalize = shouldAutoCapitalizeInput({
    varName: cleanKey,
    label: block.label,
    multiline: block.multiline,
    capitalize: block.capitalize,
  });
  const rawStored = variables[cleanKey];
  const rawValue =
    rawStored !== undefined
      ? String(rawStored)
      : block.defaultValue ?? '';
  const currentValue = shouldCapitalize ? formatNameCapitalization(rawValue) : rawValue;

  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [savedFeedback, setSavedFeedback] = useState(false);

  const labelText = interpolateText(block.label, variables, visits);
  const placeholderText = block.placeholder
    ? interpolateText(block.placeholder, variables, visits)
    : undefined;
  const helpText = block.helpText
    ? interpolateText(block.helpText, variables, visits)
    : undefined;

  const hasSubmitButton = Boolean(block.submitLabel || block.target);

  const handleChange = (val: string) => {
    setErrorMsg(null);
    setSavedFeedback(false);
    const nextVal = shouldCapitalize ? formatNameCapitalization(val) : val;
    onChangeVariable(cleanKey, nextVal);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = currentValue.trim();
    if (block.required && !trimmed) {
      setErrorMsg('Please enter a response before continuing.');
      return;
    }
    const finalValue = shouldCapitalize ? formatNameCapitalization(trimmed) : trimmed;
    setErrorMsg(null);
    onSubmitBlock(cleanKey, finalValue, block.effects, block.target);
    if (!block.target) {
      setSavedFeedback(true);
    }
  };

  return (
    <form
      onSubmit={handleSubmit}
      className="clear-both my-6 rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-5"
    >
      <div className="flex items-baseline justify-between gap-4">
        <label
          htmlFor={inputId}
          className="text-sm font-semibold text-[var(--cyoa-text)]"
        >
          {labelText}
        </label>
        {block.maxLength !== undefined && (
          <span className="font-mono-code text-xs tabular-nums text-[var(--cyoa-text-muted)]">
            {currentValue.length} / {block.maxLength}
          </span>
        )}
      </div>

      <div
        className={`mt-3 flex gap-2.5 ${
          block.multiline || !hasSubmitButton ? 'flex-col' : 'flex-col sm:flex-row sm:items-center'
        }`}
      >
        {block.multiline ? (
          <textarea
            id={inputId}
            rows={3}
            value={currentValue}
            maxLength={block.maxLength}
            placeholder={placeholderText}
            onChange={(e) => handleChange(e.target.value)}
            className="w-full rounded-lg border border-[var(--cyoa-border-strong)] bg-[var(--cyoa-surface-elevated)] px-3.5 py-2.5 text-[15px] leading-relaxed text-[var(--cyoa-text)] placeholder:text-[var(--cyoa-text-muted)] focus:border-[var(--cyoa-accent)] focus:outline-none"
          />
        ) : (
          <input
            id={inputId}
            type="text"
            value={currentValue}
            maxLength={block.maxLength}
            placeholder={placeholderText}
            autoCapitalize={shouldCapitalize ? 'words' : undefined}
            onChange={(e) => handleChange(e.target.value)}
            className="min-h-[42px] flex-1 rounded-lg border border-[var(--cyoa-border-strong)] bg-[var(--cyoa-surface-elevated)] px-3.5 py-2 text-[15px] text-[var(--cyoa-text)] placeholder:text-[var(--cyoa-text-muted)] focus:border-[var(--cyoa-accent)] focus:outline-none"
          />
        )}

        {hasSubmitButton && (
          <div className="flex items-center gap-3 shrink-0">
            <button
              type="submit"
              className="inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-lg bg-[var(--cyoa-accent)] px-4 py-2 text-xs font-medium text-[var(--cyoa-accent-text)] transition-colors duration-150 hover:bg-[var(--cyoa-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cyoa-accent)] whitespace-nowrap"
            >
              {savedFeedback && !block.target ? (
                <>
                  <Check className="h-3.5 w-3.5" aria-hidden="true" />
                  Saved
                </>
              ) : (
                block.submitLabel ?? (block.target ? 'Continue' : 'Save')
              )}
            </button>
          </div>
        )}
      </div>

      {errorMsg && (
        <p className="mt-2 text-xs font-medium text-[var(--cyoa-danger)]" role="alert">
          {errorMsg}
        </p>
      )}

      {!errorMsg && helpText && (
        <p className="mt-2 text-xs leading-relaxed text-[var(--cyoa-text-muted)]">
          {helpText}
        </p>
      )}
    </form>
  );
};
