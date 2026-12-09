import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PassageView } from '../PassageView';
import { RichText } from '../RichText';
import { SceneInput } from '../SceneInput';
import type { Scene } from '../../engine/types';
import airportSecurityAfter from '../../stories/scenes/airport_security_after.json';
import penthouseEnter from '../../stories/scenes/penthouse_enter.json';

describe('component rendering', () => {
  it('renders RichText inline formatting, style tags, block styles, and math interpolation', () => {
    const html = renderToStaticMarkup(
      React.createElement(RichText, {
        content:
          '[red]**Denied.**[/red] [style color=pink italic]Daddy[/style] HP: {{clamp($hp - 15, 0, 100)}}',
        variables: { hp: 50 },
        visits: {},
        blockStyle: { align: 'center', bold: true },
      })
    );

    expect(html).toContain('text-center');
    expect(html).toContain('font-semibold');
    expect(html).toContain('var(--cyoa-color-red)');
    expect(html).toContain('var(--cyoa-color-pink)');
    expect(html).toContain('Denied.');
    expect(html).toContain('Daddy');
    expect(html).toContain('HP: 35');
  });

  it('renders airport_security_after without raw <<if>>/<<endif>> tags in both flag states', () => {
    const baseProps = {
      scene: airportSecurityAfter as unknown as Scene,
      visits: { airport_security_after: 1 },
      frameSeed: 42,
      fontSize: 'md' as const,
      canGoBack: true,
      onSelectChoice: vi.fn(),
      onChangeVariable: vi.fn(),
      onSubmitInputBlock: vi.fn(),
      onGoBack: vi.fn(),
      onRestart: vi.fn(),
      onZoomImage: vi.fn(),
    };

    const htmlFalse = renderToStaticMarkup(
      React.createElement(PassageView, {
        ...baseProps,
        variables: {
          femName: 'Lexi',
          lastName: 'Vance',
          transformation: 100,
          appearancePreset: 'company_blonde',
          flags: { compulsion_daddy: false },
        },
      })
    );

    expect(htmlFalse).not.toContain('&lt;&lt;if');
    expect(htmlFalse).not.toContain('&lt;&lt;endif');
    expect(htmlFalse).not.toContain('Daddy');
    expect(htmlFalse).toContain('Lexi Vance.');

    const htmlTrue = renderToStaticMarkup(
      React.createElement(PassageView, {
        ...baseProps,
        variables: {
          femName: 'lexi',
          lastName: 'vance',
          transformation: 100,
          appearancePreset: 'company_blonde',
          flags: { compulsion_daddy: true },
        },
      })
    );

    expect(htmlTrue).not.toContain('&lt;&lt;if');
    expect(htmlTrue).not.toContain('&lt;&lt;endif');
    expect(htmlTrue).toContain('Daddy');
    // Speaker nameplate should auto-capitalize "lexi" -> "Lexi"
    expect(htmlTrue).toContain('>Lexi<');
  });

  it('renders only the matching preset branch in penthouse_enter', () => {
    const html = renderToStaticMarkup(
      React.createElement(PassageView, {
        scene: penthouseEnter as unknown as Scene,
        variables: { appearancePreset: 'company_blonde' },
        visits: { penthouse_enter: 1 },
        frameSeed: 7,
        fontSize: 'md',
        canGoBack: true,
        onSelectChoice: vi.fn(),
        onChangeVariable: vi.fn(),
        onSubmitInputBlock: vi.fn(),
        onGoBack: vi.fn(),
        onRestart: vi.fn(),
        onZoomImage: vi.fn(),
      })
    );

    expect(html).toContain('structured blouse');
    expect(html).toContain('On-brand. Expensive.');
    expect(html).not.toContain('short hem');
    expect(html).not.toContain('design review');
    expect(html).not.toContain('&lt;&lt;');
  });

  it('auto-capitalizes name inputs in SceneInput and adds autoCapitalize="words"', () => {
    const html = renderToStaticMarkup(
      React.createElement(SceneInput, {
        block: {
          type: 'input',
          var: 'femName',
          label: 'Name for travel documents',
          required: true,
        },
        variables: { femName: 'lexi vance' },
        visits: {},
        onChangeVariable: vi.fn(),
        onSubmitBlock: vi.fn(),
      })
    );

    expect(html).toContain('value="Lexi Vance"');
    expect(html).toContain('autoCapitalize="words"');

    const nonNameHtml = renderToStaticMarkup(
      React.createElement(SceneInput, {
        block: {
          type: 'input',
          var: 'secretCode',
          label: 'Passphrase',
        },
        variables: { secretCode: 'hunter2' },
        visits: {},
        onChangeVariable: vi.fn(),
        onSubmitBlock: vi.fn(),
      })
    );

    expect(nonNameHtml).toContain('value="hunter2"');
    expect(nonNameHtml).not.toContain('autoCapitalize="words"');
  });
});
