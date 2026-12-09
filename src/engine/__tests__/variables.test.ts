import { describe, expect, it } from 'vitest';
import type { Scene, SceneBlock } from '../types';
import { getActiveQuests } from '../quests';
import { applyOperations, enterScene, resolveSceneBlocks } from '../variables';

describe('resolveSceneBlocks & cross-block conditionals', () => {
  const crossBlockScene: SceneBlock[] = [
    {
      type: 'text',
      content: 'Intro.\n\n<<if $flags.compulsion_daddy>>Lead-in.',
    },
    {
      type: 'speech',
      speaker: 'player',
      content: 'Yes, Daddy.',
    },
    {
      type: 'text',
      content: 'Aftermath.<<endif>>\n\nOutro.',
    },
    {
      type: 'speech',
      speaker: 'ryan',
      content: 'Let us go.',
    },
  ];

  it('keeps matching branch and merges split text from the same source block', () => {
    const resolved = resolveSceneBlocks(
      crossBlockScene,
      { flags: { compulsion_daddy: true } },
      {},
      1
    );

    expect(resolved.map((r) => r.block.type)).toEqual(['text', 'speech', 'text', 'speech']);
    expect((resolved[0].block as Extract<SceneBlock, { type: 'text' }>).content).toBe(
      'Intro.\n\nLead-in.'
    );
    expect((resolved[1].block as Extract<SceneBlock, { type: 'speech' }>).content).toBe(
      'Yes, Daddy.'
    );
    expect((resolved[2].block as Extract<SceneBlock, { type: 'text' }>).content).toBe(
      'Aftermath.\n\nOutro.'
    );
  });

  it('omits false cross-block branches including nested speech blocks without leaving stray tags', () => {
    const resolved = resolveSceneBlocks(
      crossBlockScene,
      { flags: { compulsion_daddy: false } },
      {},
      1
    );

    expect(resolved.map((r) => r.block.type)).toEqual(['text', 'text', 'speech']);
    expect((resolved[0].block as Extract<SceneBlock, { type: 'text' }>).content).toBe('Intro.\n\n');
    expect((resolved[1].block as Extract<SceneBlock, { type: 'text' }>).content).toBe('\n\nOutro.');
    expect((resolved[2].block as Extract<SceneBlock, { type: 'speech' }>).speaker).toBe('ryan');
  });

  it('handles multi-branch <<if>> / <<elseif>> / <<else>> / <<endif>> across speech blocks', () => {
    const blocks: SceneBlock[] = [
      { type: 'text', content: '<<if $preset eq "pink">>Pink intro.' },
      { type: 'speech', speaker: 'ryan', content: 'Pink speech.' },
      { type: 'text', content: '<<elseif $preset eq "blonde">>Blonde intro.' },
      { type: 'speech', speaker: 'ryan', content: 'Blonde speech.' },
      { type: 'text', content: '<<else>>Default intro.' },
      { type: 'speech', speaker: 'ryan', content: 'Default speech.' },
      { type: 'text', content: '<<endif>>' },
    ];

    const blonde = resolveSceneBlocks(blocks, { preset: 'blonde' }, {}, 1);
    expect(blonde).toHaveLength(2);
    expect((blonde[0].block as Extract<SceneBlock, { type: 'text' }>).content).toBe('Blonde intro.');
    expect((blonde[1].block as Extract<SceneBlock, { type: 'speech' }>).content).toBe('Blonde speech.');

    const fallback = resolveSceneBlocks(blocks, { preset: 'other' }, {}, 1);
    expect(fallback).toHaveLength(2);
    expect((fallback[0].block as Extract<SceneBlock, { type: 'text' }>).content).toBe('Default intro.');
    expect((fallback[1].block as Extract<SceneBlock, { type: 'speech' }>).content).toBe('Default speech.');
  });

  it('runs inline <<set ...>> only on active cross-block branches during enterScene', () => {
    const scene: Scene = {
      id: 'branch_set_test',
      title: 'Test',
      blocks: [
        { type: 'text', content: '<<if $pick eq "a">><<set $chosen = "A">>Picked A.' },
        { type: 'speech', speaker: 'ryan', content: 'Good.' },
        { type: 'text', content: '<<else>><<set $chosen = "B">>Picked B.<<endif>>' },
      ],
      choices: [],
    };

    const frameA = enterScene(scene, { pick: 'a' }, {}, 0);
    expect(frameA.variables.chosen).toBe('A');
    expect(typeof frameA.seed).toBe('number');

    const frameB = enterScene(scene, { pick: 'b' }, {}, 0);
    expect(frameB.variables.chosen).toBe('B');
  });

  it('applies structured questAdd, questUpdate, questComplete, and questRemove operations', () => {
    const added = applyOperations(
      [
        {
          op: 'questAdd',
          id: 'badge_fix',
          title: 'Fix Access Badge',
          summary: 'Your security badge was flagged overnight.',
          hint: 'Speak with Mira at reception.',
        },
      ],
      { quests: [] },
      {}
    );

    expect(getActiveQuests(added)).toEqual([
      {
        id: 'badge_fix',
        title: 'Fix Access Badge',
        summary: 'Your security badge was flagged overnight.',
        hint: 'Speak with Mira at reception.',
        status: 'active',
      },
    ]);

    const updated = applyOperations(
      [
        {
          op: 'questUpdate',
          id: 'badge_fix',
          hint: 'Collect your temporary pass and head upstairs.',
        },
      ],
      added,
      {}
    );

    expect(getActiveQuests(updated)[0].summary).toBe('Your security badge was flagged overnight.');
    expect(getActiveQuests(updated)[0].hint).toBe('Collect your temporary pass and head upstairs.');

    const completed = applyOperations(
      [{ op: 'questComplete', id: 'badge_fix' }],
      updated,
      {}
    );
    expect(getActiveQuests(completed)).toEqual([]);

    const removed = applyOperations(
      [{ op: 'questRemove', id: 'badge_fix' }],
      completed,
      {}
    );
    expect(removed.quests).toEqual([]);
  });
});
