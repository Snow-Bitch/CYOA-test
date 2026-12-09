/**
 * Character registry for dialogue portraits.
 * Use the character `id` as the `speaker` field on speech blocks.
 * Player portrait resolves dynamically from transformation + appearance preset.
 */

import { formatNameCapitalization } from '../engine/textFormat';

export interface CharacterDef {
  id: string;
  name: string;
  /** Portrait path under public/. Optional until art exists. */
  portrait?: string;
  /** Optional accent color for the name plate */
  color?: string;
}

export const characters: Record<string, CharacterDef> = {
  ryan: {
    id: 'ryan',
    name: 'Ryan',
    portrait: '/stories/images/portraits/ryan.png',
    color: '#6b8cae',
  },
  player: {
    id: 'player',
    name: 'You',
    // portrait resolved at runtime
    color: '#c4a574',
  },
  receptionist: {
    id: 'receptionist',
    name: 'Mira',
    portrait: '/stories/images/portraits/receptionist.png',
    color: '#8a7a9a',
  },
  voss: {
    id: 'voss',
    name: 'Dr. Voss',
    portrait: '/stories/images/portraits/voss.png',
    color: '#7a8a9a',
  },
  guard: {
    id: 'guard',
    name: 'Security Guard',
    portrait: '/stories/images/portraits/guard.png',
    color: '#6a7080',
  },
  security: {
    id: 'security',
    name: 'TSA Agent',
    portrait: '/stories/images/portraits/security.png',
    color: '#5a7090',
  },
  ceo: {
    id: 'ceo',
    name: 'Elias Kade',
    portrait: '/stories/images/portraits/ceo.png',
    color: '#8a8050',
  },
  techbro1: {
    id: 'techbro1',
    name: 'Seat Neighbor',
    portrait: '/stories/images/portraits/techbro1.png',
    color: '#7a9070',
  },
  techbro2: {
    id: 'techbro2',
    name: 'Seat Neighbor',
    portrait: '/stories/images/portraits/techbro2.png',
    color: '#709070',
  },
  waiter: {
    id: 'waiter',
    name: 'Room Service',
    portrait: '/stories/images/portraits/waiter.png',
    color: '#9a8a70',
  },
  frontdesk: {
    id: 'frontdesk',
    name: 'Front Desk',
    portrait: '/stories/images/portraits/frontdesk.png',
    color: '#7a6a8a',
  },
  gate_agent: {
    id: 'gate_agent',
    name: 'Gate Agent',
  },
};

/**
 * Resolve which portrait to show for a speaker id given current game variables.
 * Player switches from male → the chosen body preset after transformation.
 */
export function resolveCharacter(
  speakerId: string,
  variables: Record<string, unknown>
): CharacterDef {
  const base = characters[speakerId] ?? {
    id: speakerId,
    name: speakerId,
  };

  if (speakerId !== 'player') {
    return base;
  }

  const transformation = Number(variables.transformation ?? 0);
  const flags =
    variables.flags && typeof variables.flags === 'object'
      ? (variables.flags as Record<string, unknown>)
      : {};
  const transformed =
    transformation >= 80 || Boolean(flags.fully_transformed);

  if (!transformed) {
    return {
      ...base,
      name: typeof variables.firstName === 'string' && variables.firstName
        ? formatNameCapitalization(String(variables.firstName))
        : 'You',
      portrait: '/stories/images/portraits/player_male.png',
    };
  }

  const preset = String(variables.appearancePreset ?? variables.appearance_preset ?? '');
  const rawFemName =
    (typeof variables.femName === 'string' && variables.femName) ||
    (typeof variables.newName === 'string' && variables.newName) ||
    (typeof variables.firstName === 'string' && variables.firstName) ||
    'You';
  const femName = formatNameCapitalization(rawFemName);

  if (preset === 'company_blonde' || preset === 'company' || variables.look_company) {
    return {
      ...base,
      name: femName,
      portrait: '/stories/images/portraits/player_company.png',
    };
  }
  if (preset === 'ryan_pink' || preset === 'pink' || variables.look_ryan) {
    return {
      ...base,
      name: femName,
      portrait: '/stories/images/portraits/player_pink.png',
    };
  }
  if (preset === 'genetics' || preset === 'genetic' || variables.look_genetics) {
    return {
      ...base,
      name: femName,
      portrait: '/stories/images/portraits/player_genetic.png',
    };
  }

  // Transformed but preset unknown — fall back to genetic look
  return {
    ...base,
    name: femName,
    portrait: '/stories/images/portraits/player_genetic.png',
  };
}
