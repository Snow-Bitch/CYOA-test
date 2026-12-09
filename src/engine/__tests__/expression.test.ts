import { describe, expect, it } from 'vitest';
import {
  applyStatementString,
  createSeededRng,
  evaluateConditionString,
  interpolateText,
  processPassageDirectives,
} from '../expression';
import { formatNameCapitalization, shouldAutoCapitalizeInput } from '../textFormat';

describe('expression engine', () => {
  const baseVars = {
    iq: 110,
    bonus: 15,
    turn: 6,
    armor: 5,
    attack: 12,
    hp: 40,
    appearancePreset: 'ryan_pink',
    flags: { compulsion_daddy: true, skipped: false },
    clues: ['badge', 'keycard'],
  };
  const visits = { lobby: 2, reception: 1 };

  it('evaluates SugarCube and JS comparison & logical operators', () => {
    expect(evaluateConditionString('$appearancePreset eq "ryan_pink"', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('$appearancePreset neq "company_blonde"', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('$appearancePreset is "ryan_pink"', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('$appearancePreset isnot "genetics"', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('$iq gt 100 and $flags.compulsion_daddy', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('$flags.skipped or $iq gte 110', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('not $flags.skipped && $clues includes "badge"', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('$clues excludes "cipher"', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('visits("lobby") eq 2', baseVars, visits)).toBe(true);
  });

  it('evaluates arithmetic expressions and math functions in conditionals', () => {
    expect(evaluateConditionString('$iq + $bonus >= 125', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('($iq + $bonus) * 2 gt 240', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('$turn % 3 eq 0', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('floor($armor / 2) == 2', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('round(2.6) == 3 and ceil(2.1) == 3', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('abs(-12) == 12', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('clamp($hp - 50, 0, 100) eq 0', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('($attack - 20) < -5', baseVars, visits)).toBe(true);
    expect(evaluateConditionString('visits("lobby") * 5 == 10', baseVars, visits)).toBe(true);
  });

  it('applies variable statements including /=, %=, dotted paths, and lists', () => {
    let vars = applyStatementString('$turn %= 4', baseVars, visits);
    expect(vars.turn).toBe(2);

    vars = applyStatementString('$turn /= 2', vars, visits);
    expect(vars.turn).toBe(1);

    vars = applyStatementString('$dmg = max(1, $attack - floor($armor / 2))', vars, visits);
    expect(vars.dmg).toBe(10);

    vars = applyStatementString('$flags.newFlag = true', vars, visits);
    expect((vars.flags as Record<string, unknown>).newFlag).toBe(true);

    vars = applyStatementString('$clues.push("note")', vars, visits);
    expect(vars.clues).toEqual(['badge', 'keycard', 'note']);

    vars = applyStatementString('$clues.remove("badge")', vars, visits);
    expect(vars.clues).toEqual(['keycard', 'note']);

    vars = applyStatementString('unset $flags.skipped', vars, visits);
    expect('skipped' in (vars.flags as Record<string, unknown>)).toBe(false);
  });

  it('evaluates randomness deterministically when seeded', () => {
    const r1 = createSeededRng(42);
    const r2 = createSeededRng(42);
    const seq1 = Array.from({ length: 10 }, () => Math.floor(r1() * 1000));
    const seq2 = Array.from({ length: 10 }, () => Math.floor(r2() * 1000));
    expect(seq1).toEqual(seq2);

    expect(evaluateConditionString('chance(0)', baseVars, visits, createSeededRng(1))).toBe(false);
    expect(evaluateConditionString('chance(100)', baseVars, visits, createSeededRng(1))).toBe(true);

    const out1 = processPassageDirectives(
      '<<if chance(100)>>hit<<else>>miss<<endif>> {{random(1, 6)}} {{either("a", "b")}} {{dice(2, 6)}} {{roll(20)}}',
      baseVars,
      visits,
      createSeededRng(77)
    );
    const out2 = processPassageDirectives(
      '<<if chance(100)>>hit<<else>>miss<<endif>> {{random(1, 6)}} {{either("a", "b")}} {{dice(2, 6)}} {{roll(20)}}',
      baseVars,
      visits,
      createSeededRng(77)
    );
    expect(out1.text).toBe(out2.text);
    expect(out1.text.startsWith('hit ')).toBe(true);
  });

  it('interpolates variables and inline math cleanly', () => {
    expect(interpolateText('HP: {{clamp($hp - 15, 0, 100)}}', baseVars, visits)).toBe('HP: 25');
    expect(interpolateText('Clues: {{clues.join(", ")}}', baseVars, visits)).toBe('Clues: badge, keycard');
  });

  it('supports adding, updating, completing, removing, and checking quests', () => {
    let vars = applyStatementString(
      'questAdd("vip_upgrade", "First-Class Upgrade", "Secure a first-class seat.", "Talk to Ryan at Gate B17, or call travel.")',
      baseVars,
      visits
    );
    expect(evaluateConditionString('hasQuest("vip_upgrade")', vars, visits)).toBe(true);
    expect(evaluateConditionString('questCompleted("vip_upgrade")', vars, visits)).toBe(false);

    vars = applyStatementString(
      'questHint("vip_upgrade", "Pay $300 at the desk or hear Ryan out.")',
      vars,
      visits
    );
    expect(vars.quests).toEqual([
      {
        id: 'vip_upgrade',
        title: 'First-Class Upgrade',
        summary: 'Secure a first-class seat.',
        hint: 'Pay $300 at the desk or hear Ryan out.',
        status: 'active',
      },
    ]);

    vars = applyStatementString(
      'questUpdate("vip_upgrade", "Board first class before closing.", "Walk to the desk.")',
      vars,
      visits
    );
    expect((vars.quests as Array<{ summary: string; hint: string }>)[0]).toMatchObject({
      summary: 'Board first class before closing.',
      hint: 'Walk to the desk.',
    });

    const inlineRes = processPassageDirectives(
      '<<questAdd("hotel", "Hotel Room", "Decide where to stay.", "Meet Ryan in the lobby.")>>Ready.',
      vars,
      visits
    );
    expect(inlineRes.text).toBe('Ready.');
    expect(evaluateConditionString('hasQuest("hotel")', inlineRes.variables, visits)).toBe(true);
    // Original frame must remain unmutated (deep cloned)
    expect(evaluateConditionString('hasQuest("hotel")', vars, visits)).toBe(false);

    const completed = applyStatementString('questComplete("vip_upgrade")', inlineRes.variables, visits);
    expect(evaluateConditionString('hasQuest("vip_upgrade")', completed, visits)).toBe(false);
    expect(evaluateConditionString('questCompleted("vip_upgrade")', completed, visits)).toBe(true);

    const removed = applyStatementString('questRemove("vip_upgrade")', completed, visits);
    expect(evaluateConditionString('questCompleted("vip_upgrade")', removed, visits)).toBe(false);
  });
});

describe('name capitalization helpers', () => {
  it('capitalizes first, middle, hyphenated, and apostrophe-separated name segments', () => {
    expect(formatNameCapitalization('lexi')).toBe('Lexi');
    expect(formatNameCapitalization('alex mercer')).toBe('Alex Mercer');
    expect(formatNameCapitalization('anne-marie')).toBe('Anne-Marie');
    expect(formatNameCapitalization("o'connor")).toBe("O'Connor");
    expect(formatNameCapitalization('mcDonald')).toBe('McDonald');
    expect(formatNameCapitalization('')).toBe('');
  });

  it('auto-detects name inputs while respecting explicit overrides and multiline', () => {
    expect(shouldAutoCapitalizeInput({ varName: 'firstName', label: 'First name' })).toBe(true);
    expect(shouldAutoCapitalizeInput({ varName: '$femName', label: 'Name for travel documents' })).toBe(true);
    expect(shouldAutoCapitalizeInput({ varName: 'lastName', label: 'Last name' })).toBe(true);
    expect(shouldAutoCapitalizeInput({ varName: 'journalNote', label: 'Write a note', multiline: true })).toBe(false);
    expect(shouldAutoCapitalizeInput({ varName: 'journalName', label: 'Note', multiline: true })).toBe(false);
    expect(shouldAutoCapitalizeInput({ varName: 'firstName', label: 'First name', capitalize: false })).toBe(false);
    expect(shouldAutoCapitalizeInput({ varName: 'codename', label: 'Alias', capitalize: true })).toBe(true);
  });
});
