import React from 'react';
import { processPassageDirectives } from '../engine/expression';
import type { TextBlockStyle, VariableStore } from '../engine/types';
import { SceneImage } from './SceneImage';

interface RichTextProps {
  content: string;
  variables: VariableStore;
  visits: Record<string, number>;
  blockStyle?: TextBlockStyle;
  rng?: () => number;
  onZoomImage?: (src: string, alt: string, caption?: string) => void;
}

const NAMED_COLORS: Record<string, string> = {
  red: 'var(--cyoa-color-red)',
  crimson: 'var(--cyoa-color-red)',
  blue: 'var(--cyoa-color-blue)',
  green: 'var(--cyoa-color-green)',
  amber: 'var(--cyoa-color-amber)',
  gold: 'var(--cyoa-color-amber)',
  yellow: 'var(--cyoa-color-amber)',
  purple: 'var(--cyoa-color-purple)',
  violet: 'var(--cyoa-color-purple)',
  pink: 'var(--cyoa-color-pink)',
  rose: 'var(--cyoa-color-pink)',
  muted: 'var(--cyoa-text-muted)',
  gray: 'var(--cyoa-text-muted)',
  grey: 'var(--cyoa-text-muted)',
  accent: 'var(--cyoa-accent)',
};

const SIZE_PRESETS: Record<string, string> = {
  xs: '0.78em',
  sm: '0.875em',
  small: '0.875em',
  md: '1em',
  base: '1em',
  lg: '1.2em',
  large: '1.2em',
  xl: '1.45em',
  huge: '1.45em',
  '2xl': '1.75em',
};

