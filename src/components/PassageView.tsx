import React from 'react';
import { ArrowRight, Lock, RotateCcw, Undo2 } from 'lucide-react';
import { createSeededRng, interpolateText } from '../engine/expression';
import { evaluateCondition, resolveSceneBlocks } from '../engine/variables';
import type { Scene, SceneChoice, VariableOperation, VariableStore } from '../engine/types';
import { resolveCharacter } from '../stories/characters';
import { RichText } from './RichText';
import { SceneImage } from './SceneImage';
import { SceneInput } from './SceneInput';

interface PassageViewProps {
  scene: Scene;
  variables: VariableStore;
  visits: Record<string, number>;
  frameSeed?: number;
  fontSize: 'sm' | 'md' | 'lg';
  canGoBack: boolean;
  onSelectChoice: (choice: SceneChoice) => void;
  onChangeVariable: (key: string, value: string) => void;
  onSubmitInputBlock: (
    key: string,
    value: string,
    effects?: VariableOperation[],
    target?: string
  ) => void;
  onGoBack: () => void;
  onRestart: () => void;
  onZoomImage: (src: string, alt: string, caption?: string) => void;
}

const FONT_SIZE_CLASS: Record<'sm' | 'md' | 'lg', string> = {
  sm: 'text-[15px]',
  md: 'text-[17px]',
  lg: 'text-[19px]',
};

