import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { describe, expect, it, vi } from 'vitest';
import { PassageView } from '../../components/PassageView';
import { loadStory } from '../../engine/loader';
import { enterScene } from '../../engine/variables';
import { characters } from '../characters';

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

  it('attributes speakers accurately in penthouse_roomservice, hotel_lobby, and across all scenes', () => {
    const roomService = scenes.penthouse_roomservice;
    expect(roomService).toBeDefined();
    expect(roomService.blocks.filter((b) => b.type === 'speech').map((s) => s.speaker)).toEqual([
      'ryan',
      'waiter',
      'ryan',
    ]);

    const hotelLobby = scenes.hotel_lobby;
    expect(hotelLobby).toBeDefined();
    expect(hotelLobby.blocks.filter((b) => b.type === 'speech').map((s) => s.speaker)).toEqual([
      'frontdesk',
      'ryan',
      'ryan',
    ]);

    const validSpeakers = new Set(Object.keys(characters));
    for (const scene of sceneList) {
      scene.blocks.forEach((block, idx) => {
        if (block.type !== 'speech') return;
        expect(validSpeakers.has(block.speaker), `Unknown speaker "${block.speaker}" in ${scene.id}`).toBe(
          true
        );

        const next = scene.blocks[idx + 1];
        if (next && next.type === 'text') {
          const nextLead = next.content.trimStart().slice(0, 40).toLowerCase();
          if (/^he\s+(says|asks|calls|whispers|replies|adds|mutters)\b/.test(nextLead)) {
            expect(
              ['ryan', 'ceo', 'waiter', 'guard', 'techbro1', 'techbro2'].includes(block.speaker),
              `Male attribution "he says" follows speaker "${block.speaker}" in ${scene.id}#${idx}`
            ).toBe(true);
          }
        }
      });
    }
  });

  it('keeps Day 0 money at 0 and transfers dailyStipend onto the company card at Day 1 departure', () => {
    expect(config.initialVariables.money).toBe(0);
    expect(config.initialVariables.dailyStipend).toBe(300);
    expect(config.initialVariables.quests).toEqual([]);
    expect(config.trackedStats).toContainEqual({
      key: 'money',
      label: 'Money',
      format: 'currency',
    });
    expect(config.trackedStats.some((stat) => stat.key === 'transformation')).toBe(false);

    const confChoices = scenes.conference_room_b.choices;
    const corpChoice = confChoices.find((c) => c.target === 'config_company');
    const ryanChoice = confChoices.find((c) => c.target === 'config_ryan');
    const genChoice = confChoices.find((c) => c.target === 'config_genetics');

    // On Day 0, money stays 0 while dailyStipend reflects the chosen preset (+200 Corp, +500 Ryan, +0 Genetics)
    const afterCorp = enterScene(
      scenes.config_company,
      config.initialVariables,
      {},
      0,
      corpChoice?.effects
    );
    expect(afterCorp.variables.money).toBe(0);
    expect(afterCorp.variables.dailyStipend).toBe(500);

    const afterRyan = enterScene(
      scenes.config_ryan,
      config.initialVariables,
      {},
      0,
      ryanChoice?.effects
    );
    expect(afterRyan.variables.money).toBe(0);
    expect(afterRyan.variables.dailyStipend).toBe(800);

    const afterGen = enterScene(
      scenes.config_genetics,
      config.initialVariables,
      {},
      0,
      genChoice?.effects
    );
    expect(afterGen.variables.money).toBe(0);
    expect(afterGen.variables.dailyStipend).toBe(300);

    // Day 1 morning wakes up with 0 until Dr. Voss issues the company card before airport departure
    const day1Wake = enterScene(
      scenes.day1_morning,
      afterCorp.variables,
      afterCorp.visits,
      afterCorp.step
    );
    expect(day1Wake.variables.money).toBe(0);

    // Clothes exit leads to Dr. Voss's company card scene
    expect(scenes.day1_clothes.choices.some((c) => c.target === 'day1_card')).toBe(true);
    expect(scenes.day1_card.choices.map((c) => c.target)).toEqual([
      'day1_card_stipend',
      'day1_to_airport',
    ]);
    expect(scenes.day1_card_stipend.choices.some((c) => c.target === 'day1_to_airport')).toBe(true);

    // Receiving the card transfers dailyStipend once on first visit
    const cardCorpFirst = enterScene(
      scenes.day1_card,
      day1Wake.variables,
      day1Wake.visits,
      day1Wake.step
    );
    expect(cardCorpFirst.variables.money).toBe(500);
    expect(cardCorpFirst.variables.inventory).toContain('Company Card');

    const cardCorpSecond = enterScene(
      scenes.day1_card,
      cardCorpFirst.variables,
      cardCorpFirst.visits,
      cardCorpFirst.step
    );
    expect(cardCorpSecond.variables.money).toBe(500);

    const cardRyan = enterScene(scenes.day1_card, afterRyan.variables, afterRyan.visits, afterRyan.step);
    expect(cardRyan.variables.money).toBe(800);

    const cardGen = enterScene(scenes.day1_card, afterGen.variables, afterGen.visits, afterGen.step);
    expect(cardGen.variables.money).toBe(300);

    // First-class upgrades cost 300 and hotel room costs 280
    const gatePaidChoice = scenes.airport_gate.choices.find(
      (c) => c.target === 'flight_both_first'
    );
    expect(gatePaidChoice?.condition).toBe('$money >= 300');
    expect(gatePaidChoice?.effects).toContain('$money -= 300');

    const deniedPaidChoice = scenes.upgrade_denied.choices.find(
      (c) => c.target === 'upgrade_paid_after_deny'
    );
    expect(deniedPaidChoice?.condition).toBe('$money >= 300');
    expect(deniedPaidChoice?.effects).toContain('$money -= 300');

    const hotelRoomChoice = scenes.hotel_lobby.choices.find(
      (c) => c.target === 'normal_room_enter'
    );
    expect(hotelRoomChoice?.condition).toBe('$money >= 280');
    expect(hotelRoomChoice?.effects).toContain('$money -= 280');

    const vossSpeeches = scenes.conference_room_b.blocks.filter(
      (b) => b.type === 'speech' && b.speaker === 'voss'
    );
    expect(vossSpeeches.length).toBeGreaterThanOrEqual(4);
    const vossText = vossSpeeches.map((b) => (b.type === 'speech' ? b.content : '')).join(' ');
    expect(vossText).toContain('Company Standard');
    expect(vossText).toContain('Ryan');
    expect(vossText).toContain('genetics');
  });
});