function sanitizeColor(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '');
  const lower = trimmed.toLowerCase();
  if (lower in NAMED_COLORS) {
    return NAMED_COLORS[lower];
  }
  if (/^#([0-9a-f]{3}|[0-9a-f]{4}|[0-9a-f]{6}|[0-9a-f]{8})$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^(rgb|hsl)a?\(\s*[\d.\s,%/-]+\)$/i.test(trimmed)) {
    return trimmed;
  }
  if (/^[a-z]{3,20}$/i.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function sanitizeSize(raw: string | undefined): string | undefined {
  if (!raw) return undefined;
  const trimmed = raw.trim().replace(/^["']|["']$/g, '').toLowerCase();
  if (trimmed in SIZE_PRESETS) {
    return SIZE_PRESETS[trimmed];
  }
  if (/^\d+(\.\d+)?(px|rem|em|%)$/.test(trimmed)) {
    return trimmed;
  }
  return undefined;
}

function resolveBlockStyleProps(style?: TextBlockStyle): {
  className: string;
  inlineStyle: React.CSSProperties;
} {
  if (!style) return { className: '', inlineStyle: {} };

  const classes: string[] = [];
  const inlineStyle: React.CSSProperties = {};

  const color = sanitizeColor(style.color);
  if (color) inlineStyle.color = color;

  const fontSize = sanitizeSize(style.size);
  if (fontSize) inlineStyle.fontSize = fontSize;

  if (style.align === 'center') classes.push('text-center');
  else if (style.align === 'right') classes.push('text-right');
  else if (style.align === 'left') classes.push('text-left');

  if (style.bold) classes.push('font-semibold');
  if (style.italic) classes.push('italic');
  if (style.underline) classes.push('underline underline-offset-4');

  if (style.font === 'serif') classes.push('font-display');
  else if (style.font === 'mono') classes.push('font-mono-code');
  else if (style.font === 'sans') classes.push('font-sans-ui');

  return { className: classes.join(' '), inlineStyle };
}

interface ParsedTagMatch {
  start: number;
  end: number;
  inner: string;
  render: (children: React.ReactNode, key: number) => React.ReactNode;
}

const SIMPLE_COLOR_TAGS = new Set(Object.keys(NAMED_COLORS));
const SIMPLE_SIZE_TAGS = new Set(['xs', 'sm', 'small', 'lg', 'large', 'xl', 'huge', '2xl']);
const SIMPLE_STYLE_TAGS = new Set(['b', 'i', 'u', 's', 'mono', 'serif', 'highlight', 'mark']);

function parseOpeningTag(
  rawTag: string
): {
  closeTagName: string;
  render: (children: React.ReactNode, key: number) => React.ReactNode;
} | null {
  const trimmed = rawTag.trim();
  const lower = trimmed.toLowerCase();

  if (SIMPLE_COLOR_TAGS.has(lower)) {
    const color = NAMED_COLORS[lower];
    return {
      closeTagName: lower,
      render: (children, key) => (
        <span key={key} style={{ color }}>
          {children}
        </span>
      ),
    };
  }

  if (SIMPLE_SIZE_TAGS.has(lower)) {
    const fontSize = SIZE_PRESETS[lower];
    return {
      closeTagName: lower,
      render: (children, key) => (
        <span key={key} style={{ fontSize, lineHeight: 1.45 }}>
          {children}
        </span>
      ),
    };
  }

  if (SIMPLE_STYLE_TAGS.has(lower)) {
    return {
      closeTagName: lower,
      render: (children, key) => {
        switch (lower) {
          case 'b':
            return (
              <strong key={key} className="font-semibold">
                {children}
              </strong>
            );
          case 'i':
            return (
              <em key={key} className="italic">
                {children}
              </em>
            );
          case 'u':
            return (
              <span key={key} className="underline underline-offset-4">
                {children}
              </span>
            );
          case 's':
            return (
              <del key={key} className="line-through opacity-80">
                {children}
              </del>
            );
          case 'mono':
            return (
              <span key={key} className="font-mono-code text-[0.92em]">
                {children}
              </span>
            );
          case 'serif':
            return (
              <span key={key} className="font-display">
                {children}
              </span>
            );
          case 'highlight':
          case 'mark':
            return (
              <mark
                key={key}
                className="rounded px-1 py-0.5 bg-[var(--cyoa-accent-soft)] text-[var(--cyoa-text)]"
              >
                {children}
              </mark>
            );
          default:
            return <React.Fragment key={key}>{children}</React.Fragment>;
        }
      },
    };
  }

  // [color=...]
  const colorMatch = trimmed.match(/^color\s*=\s*(.+)$/i);
  if (colorMatch) {
    const color = sanitizeColor(colorMatch[1]);
    if (!color) return null;
    return {
      closeTagName: 'color',
      render: (children, key) => (
        <span key={key} style={{ color }}>
          {children}
        </span>
      ),
    };
  }

  // [size=...]
  const sizeMatch = trimmed.match(/^size\s*=\s*(.+)$/i);
  if (sizeMatch) {
    const fontSize = sanitizeSize(sizeMatch[1]);
    if (!fontSize) return null;
    return {
      closeTagName: 'size',
      render: (children, key) => (
        <span key={key} style={{ fontSize, lineHeight: 1.45 }}>
          {children}
        </span>
      ),
    };
  }

  // [style color=red size=lg bold italic underline mono serif]
  if (/^style\s+/i.test(trimmed)) {
    const attrs = trimmed.slice(5).trim();
    const tokens = attrs.match(/(?:[^\s"']+|"[^"]*"|'[^']*')+/g) ?? [];
    const inlineStyle: React.CSSProperties = {};
    const classes: string[] = [];

    for (const token of tokens) {
      const kv = token.match(/^([a-z]+)\s*=\s*(.+)$/i);
      if (kv) {
        const attrKey = kv[1].toLowerCase();
        const attrVal = kv[2];
        if (attrKey === 'color') {
          const c = sanitizeColor(attrVal);
          if (c) inlineStyle.color = c;
        } else if (attrKey === 'size') {
          const s = sanitizeSize(attrVal);
          if (s) {
            inlineStyle.fontSize = s;
            inlineStyle.lineHeight = 1.45;
          }
        }
        continue;
      }

      const flag = token.toLowerCase();
      if (flag === 'bold' || flag === 'b') classes.push('font-semibold');
      else if (flag === 'italic' || flag === 'i') classes.push('italic');
      else if (flag === 'underline' || flag === 'u') classes.push('underline underline-offset-4');
      else if (flag === 'strike' || flag === 's') classes.push('line-through opacity-80');
      else if (flag === 'mono') classes.push('font-mono-code text-[0.92em]');
      else if (flag === 'serif') classes.push('font-display');
      else if (flag === 'highlight' || flag === 'mark') {
        classes.push('rounded px-1 py-0.5 bg-[var(--cyoa-accent-soft)]');
      } else if (flag in NAMED_COLORS) {
        inlineStyle.color = NAMED_COLORS[flag];
      } else if (flag in SIZE_PRESETS) {
        inlineStyle.fontSize = SIZE_PRESETS[flag];
        inlineStyle.lineHeight = 1.45;
      }
    }

    return {
      closeTagName: 'style',
      render: (children, key) => (
        <span key={key} className={classes.join(' ') || undefined} style={inlineStyle}>
          {children}
        </span>
      ),
    };
  }

  return null;
}

function findClosingTagIndex(text: string, fromIndex: number, tagName: string): number {
  const closeToken = `[/${tagName}]`;
  const lowerText = text.toLowerCase();
  const lowerClose = closeToken.toLowerCase();
  let depth = 1;
  let cursor = fromIndex;

  while (cursor < text.length) {
    const nextClose = lowerText.indexOf(lowerClose, cursor);
    if (nextClose === -1) return -1;

    // Count nested openings of the exact same tag (e.g. [red] or [style ...])
    const sameTagPrefix = `[${tagName.toLowerCase()}`;
    let searchPos = cursor;
    while (searchPos < nextClose) {
      const candidateOpen = lowerText.indexOf(sameTagPrefix, searchPos);
      if (candidateOpen === -1 || candidateOpen >= nextClose) break;
      const afterChar = lowerText[candidateOpen + sameTagPrefix.length];
      if (afterChar === ']' || afterChar === '=' || afterChar === ' ') {
        depth++;
      }
      searchPos = candidateOpen + sameTagPrefix.length;
    }

    depth--;
    if (depth === 0) {
      return nextClose;
    }
    cursor = nextClose + closeToken.length;
  }

  return -1;
}

function findNextBracketTag(text: string, fromIndex: number): ParsedTagMatch | null {
  let cursor = fromIndex;
  while (cursor < text.length) {
    const openIdx = text.indexOf('[', cursor);
    if (openIdx === -1) return null;

    const closeBracketIdx = text.indexOf(']', openIdx + 1);
    if (closeBracketIdx === -1) return null;

    const rawTag = text.slice(openIdx + 1, closeBracketIdx);
    const parsed = parseOpeningTag(rawTag);
    if (parsed) {
      const endTagIdx = findClosingTagIndex(text, closeBracketIdx + 1, parsed.closeTagName);
      if (endTagIdx !== -1) {
        const closeLen = `[/${parsed.closeTagName}]`.length;
        return {
          start: openIdx,
          end: endTagIdx + closeLen,
          inner: text.slice(closeBracketIdx + 1, endTagIdx),
          render: parsed.render,
        };
      }
    }

    cursor = openIdx + 1;
  }

  return null;
}

function findNextMarkdownMatch(text: string, fromIndex: number): ParsedTagMatch | null {
  const slice = text.slice(fromIndex);
  const regex = /(\*\*[^*\n]+?\*\*|\*[^*\n]+?\*|__[^_\n]+?__|~~[^~\n]+?~~|`[^`\n]+?`)/;
  const match = regex.exec(slice);
  if (!match || match.index === undefined) return null;

  const start = fromIndex + match.index;
  const token = match[0];
  const end = start + token.length;

  if (token.startsWith('**') && token.endsWith('**')) {
    return {
      start,
      end,
      inner: token.slice(2, -2),
      render: (children, key) => (
        <strong key={key} className="font-semibold">
          {children}
        </strong>
      ),
    };
  }
  if (token.startsWith('*') && token.endsWith('*')) {
    return {
      start,
      end,
      inner: token.slice(1, -1),
      render: (children, key) => (
        <em key={key} className="italic">
          {children}
        </em>
      ),
    };
  }
  if (token.startsWith('__') && token.endsWith('__')) {
    return {
      start,
      end,
      inner: token.slice(2, -2),
      render: (children, key) => (
        <span key={key} className="underline underline-offset-4">
          {children}
        </span>
      ),
    };
  }
  if (token.startsWith('~~') && token.endsWith('~~')) {
    return {
      start,
      end,
      inner: token.slice(2, -2),
      render: (children, key) => (
        <del key={key} className="line-through opacity-80">
          {children}
        </del>
      ),
    };
  }
  return {
    start,
    end,
    inner: token.slice(1, -1),
    render: (children, key) => (
      <code
        key={key}
        className="font-mono-code rounded border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] px-1.5 py-0.5 text-[0.875em]"
      >
        {children}
      </code>
    ),
  };
}

function renderInlineFormatting(text: string): React.ReactNode[] {
  const nodes: React.ReactNode[] = [];
  let cursor = 0;
  let key = 0;

  while (cursor < text.length) {
    const bracketMatch = findNextBracketTag(text, cursor);
    const mdMatch = findNextMarkdownMatch(text, cursor);

    let nextMatch: ParsedTagMatch | null = null;
    if (bracketMatch && mdMatch) {
      nextMatch = bracketMatch.start <= mdMatch.start ? bracketMatch : mdMatch;
    } else {
      nextMatch = bracketMatch ?? mdMatch;
    }

    if (!nextMatch) {
      nodes.push(text.slice(cursor));
      break;
    }

    if (nextMatch.start > cursor) {
      nodes.push(text.slice(cursor, nextMatch.start));
    }

    const isCodeToken =
      text[nextMatch.start] === '`' && text[nextMatch.end - 1] === '`';
    const children = isCodeToken ? nextMatch.inner : renderInlineFormatting(nextMatch.inner);
    nodes.push(nextMatch.render(children, key++));
    cursor = nextMatch.end;
  }

  return nodes;
}

export const RichText: React.FC<RichTextProps> = ({
  content,
  variables,
  visits,
  blockStyle,
  rng,
  onZoomImage,
}) => {
  const { text } = processPassageDirectives(content, variables, visits, rng);
  if (!text) return null;

  const paragraphs = text
    .split(/\n{2,}/)
    .map((p) => p.trim())
    .filter(Boolean);

  const { className: blockStyleClass, inlineStyle: blockInlineStyle } =
    resolveBlockStyleProps(blockStyle);

  return (
    <div className={`space-y-4 ${blockStyleClass}`} style={blockInlineStyle}>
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

        // Paragraph-level alignment wrapper: [center]...[/center] or [right]...[/right]
        let alignClass = '';
        let workingPara = para;
        const alignMatch = para.match(/^\[(center|right|left)\]([\s\S]+)\[\/\1\]$/i);
        if (alignMatch) {
          const dir = alignMatch[1].toLowerCase();
          alignClass =
            dir === 'center' ? 'text-center' : dir === 'right' ? 'text-right' : 'text-left';
          workingPara = alignMatch[2].trim();
        }

        // Markdown headings: #, ##, ###
        const headingMatch = workingPara.match(/^(#{1,3})\s+(.+)$/);
        if (headingMatch && !workingPara.includes('\n')) {
          const level = headingMatch[1].length;
          const headingText = headingMatch[2];
          if (level === 1) {
            return (
              <h2
                key={idx}
                className={`font-display text-2xl font-semibold leading-snug ${alignClass}`}
              >
                {renderInlineFormatting(headingText)}
              </h2>
            );
          }
          if (level === 2) {
            return (
              <h3
                key={idx}
                className={`font-display text-xl font-semibold leading-snug ${alignClass}`}
              >
                {renderInlineFormatting(headingText)}
              </h3>
            );
          }
          return (
            <h4
              key={idx}
              className={`font-display text-lg font-semibold leading-snug ${alignClass}`}
            >
              {renderInlineFormatting(headingText)}
            </h4>
          );
        }

        // Editorial blockquote (no thick left border — subtle elevated surface + serif italic)
        if (workingPara.startsWith('>')) {
          const quoteText = workingPara
            .split('\n')
            .map((line) => line.replace(/^>\s?/, ''))
            .join(' ');
          return (
            <blockquote
              key={idx}
              className={`font-display rounded-xl border border-[var(--cyoa-border)] bg-[var(--cyoa-surface)] px-6 py-4 text-center text-base leading-relaxed ${alignClass}`}
            >
              {renderInlineFormatting(quoteText)}
            </blockquote>
          );
        }

        // Standard paragraph with single-newline line breaks preserved
        const lines = workingPara.split('\n');
        return (
          <p
            key={idx}
            className={`leading-[1.75] ${!blockInlineStyle.color ? 'text-[var(--cyoa-text)]' : ''} ${alignClass}`}
          >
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
