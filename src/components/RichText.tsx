import React from 'react';
import { processPassageDirectives } from '../engine/expression';
import type { VariableStore } from '../engine/types';
import { SceneImage } from './SceneImage';

interface RichTextProps {
  content: string;
  variables: VariableStore;
  visits: Record<string, number>;
  onZoomImage?: (src: string, alt: string, caption?: string) => void;
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  // Matches **bold**, *italic*, or `code`
  const tokenRegex = /(\*\*[^*]+\*\*|\*[^*]+\*|`[^`]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = tokenRegex.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-[var(--cyoa-text)]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="font-mono-code rounded border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] px-1.5 py-0.5 text-[0.875em]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

export const RichText: React.FC<RichTextProps> = ({
  content,
  variables,
  visits,
  onZoomImage,
}) => {
  const { text } = processPassageDirectives(content, variables, visits);
  if (!text) return null;

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  return (
    <div className="space-y-4">
      {paragraphs.map((para, idx) => {
        // Standalone markdown image line: ![alt](src "optional caption")
        const imgMatch = para.match(/^!\[([^\]]*)\]\(([^\s")]+)(?:\s+"([^"]*)")?\)$/);
        if (imgMatch) {
          const [, alt, src, caption] = imgMatch;
          return (
            <SceneImage
              key={idx}
              src={src}
              alt={alt || 'Scene illustration'}
              caption={caption}
              layout="center"
              onZoom={onZoomImage}
            />
          );
        }

        // Horizontal rule
        if (para === '---' || para === '***') {
          return <hr key={idx} className="my-6 border-t border-[var(--cyoa-border)]" />;
        }

        // Editorial blockquote (no thick left border — subtle elevated surface + serif italic)
        if (para.startsWith('>')) {
          const quoteText = para
            .split('\n')
            .map((line) => line.replace(/^>\s?/, ''))
            .join(' ');
          return (
            <blockquote
              key={idx}
              className="font-display rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] px-6 py-4 text-center text-base leading-relaxed text-[var(--cyoa-text)]"
            >
              {renderInlineFormatting(quoteText)}
            </blockquote>
          );
        }

        // Standard paragraph with single-newline line breaks preserved
        const lines = para.split('\n');
        return (
          <p key={idx} className="leading-[1.75] text-[var(--cyoa-text)]">
            {lines.map((line, lIdx) => (
              <React.Fragment key={lIdx}>
                {renderInlineFormatting(line)}
                {lIdx < lines.length - 1 && <br />}
              </React.Fragment>
            ))}
          </p>
        );
      })}
    </div>
  );
};
