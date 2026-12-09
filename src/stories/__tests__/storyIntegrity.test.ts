import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PassageView } from '../../components/PassageView';
import { loadStory } from '../../engine/loader';

describe('story scenes integrity & rendering regression', () => {
  const { config, scenes, diagnostics } = loadStory();
  const sceneList = Object.values(scenes);

  it('has a valid start scene and zero broken scene references', () => {
    expect(scenes[config.startSceneId]).toBeDefined();
    expect(sceneList.length).toBeGreaterThan(0);

    const errors = diagnostics.filter((d) => d.severity === 'error');
    expect(errors).toEqual([]);
  });

  it('renders every scene across presets and key flags with zero unresolved conditional tags', () => {
    const presets = ['ryan_pink', 'company_blonde', 'genetics'];
    const flagStates = [
      {
        compulsion_daddy: false,
        ryans_bitch_writing: false,
        flight_economy: false,
        flight_both_first: false,
        techbros_encouraged: false,
      },
      {
        compulsion_daddy: true,
        ryans_bitch_writing: true,
        flight_economy: true,
        flight_both_first: true,
        techbros_encouraged: true,
      },
    ];

    for (const scene of sceneList) {
      for (const preset of presets) {
        for (const flags of flagStates) {
          const html = renderToStaticMarkup(
            React.createElement(PassageView, {
              scene,
              variables: {
                ...config.initialVariables,
                appearancePreset: preset,
                firstName: 'Alex',
                lastName: 'Mercer',
                femName: 'Lexi',
                newName: 'Lexi',
                transformation: 100,
                flags,
              },
              visits: { [scene.id]: 1 },
              frameSeed: 42,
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

          expect(
            /&lt;&lt;(?:if|elseif|elif|else|\/if|endif)\b/i.test(html),
            `Unresolved directive leaked in scene "${scene.id}" (preset=${preset})`
          ).toBe(false);
        }
      }
    }
  });

  it('attributes Ryan and Waiter lines accurately in penthouse_roomservice', () => {
    const scene = scenes.penthouse_roomservice;
    expect(scene).toBeDefined();
    const speeches = scene.blocks.filter((b) => b.type === 'speech');
    expect(speeches.map((s) => s.speaker)).toEqual(['ryan', 'waiter', 'ryan']);
  });
});
