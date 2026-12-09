import type { QuestEntry, VariableStore } from './types';

function isQuestObject(val: unknown): val is Record<string, unknown> {
  return typeof val === 'object' && val !== null && !Array.isArray(val);
}

export function normalizeQuests(raw: unknown): QuestEntry[] {
  if (Array.isArray(raw)) {
    return raw
      .filter((item): item is Record<string, unknown> => isQuestObject(item) && typeof item.id === 'string')
      .map((item) => ({
        id: String(item.id),
        title: String(item.title ?? item.id),
        summary: String(item.summary ?? ''),
        ...(typeof item.hint === 'string' && item.hint.length > 0 ? { hint: item.hint } : {}),
        status: item.status === 'completed' ? 'completed' : 'active',
      }));
  }

  if (isQuestObject(raw)) {
    return Object.entries(raw)
      .filter(([, value]) => isQuestObject(value))
      .map(([key, value]) => {
        const obj = value as Record<string, unknown>;
        return {
          id: typeof obj.id === 'string' && obj.id ? obj.id : key,
          title: String(obj.title ?? key),
          summary: String(obj.summary ?? ''),
          ...(typeof obj.hint === 'string' && obj.hint.length > 0 ? { hint: obj.hint } : {}),
          status: obj.status === 'completed' ? 'completed' : 'active',
        };
      });
  }

  return [];
}

export function getActiveQuests(variables: VariableStore): QuestEntry[] {
  return normalizeQuests(variables.quests).filter((q) => q.status !== 'completed');
}

export function hasActiveQuest(variables: VariableStore, id: string): boolean {
  return normalizeQuests(variables.quests).some(
    (q) => q.id === id && q.status !== 'completed'
  );
}

export function isQuestCompleted(variables: VariableStore, id: string): boolean {
  return normalizeQuests(variables.quests).some(
    (q) => q.id === id && q.status === 'completed'
  );
}

export function addOrUpdateQuest(
  variables: VariableStore,
  input: {
    id: string;
    title?: string;
    summary?: string;
    hint?: string;
  }
): QuestEntry[] {
  const id = input.id.trim();
  const list = normalizeQuests(variables.quests);
  if (!id) return list;

  const existingIdx = list.findIndex((q) => q.id === id);
  if (existingIdx !== -1) {
    const prev = list[existingIdx];
    const updated: QuestEntry = {
      ...prev,
      title: input.title !== undefined && input.title !== '' ? input.title : prev.title,
      summary: input.summary !== undefined && input.summary !== '' ? input.summary : prev.summary,
      status: 'active',
    };
    if (input.hint !== undefined) {
      if (input.hint === '') delete updated.hint;
      else updated.hint = input.hint;
    }
    const next = [...list];
    next[existingIdx] = updated;
    return next;
  }

  const created: QuestEntry = {
    id,
    title: input.title || id,
    summary: input.summary ?? '',
    ...(input.hint ? { hint: input.hint } : {}),
    status: 'active',
  };
  return [...list, created];
}

export function updateQuestEntry(
  variables: VariableStore,
  id: string,
  patch: {
    title?: string;
    summary?: string;
    hint?: string;
  }
): QuestEntry[] {
  const cleanId = id.trim();
  const list = normalizeQuests(variables.quests);
  if (!cleanId) return list;

  const existingIdx = list.findIndex((q) => q.id === cleanId);
  if (existingIdx === -1) {
    if (!patch.title && !patch.summary && !patch.hint) return list;
    return [
      ...list,
      {
        id: cleanId,
        title: patch.title || cleanId,
        summary: patch.summary ?? '',
        ...(patch.hint ? { hint: patch.hint } : {}),
        status: 'active',
      },
    ];
  }

  const prev = list[existingIdx];
  const updated: QuestEntry = {
    ...prev,
    title: patch.title !== undefined && patch.title !== '' ? patch.title : prev.title,
    summary: patch.summary !== undefined && patch.summary !== '' ? patch.summary : prev.summary,
  };
  if (patch.hint !== undefined) {
    if (patch.hint === '') delete updated.hint;
    else updated.hint = patch.hint;
  }
  const next = [...list];
  next[existingIdx] = updated;
  return next;
}

export function completeQuestEntry(
  variables: VariableStore,
  id: string,
  hint?: string
): QuestEntry[] {
  const cleanId = id.trim();
  const list = normalizeQuests(variables.quests);
  if (!cleanId) return list;

  const existingIdx = list.findIndex((q) => q.id === cleanId);
  if (existingIdx === -1) {
    return [
      ...list,
      {
        id: cleanId,
        title: cleanId,
        summary: '',
        ...(hint ? { hint } : {}),
        status: 'completed',
      },
    ];
  }

  const prev = list[existingIdx];
  const updated: QuestEntry = {
    ...prev,
    status: 'completed',
    ...(hint !== undefined ? { hint } : {}),
  };
  const next = [...list];
  next[existingIdx] = updated;
  return next;
}

export function removeQuestEntry(variables: VariableStore, id: string): QuestEntry[] {
  const cleanId = id.trim();
  return normalizeQuests(variables.quests).filter((q) => q.id !== cleanId);
}