export const PassageView: React.FC<PassageViewProps> = ({
  scene,
  variables,
  visits,
  frameSeed = 1,
  fontSize,
  canGoBack,
  onSelectChoice,
  onChangeVariable,
  onSubmitInputBlock,
  onGoBack,
  onRestart,
  onZoomImage,
}) => {
  const headerRng = createSeededRng(frameSeed + 200000);
  const resolvedBlocks = resolveSceneBlocks(scene.blocks, variables, visits, frameSeed);
  const visibleChoices = scene.choices
    .map((choice, idx) => {
      const choiceRng = createSeededRng(frameSeed + 100000 + idx * 7919);
      const passed = evaluateCondition(choice.condition, variables, visits, choiceRng);
      return { choice, passed, choiceRng };
    })
    .filter(({ choice, passed }) => passed || choice.whenFailed === 'disable');

  return (
    <article
      key={`${scene.id}-${visits[scene.id] ?? 1}`}
      className="animate-passage-enter mx-auto w-full max-w-[70ch]"
    >
      {/* Scene Header */}
      <header className="mb-7 border-b border-[var(--cyoa-border)] pb-5">
        {scene.chapter && (
          <p className="mb-2 text-xs font-medium tracking-wide text-[var(--cyoa-text-muted)]">
            {interpolateText(scene.chapter, variables, visits, headerRng)}
          </p>
        )}
        <h1 className="font-display text-balance text-3xl font-semibold tracking-tight text-[var(--cyoa-text)] sm:text-[2.25rem] sm:leading-[1.18]">
          {interpolateText(scene.title, variables, visits, headerRng)}
        </h1>
      </header>

      {/* Optional Hero Image */}
      {scene.heroImage && (
        <div className="mb-7">
          <SceneImage
            src={scene.heroImage.src}
            alt={scene.heroImage.alt}
            caption={scene.heroImage.caption}
            aspect={scene.heroImage.aspect ?? '16:9'}
            layout="full"
            onZoom={onZoomImage}
          />
        </div>
      )}

      {/* Scene Content Blocks */}
      <div className={`space-y-5 clearfix ${FONT_SIZE_CLASS[fontSize]}`}>
        {resolvedBlocks.map(({ block, sourceIndex }, renderIdx) => {
          const blockRng = createSeededRng(frameSeed + sourceIndex * 7919);
          const blockKey = `${sourceIndex}-${renderIdx}`;

          if (block.type === 'text') {
            return (
              <RichText
                key={blockKey}
                content={block.content}
                variables={variables}
                visits={visits}
                blockStyle={block.style}
                rng={blockRng}
                onZoomImage={onZoomImage}
              />
            );
          }

          if (block.type === 'speech') {
            const character = resolveCharacter(block.speaker, variables as Record<string, unknown>);
            const displayName = block.name
              ? interpolateText(block.name, variables, visits, blockRng)
              : character.name;
            return (
              <div
                key={blockKey}
                className="clear-both flex gap-3 sm:gap-4 my-5"
              >
                <div className="shrink-0">
                  {character.portrait ? (
                    <img
                      src={character.portrait}
                      alt={displayName}
                      className="h-12 w-12 sm:h-14 sm:w-14 rounded-full object-cover object-top ring-2 ring-[var(--cyoa-border)] bg-[var(--cyoa-surface)]"
                    />
                  ) : (
                    <div
                      className="h-12 w-12 sm:h-14 sm:w-14 rounded-full ring-2 ring-[var(--cyoa-border)] bg-[var(--cyoa-surface)] flex items-center justify-center text-sm font-semibold text-[var(--cyoa-text-muted)]"
                      aria-hidden="true"
                    >
                      {displayName.charAt(0).toUpperCase()}
                    </div>
                  )}
                </div>
                <div className="min-w-0 flex-1">
                  <p
                    className="mb-1 text-xs font-semibold tracking-wide"
                    style={{ color: character.color ?? 'var(--cyoa-text-secondary)' }}
                  >
                    {displayName}
                  </p>
                  <div className="text-[var(--cyoa-text)] leading-relaxed">
                    <RichText
                      content={block.content}
                      variables={variables}
                      visits={visits}
                      rng={blockRng}
                      onZoomImage={onZoomImage}
                    />
                  </div>
                </div>
              </div>
            );
          }

          if (block.type === 'image') {
            return (
              <SceneImage
                key={blockKey}
                src={block.src}
                alt={block.alt}
                caption={block.caption}
                layout={block.layout ?? 'center'}
                aspect={block.aspect ?? 'auto'}
                onZoom={onZoomImage}
              />
            );
          }

          if (block.type === 'note') {
            const noteTitleRng = createSeededRng(frameSeed + 300000 + sourceIndex * 7919);
            return (
              <aside
                key={blockKey}
                className="clear-both my-6 rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-5"
              >
                {block.title && (
                  <p className="mb-2 text-xs font-semibold tracking-wide text-[var(--cyoa-text-secondary)]">
                    {interpolateText(block.title, variables, visits, noteTitleRng)}
                  </p>
                )}
                <div className="text-[15px] text-[var(--cyoa-text)]">
                  <RichText
                    content={block.content}
                    variables={variables}
                    visits={visits}
                    blockStyle={block.style}
                    rng={blockRng}
                    onZoomImage={onZoomImage}
                  />
                </div>
              </aside>
            );
          }

          if (block.type === 'divider') {
            const dividerRng = createSeededRng(frameSeed + 300000 + sourceIndex * 7919);
            return (
              <div key={blockKey} className="clear-both my-8 flex items-center gap-4">
                <div className="h-px flex-1 bg-[var(--cyoa-border)]" />
                {block.label && (
                  <span className="text-xs font-medium text-[var(--cyoa-text-muted)]">
                    {interpolateText(block.label, variables, visits, dividerRng)}
                  </span>
                )}
                <div className="h-px flex-1 bg-[var(--cyoa-border)]" />
              </div>
            );
          }

          if (block.type === 'input') {
            return (
              <SceneInput
                key={blockKey}
                block={block}
                variables={variables}
                visits={visits}
                onChangeVariable={onChangeVariable}
                onSubmitBlock={onSubmitInputBlock}
              />
            );
          }

          return null;
        })}
      </div>

      {/* Choices or Ending */}
      <section aria-label="Story choices" className="clear-both mt-10 pt-6 border-t border-[var(--cyoa-border)]">
        {scene.isEnding ? (
          <div className="rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-6">
            <p className="text-xs font-medium text-[var(--cyoa-text-muted)]">
              Story Conclusion
            </p>
            <h2 className="font-display mt-1 text-xl font-semibold text-[var(--cyoa-text)]">
              {scene.endingTitle ?? 'The End'}
            </h2>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={onRestart}
                className="inline-flex min-h-[42px] items-center gap-2 rounded-lg bg-[var(--cyoa-accent)] px-4 py-2 text-sm font-medium text-[var(--cyoa-accent-text)] transition-colors duration-150 hover:bg-[var(--cyoa-accent-hover)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cyoa-accent)] whitespace-nowrap shrink-0"
              >
                <RotateCcw className="h-4 w-4" aria-hidden="true" />
                Play Again
              </button>
              {canGoBack && (
                <button
                  type="button"
                  onClick={onGoBack}
                  className="inline-flex min-h-[42px] items-center gap-2 rounded-lg border border-[var(--cyoa-border-strong)] bg-[var(--cyoa-surface-elevated)] px-4 py-2 text-sm font-medium text-[var(--cyoa-text)] transition-colors duration-150 hover:bg-[var(--cyoa-surface-hover)] whitespace-nowrap shrink-0"
                >
                  <Undo2 className="h-4 w-4" aria-hidden="true" />
                  Step Back
                </button>
              )}
            </div>
          </div>
        ) : (
          <div className="space-y-3">
            {visibleChoices.map(({ choice, passed, choiceRng }, idx) => {
              const label = interpolateText(choice.label, variables, visits, choiceRng);
              const sublabel = choice.sublabel
                ? interpolateText(choice.sublabel, variables, visits, choiceRng)
                : undefined;

              if (!passed) {
                return (
                  <div
                    key={choice.id ?? idx}
                    aria-disabled="true"
                    className="flex min-h-[48px] items-start justify-between gap-4 rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)]/70 px-5 py-3.5 opacity-65"
                  >
                    <div className="min-w-0">
                      <p className="text-[15px] font-medium text-[var(--cyoa-text-secondary)]">
                        {label}
                      </p>
                      {choice.lockedReason && (
                        <p className="mt-1 text-xs text-[var(--cyoa-text-muted)]">
                          {interpolateText(choice.lockedReason, variables, visits, choiceRng)}
                        </p>
                      )}
                    </div>
                    <Lock
                      className="mt-0.5 h-4 w-4 shrink-0 text-[var(--cyoa-text-muted)]"
                      aria-hidden="true"
                    />
                  </div>
                );
              }

              return (
                <button
                  key={choice.id ?? idx}
                  type="button"
                  onClick={() => onSelectChoice(choice)}
                  className="group flex min-h-[48px] w-full items-center justify-between gap-4 rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] px-5 py-3.5 text-left transition-all duration-150 hover:border-[var(--cyoa-accent)] hover:bg-[var(--cyoa-accent-soft)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--cyoa-accent)]"
                >
                  <div className="min-w-0">
                    <span className="block text-[15px] font-medium text-[var(--cyoa-text)] transition-colors group-hover:text-[var(--cyoa-accent)]">
                      {label}
                    </span>
                    {sublabel && (
                      <span className="mt-0.5 block text-xs text-[var(--cyoa-text-muted)]">
                        {sublabel}
                      </span>
                    )}
                  </div>
                  <ArrowRight
                    className="h-4 w-4 shrink-0 text-[var(--cyoa-text-muted)] transition-transform duration-150 group-hover:translate-x-0.5 group-hover:text-[var(--cyoa-accent)]"
                    aria-hidden="true"
                  />
                </button>
              );
            })}
          </div>
        )}
      </section>
    </article>
  );
};
