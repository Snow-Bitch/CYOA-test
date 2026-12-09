import React from 'react';
import { X } from 'lucide-react';

interface AuthorGuideModalProps {
  open: boolean;
  onClose: () => void;
}

export const AuthorGuideModal: React.FC<AuthorGuideModalProps> = ({ open, onClose }) => {
  if (!open) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-[2px]"
      role="dialog"
      aria-modal="true"
      aria-labelledby="author-guide-title"
    >
      <div className="flex max-h-[85vh] w-full max-w-2xl flex-col rounded-2xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface-elevated)] shadow-xl">
        <div className="flex items-start justify-between gap-4 border-b border-[var(--cyoa-border)] px-6 py-4">
          <div>
            <h2 id="author-guide-title" className="font-display text-xl font-semibold text-[var(--cyoa-text)]">
              Story Authoring Quick Reference
            </h2>
            <p className="mt-0.5 text-xs text-[var(--cyoa-text-muted)]">
              Full documentation is saved in Story_README.md at the project root.
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close author guide"
            className="flex h-9 w-9 items-center justify-center rounded-lg border border-[var(--cyoa-border)] text-[var(--cyoa-text-secondary)] hover:bg-[var(--cyoa-surface-hover)]"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="flex-1 space-y-5 overflow-y-auto p-6 text-sm leading-relaxed text-[var(--cyoa-text)]">
          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">1. Where to Save Files</h3>
            <ul className="space-y-1.5 text-xs text-[var(--cyoa-text-secondary)]">
              <li>
                <code className="font-mono-code text-[var(--cyoa-text)]">src/stories/scenes/*.json</code> — Save each scene as a JSON file here. All files are loaded automatically.
              </li>
              <li>
                <code className="font-mono-code text-[var(--cyoa-text)]">src/stories/story.config.json</code> — Set the story title, start scene ID, initial variables, and sidebar stats.
              </li>
              <li>
                <code className="font-mono-code text-[var(--cyoa-text)]">public/stories/images/</code> — Drop scene artwork here and reference it as <code className="font-mono-code">/stories/images/your-file.jpg</code>.
              </li>
            </ul>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">2. Creating & Altering Variables</h3>
            <p className="text-xs text-[var(--cyoa-text-secondary)]">
              Variables can be initialized in <code className="font-mono-code">story.config.json</code> or created on the fly inside any scene using <code className="font-mono-code">onEnter</code>, <code className="font-mono-code">onFirstVisit</code>, choice <code className="font-mono-code">effects</code>, or inline <code className="font-mono-code">{'<<set ...>>'}</code> tags.
            </p>
            <pre className="font-mono-code overflow-x-auto rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-3.5 text-xs leading-relaxed text-[var(--cyoa-text)]">
{`"effects": [
  "$hasKey = true",
  "$gold += 15",
  "$clues.push(\\"Brass Key\\")"
]`}
            </pre>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">3. Inserting Images & Conditionals</h3>
            <p className="text-xs text-[var(--cyoa-text-secondary)]">
              Use <code className="font-mono-code">heroImage</code>, <code className="font-mono-code">{'{ "type": "image", "layout": "center | full | float-left | float-right" }'}</code> blocks, or inline markdown <code className="font-mono-code">![Alt](/stories/images/art.jpg "Caption")</code>.
            </p>
            <pre className="font-mono-code overflow-x-auto rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-3.5 text-xs leading-relaxed text-[var(--cyoa-text)]">
{`<<if $hasKey>>You unlock the door.<<else>>It is bolted shut.<</if>>
Current gold: {{gold}}`}
            </pre>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">4. Free Text Input Into Variables</h3>
            <p className="text-xs text-[var(--cyoa-text-secondary)]">
              Add an <code className="font-mono-code">{'{ "type": "input" }'}</code> block to save player-typed text directly into any variable (supports <code className="font-mono-code">multiline</code>, <code className="font-mono-code">required</code>, <code className="font-mono-code">submitLabel</code>, and optional <code className="font-mono-code">target</code> scene jump).
            </p>
            <pre className="font-mono-code overflow-x-auto rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-3.5 text-xs leading-relaxed text-[var(--cyoa-text)]">
{`{
  "type": "input",
  "var": "playerName",
  "label": "Enter your name",
  "placeholder": "e.g., Clara Vance",
  "submitLabel": "Confirm"
}`}
            </pre>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">5. Text Formatting</h3>
            <p className="text-xs text-[var(--cyoa-text-secondary)]">
              Use inline tags like <code className="font-mono-code">[red]...[/red]</code>, <code className="font-mono-code">[lg]...[/lg]</code>, <code className="font-mono-code">[sm]...[/sm]</code>, <code className="font-mono-code">**bold**</code>, <code className="font-mono-code">*italic*</code>, <code className="font-mono-code">__underline__</code>, or <code className="font-mono-code">[style color=red size=lg bold]...[/style]</code>, or add a <code className="font-mono-code">"style"</code> object on any text or note block.
            </p>
            <pre className="font-mono-code overflow-x-auto rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-3.5 text-xs leading-relaxed text-[var(--cyoa-text)]">
{`[red]**Denied.**[/red] [sm][muted]Badge #402 invalid[/muted][/sm]
[style color=blue size=xl bold]Chapter Two[/style]`}
            </pre>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">6. Math in Conditionals &amp; Randomness</h3>
            <p className="text-xs text-[var(--cyoa-text-secondary)]">
              Use <code className="font-mono-code">+ - * / % ( )</code> and math helpers (<code className="font-mono-code">round</code>, <code className="font-mono-code">floor</code>, <code className="font-mono-code">ceil</code>, <code className="font-mono-code">abs</code>, <code className="font-mono-code">min</code>, <code className="font-mono-code">max</code>, <code className="font-mono-code">clamp</code>) plus randomness (<code className="font-mono-code">random</code>, <code className="font-mono-code">chance</code>, <code className="font-mono-code">either</code>, <code className="font-mono-code">roll</code>, <code className="font-mono-code">dice</code>) in conditions, <code className="font-mono-code">effects</code>, <code className="font-mono-code">{'<<set ...>>'}</code>, and <code className="font-mono-code">{'{{...}}'}</code>.
            </p>
            <pre className="font-mono-code overflow-x-auto rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-3.5 text-xs leading-relaxed text-[var(--cyoa-text)]">
{`<<if ($iq + $bonus) >= 120 and chance(60)>>You spot the hidden flaw.<<endif>>
"effects": ["$damage = dice(2, 6) + floor($strength / 2)"]`}
            </pre>
          </section>

          <section className="space-y-2">
            <h3 className="font-display text-base font-semibold">7. Journal &amp; Active Quests</h3>
            <p className="text-xs text-[var(--cyoa-text-secondary)]">
              Track ongoing objectives in the sidebar Journal with <code className="font-mono-code">questAdd</code>, <code className="font-mono-code">questHint</code>, <code className="font-mono-code">questUpdate</code>, and <code className="font-mono-code">questComplete</code> (or structured JSON ops). Quests show a summary and a progression hint.
            </p>
            <pre className="font-mono-code overflow-x-auto rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] p-3.5 text-xs leading-relaxed text-[var(--cyoa-text)]">
{`"effects": [
  "questAdd(\\"hotel\\", \\"Hotel Stay\\", \\"Pick a room for the week.\\", \\"Meet Ryan in the lobby.\\")",
  "questHint(\\"hotel\\", \\"Save $280 for a separate room.\\")",
  "questComplete(\\"hotel\\")"
]`}
            </pre>
          </section>
        </div>
      </div>
    </div>
  );
};
