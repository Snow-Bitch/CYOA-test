import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PassageView } from '../PassageView';
import { RichText } from '../RichText';
import { SceneInput } from '../SceneInput';
import { Sidebar } from '../Sidebar';
import type { Scene, StoryConfig } from '../../engine/types';
import storyConfig from '../../stories/story.config.json';
import airportSecurityAfter from '../../stories/scenes/airport_security_after.json';
import hotelLobby from '../../stories/scenes/hotel_lobby.json';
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

  it('renders revamped Sidebar with portrait, name, prominent money, stats without transformation, scrollable journal quests, and reading mode at the bottom', () => {
    const baseSidebarProps = {
      config: storyConfig as unknown as StoryConfig,
      theme: 'light' as const,
      fontSize: 'md' as const,
      collapsed: false,
      mobileOpen: false,
      canGoBack: false,
      canGoForward: false,
      historyIndex: 0,
      historyLength: 1,
      onToggleCollapse: vi.fn(),
      onCloseMobile: vi.fn(),
      onChangeTheme: vi.fn(),
      onChangeFontSize: vi.fn(),
      onGoBack: vi.fn(),
      onGoForward: vi.fn(),
      onRestart: vi.fn(),
      onOpenSaves: vi.fn(),
      onOpenInspector: vi.fn(),
      onOpenGuide: vi.fn(),
      devModeUnlocked: false,
      onOpenDevUnlock: vi.fn(),
      onLockDevMode: vi.fn(),
    };

    const emptyHtml = renderToStaticMarkup(
      React.createElement(Sidebar, {
        ...baseSidebarProps,
        variables: {
          ...(storyConfig as unknown as StoryConfig).initialVariables,
          firstName: 'alex',
          lastName: 'mercer',
          money: 800,
        },
      })
    );

    expect(emptyHtml).toContain('/stories/images/portraits/player_male.png');
    expect(emptyHtml).toContain('Alex Mercer');
    expect(emptyHtml).toContain('Money');
    expect(emptyHtml).toContain('$800');
    expect(emptyHtml).not.toContain('Transformation');
    expect(emptyHtml).toContain('No ongoing quests yet.');

    // Verify vertical order: history at top -> portrait/name -> money -> stats -> journal -> reading appearance at very bottom
    const historyPos = emptyHtml.indexOf('data-testid="sidebar-history-controls"');
    const namePos = emptyHtml.indexOf('data-testid="sidebar-player-name"');
    const moneyPos = emptyHtml.indexOf('data-testid="sidebar-money-counter"');
    const statsPos = emptyHtml.indexOf('>Stats<');
    const journalPos = emptyHtml.indexOf('>Journal<');
    const readingPos = emptyHtml.indexOf('data-testid="sidebar-reading-appearance"');
    expect(historyPos).toBeGreaterThan(-1);
    expect(namePos).toBeGreaterThan(historyPos);
    expect(moneyPos).toBeGreaterThan(namePos);
    expect(statsPos).toBeGreaterThan(moneyPos);
    expect(journalPos).toBeGreaterThan(statsPos);
    expect(readingPos).toBeGreaterThan(journalPos);

    const questHtml = renderToStaticMarkup(
      React.createElement(Sidebar, {
        ...baseSidebarProps,
        variables: {
          ...(storyConfig as unknown as StoryConfig).initialVariables,
          transformation: 100,
          appearancePreset: 'ryan_pink',
          femName: 'lexi',
          lastName: 'mercer',
          money: 500,
          quests: [
            {
              id: 'vip_upgrade',
              title: 'First-Class Upgrade',
              summary: 'Find a way out of economy.',
              hint: 'Talk to Ryan at Gate B17.',
              status: 'active',
            },
            {
              id: 'done_quest',
              title: 'Morning Check-In',
              summary: 'Completed.',
              status: 'completed',
            },
          ],
        },
      })
    );

    expect(questHtml).toContain('/stories/images/portraits/player_pink.png');
    expect(questHtml).toContain('Lexi Mercer');
    expect(questHtml).toContain('First-Class Upgrade');
    expect(questHtml).toContain('Find a way out of economy.');
    expect(questHtml).toContain('Hint: Talk to Ryan at Gate B17.');
    expect(questHtml).not.toContain('Morning Check-In');
  });

  it('renders hotel_lobby with Ryan speaking after Front Desk and disables room purchase under $280', () => {
    const html = renderToStaticMarkup(
      React.createElement(PassageView, {
        scene: hotelLobby as unknown as Scene,
        variables: { money: 200 },
        visits: { hotel_lobby: 1 },
        frameSeed: 1,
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

    expect(html).toContain('>Front Desk<');
    expect(html).toContain('>Ryan<');
    expect(html).toContain('Not enough money for a separate room ($280).');
  });
});
