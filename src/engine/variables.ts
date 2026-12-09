import type {
  ConditionRule,
  HistoryFrame,
  Scene,
  SceneBlock,
  StructuredCondition,
  StructuredVariableOperation,
  VariableOperation,
  VariableStore,
  VariableValue,
} from './types';
import {
  applyStatementString,
  cloneVariables,
  createSeededRng,
  evaluateConditionString,
  isTruthy,
  processPassageDirectives,
} from './expression';
import {
  addOrUpdateQuest,
  completeQuestEntry,
  removeQuestEntry,
  updateQuestEntry,
} from './quests';

export function evaluateStructuredCondition(
  cond: StructuredCondition,
  variables: VariableStore
): boolean {
  const actual = variables[cond.var];
  const expected = cond.value;

  switch (cond.op) {
    case 'eq':
      return actual === expected;
    case 'neq':
      return actual !== expected;
    case 'gt':
      return Number(actual ?? 0) > Number(expected ?? 0);
    case 'gte':
      return Number(actual ?? 0) >= Number(expected ?? 0);
    case 'lt':
      return Number(actual ?? 0) < Number(expected ?? 0);
    case 'lte':
      return Number(actual ?? 0) <= Number(expected ?? 0);
    case 'includes': {
      const needle = String(expected ?? '');
      if (Array.isArray(actual)) return actual.includes(needle);
      if (typeof actual === 'string') return actual.includes(needle);
      return false;
    }
    case 'excludes': {
      const needle = String(expected ?? '');
      if (Array.isArray(actual)) return !actual.includes(needle);
      if (typeof actual === 'string') return !actual.includes(needle);
      return true;
    }
    case 'truthy':
      return isTruthy(actual);
    case 'falsy':
      return !isTruthy(actual);
    default:
      return true;
  }
}

export function evaluateCondition(
  rule: ConditionRule | undefined,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): boolean {
  if (!rule) return true;
  if (typeof rule === 'string') {
    return evaluateConditionString(rule, variables, visits, rng);
  }
  if (Array.isArray(rule)) {
    return rule.every((item) => evaluateCondition(item, variables, visits, rng));
  }
  return evaluateStructuredCondition(rule, variables);
}

export function applyStructuredOperation(
  operation: StructuredVariableOperation,
  variables: VariableStore
): VariableStore {
  const next = cloneVariables(variables);
  const { var: key = '', op, value } = operation;

  switch (op) {
    case 'set':
      if (key && value !== undefined) {
        next[key] = Array.isArray(value) ? [...value] : value;
      }
      break;
    case 'add':
      if (key) next[key] = Number(next[key] ?? 0) + Number(value ?? 0);
      break;
    case 'sub':
      if (key) next[key] = Number(next[key] ?? 0) - Number(value ?? 0);
      break;
    case 'mul':
      if (key) next[key] = Number(next[key] ?? 0) * Number(value ?? 1);
      break;
    case 'toggle':
      if (key) next[key] = !isTruthy(next[key]);
      break;
    case 'push': {
      if (!key) break;
      const item = String(value ?? '');
      const list = Array.isArray(next[key]) ? [...(next[key] as string[])] : [];
      if (item && !list.includes(item)) list.push(item);
      next[key] = list;
      break;
    }
    case 'remove': {
      if (!key) break;
      const item = String(value ?? '');
      const list = Array.isArray(next[key]) ? [...(next[key] as string[])] : [];
      next[key] = list.filter((entry) => entry !== item);
      break;
    }
    case 'unset':
      if (key) delete next[key];
      break;
    case 'questAdd':
      if (operation.id) {
        next.quests = addOrUpdateQuest(next, {
          id: operation.id,
          title: operation.title,
          summary: operation.summary,
          hint: operation.hint,
        });
      }
      break;
    case 'questUpdate':
      if (operation.id) {
        next.quests = updateQuestEntry(next, operation.id, {
          ...(operation.title !== undefined ? { title: operation.title } : {}),
          ...(operation.summary !== undefined ? { summary: operation.summary } : {}),
          ...(operation.hint !== undefined ? { hint: operation.hint } : {}),
        });
      }
      break;
    case 'questComplete':
      if (operation.id) {
        next.quests = completeQuestEntry(next, operation.id, operation.hint);
      }
      break;
    case 'questRemove':
      if (operation.id) {
        next.quests = removeQuestEntry(next, operation.id);
      }
      break;
  }

  return next;
}

export function applyOperations(
  operations: VariableOperation[] | undefined,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): VariableStore {
  if (!operations || operations.length === 0) return cloneVariables(variables);

  let next = cloneVariables(variables);
  for (const op of operations) {
    if (typeof op === 'string') {
      const trimmed = op.trim();
      const condWrap = trimmed.match(/^<<if\s+([^>]+)>>([\s\S]+)<<(?:\/if|endif)>>$/i);
      if (condWrap) {
        const [, condExpr, innerStmt] = condWrap;
        if (evaluateConditionString(condExpr, next, visits, rng)) {
          next = applyStatementString(innerStmt, next, visits, rng);
        }
      } else {
        next = applyStatementString(trimmed, next, visits, rng);
      }
    } else {
      if (op.condition && !evaluateCondition(op.condition, next, visits, rng)) {
        continue;
      }
      next = applyStructuredOperation(op, next);
    }
  }
  return next;
}

export interface ResolvedSceneBlock {
  block: SceneBlock;
  sourceIndex: number;
}

type BlockStreamToken =
  | {
      kind: 'text';
      blockIndex: number;
      block: Extract<SceneBlock, { type: 'text' | 'note' | 'speech' }>;
      text: string;
    }
  | {
      kind: 'atomic';
      blockIndex: number;
      block: SceneBlock;
    }
  | {
      kind: 'if' | 'elseif';
      blockIndex: number;
      condition: string;
      rawTag: string;
    }
  | {
      kind: 'else' | 'endif';
      blockIndex: number;
      rawTag: string;
    };

type BlockAstNode =
  | {
      kind: 'text';
      blockIndex: number;
      block: Extract<SceneBlock, { type: 'text' | 'note' | 'speech' }>;
      text: string;
    }
  | {
      kind: 'atomic';
      blockIndex: number;
      block: SceneBlock;
    }
  | {
      kind: 'if';
      branches: Array<{
        condition: string | null;
        conditionBlockIndex: number;
        rawTag: string;
        children: BlockAstNode[];
      }>;
      closed: boolean;
    };

function findDirectiveTagEnd(text: string, fromIndex: number): number {
  let quote: string | null = null;
  for (let i = fromIndex; i < text.length - 1; i++) {
    const ch = text[i];
    if (quote) {
      if (ch === quote && text[i - 1] !== '\\') {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '>' && text[i + 1] === '>') {
      return i;
    }
  }
  return -1;
}

function tokenizeContentBlock(
  block: Extract<SceneBlock, { type: 'text' | 'note' | 'speech' }>,
  blockIndex: number
): BlockStreamToken[] {
  const tokens: BlockStreamToken[] = [];
  const text = block.content ?? '';
  let cursor = 0;
  let searchFrom = 0;

  while (searchFrom < text.length) {
    const tagStart = text.indexOf('<<', searchFrom);
    if (tagStart === -1) break;

    const afterOpen = text.slice(tagStart + 2);

    const ifMatch = afterOpen.match(/^if\s+/i);
    if (ifMatch) {
      const tagEnd = findDirectiveTagEnd(text, tagStart + 2 + ifMatch[0].length);
      if (tagEnd !== -1) {
        if (tagStart > cursor) {
          tokens.push({ kind: 'text', blockIndex, block, text: text.slice(cursor, tagStart) });
        }
        tokens.push({
          kind: 'if',
          blockIndex,
          condition: text.slice(tagStart + 2 + ifMatch[0].length, tagEnd).trim(),
          rawTag: text.slice(tagStart, tagEnd + 2),
        });
        cursor = tagEnd + 2;
        searchFrom = cursor;
        continue;
      }
    }

    const elseifMatch = afterOpen.match(/^(?:elseif|elif)\s+/i);
    if (elseifMatch) {
      const tagEnd = findDirectiveTagEnd(text, tagStart + 2 + elseifMatch[0].length);
      if (tagEnd !== -1) {
        if (tagStart > cursor) {
          tokens.push({ kind: 'text', blockIndex, block, text: text.slice(cursor, tagStart) });
        }
        tokens.push({
          kind: 'elseif',
          blockIndex,
          condition: text.slice(tagStart + 2 + elseifMatch[0].length, tagEnd).trim(),
          rawTag: text.slice(tagStart, tagEnd + 2),
        });
        cursor = tagEnd + 2;
        searchFrom = cursor;
        continue;
      }
    }

    const elseMatch = afterOpen.match(/^else\s*>>/i);
    if (elseMatch) {
      if (tagStart > cursor) {
        tokens.push({ kind: 'text', blockIndex, block, text: text.slice(cursor, tagStart) });
      }
      const tagEnd = tagStart + 2 + elseMatch[0].length;
      tokens.push({
        kind: 'else',
        blockIndex,
        rawTag: text.slice(tagStart, tagEnd),
      });
      cursor = tagEnd;
      searchFrom = cursor;
      continue;
    }

    const endifMatch = afterOpen.match(/^(?:\/if|endif)\s*>>/i);
    if (endifMatch) {
      if (tagStart > cursor) {
        tokens.push({ kind: 'text', blockIndex, block, text: text.slice(cursor, tagStart) });
      }
      const tagEnd = tagStart + 2 + endifMatch[0].length;
      tokens.push({
        kind: 'endif',
        blockIndex,
        rawTag: text.slice(tagStart, tagEnd),
      });
      cursor = tagEnd;
      searchFrom = cursor;
      continue;
    }

    searchFrom = tagStart + 2;
  }

  if (cursor < text.length) {
    tokens.push({ kind: 'text', blockIndex, block, text: text.slice(cursor) });
  }

  return tokens;
}

function parseBlockAst(
  tokens: BlockStreamToken[],
  startIndex: number,
  stopOnBranchControl: boolean
): {
  nodes: BlockAstNode[];
  nextIndex: number;
  stoppedBy?: BlockStreamToken;
} {
  const nodes: BlockAstNode[] = [];
  let i = startIndex;

  while (i < tokens.length) {
    const tok = tokens[i];

    if (tok.kind === 'text' || tok.kind === 'atomic') {
      nodes.push(tok);
      i++;
      continue;
    }

    if (tok.kind === 'elseif' || tok.kind === 'else' || tok.kind === 'endif') {
      if (stopOnBranchControl) {
        return { nodes, nextIndex: i + 1, stoppedBy: tok };
      }
      // Stray control tag at root level — preserve as literal text if block map is available
      i++;
      continue;
    }

    if (tok.kind === 'if') {
      const branches: Array<{
        condition: string | null;
        conditionBlockIndex: number;
        rawTag: string;
        children: BlockAstNode[];
      }> = [];

      let currentCond: string | null = tok.condition;
      let currentBlockIndex = tok.blockIndex;
      let currentRawTag = tok.rawTag;
      let cursor = i + 1;
      let closed = false;

      while (cursor <= tokens.length) {
        const res = parseBlockAst(tokens, cursor, true);
        branches.push({
          condition: currentCond,
          conditionBlockIndex: currentBlockIndex,
          rawTag: currentRawTag,
          children: res.nodes,
        });
        cursor = res.nextIndex;

        if (!res.stoppedBy) {
          break;
        }
        if (res.stoppedBy.kind === 'endif') {
          closed = true;
          break;
        }
        if (res.stoppedBy.kind === 'elseif') {
          currentCond = res.stoppedBy.condition;
          currentBlockIndex = res.stoppedBy.blockIndex;
          currentRawTag = res.stoppedBy.rawTag;
        } else if (res.stoppedBy.kind === 'else') {
          currentCond = null;
          currentBlockIndex = res.stoppedBy.blockIndex;
          currentRawTag = res.stoppedBy.rawTag;
        }
      }

      nodes.push({ kind: 'if', branches, closed });
      i = cursor;
      continue;
    }
  }

  return { nodes, nextIndex: i };
}

/**
 * Resolves SugarCube-style <<if ...>>...<<elseif ...>>...<<else>>...<<endif>> blocks
 * even when branches span across multiple scene blocks (e.g. text + speech + text).
 * Merges kept fragments from the same source block and filters by block.condition.
 */
export function resolveSceneBlocks(
  blocks: SceneBlock[],
  variables: VariableStore,
  visits: Record<string, number>,
  frameSeed = 1
): ResolvedSceneBlock[] {
  const rngCache = new Map<number, () => number>();
  const getBlockRng = (blockIndex: number): (() => number) => {
    let rng = rngCache.get(blockIndex);
    if (!rng) {
      rng = createSeededRng(frameSeed + blockIndex * 7919);
      rngCache.set(blockIndex, rng);
    }
    return rng;
  };

  const conditionCache = new Map<number, boolean>();
  const checkBlockCondition = (blockIndex: number, block: SceneBlock): boolean => {
    if (!block.condition) return true;
    const cached = conditionCache.get(blockIndex);
    if (cached !== undefined) return cached;
    const passed = evaluateCondition(block.condition, variables, visits, getBlockRng(blockIndex));
    conditionCache.set(blockIndex, passed);
    return passed;
  };

  // Tokenize all blocks into a unified stream
  const tokens: BlockStreamToken[] = [];
  for (let idx = 0; idx < blocks.length; idx++) {
    const block = blocks[idx];
    if (block.type === 'text' || block.type === 'note' || block.type === 'speech') {
      tokens.push(...tokenizeContentBlock(block, idx));
    } else {
      tokens.push({ kind: 'atomic', blockIndex: idx, block });
    }
  }

  const { nodes } = parseBlockAst(tokens, 0, false);

  type CollectedPiece =
    | {
        kind: 'text';
        blockIndex: number;
        block: Extract<SceneBlock, { type: 'text' | 'note' | 'speech' }>;
        text: string;
      }
    | {
        kind: 'atomic';
        blockIndex: number;
        block: SceneBlock;
      };

  const collected: CollectedPiece[] = [];

  const evalNodes = (list: BlockAstNode[]) => {
    for (const node of list) {
      if (node.kind === 'text') {
        if (checkBlockCondition(node.blockIndex, node.block)) {
          collected.push(node);
        }
      } else if (node.kind === 'atomic') {
        if (checkBlockCondition(node.blockIndex, node.block)) {
          collected.push(node);
        }
      } else if (node.kind === 'if') {
        if (!node.closed) {
          // Unclosed <<if>> fallback: emit branches as-is so authors see raw tags
          for (const branch of node.branches) {
            const ownerBlock = blocks[branch.conditionBlockIndex];
            if (
              ownerBlock &&
              (ownerBlock.type === 'text' || ownerBlock.type === 'note' || ownerBlock.type === 'speech') &&
              checkBlockCondition(branch.conditionBlockIndex, ownerBlock)
            ) {
              collected.push({
                kind: 'text',
                blockIndex: branch.conditionBlockIndex,
                block: ownerBlock,
                text: branch.rawTag,
              });
            }
            evalNodes(branch.children);
          }
          continue;
        }

        for (const branch of node.branches) {
          if (
            branch.condition === null ||
            evaluateConditionString(
              branch.condition,
              variables,
              visits,
              getBlockRng(branch.conditionBlockIndex)
            )
          ) {
            evalNodes(branch.children);
            break;
          }
        }
      }
    }
  };

  evalNodes(nodes);

  // Merge adjacent text pieces originating from the same source block
  const resolved: ResolvedSceneBlock[] = [];
  for (const piece of collected) {
    if (piece.kind === 'atomic') {
      resolved.push({ block: piece.block, sourceIndex: piece.blockIndex });
      continue;
    }

    const prev = resolved[resolved.length - 1];
    if (
      prev &&
      prev.sourceIndex === piece.blockIndex &&
      (prev.block.type === 'text' || prev.block.type === 'note' || prev.block.type === 'speech')
    ) {
      prev.block = {
        ...prev.block,
        content: prev.block.content + piece.text,
      };
    } else {
      resolved.push({
        block: { ...piece.block, content: piece.text },
        sourceIndex: piece.blockIndex,
      });
    }
  }

  return resolved.filter(({ block }) => {
    if (block.type === 'text' || block.type === 'speech') {
      return block.content.trim().length > 0;
    }
    if (block.type === 'note') {
      return Boolean(block.title?.trim()) || block.content.trim().length > 0;
    }
    return true;
  });
}

/**
 * Transitions deterministically into a target scene, applying:
 * 1. Choice effects (if coming from a choice)
 * 2. Incrementing scene visit count
 * 3. Scene onFirstVisit (if visit count === 1)
 * 4. Scene onEnter
 * 5. Inline <<set ...>> directives inside visible text/note/speech blocks
 */
export function enterScene(
  targetScene: Scene,
  prevVariables: VariableStore,
  prevVisits: Record<string, number>,
  prevStep: number,
  choiceEffects?: VariableOperation[]
): HistoryFrame {
  let vars = applyOperations(choiceEffects, prevVariables, prevVisits);

  const nextVisits = { ...prevVisits };
  const count = (nextVisits[targetScene.id] ?? 0) + 1;
  nextVisits[targetScene.id] = count;

  if (count === 1 && targetScene.onFirstVisit) {
    vars = applyOperations(targetScene.onFirstVisit, vars, nextVisits);
  }

  if (targetScene.onEnter) {
    vars = applyOperations(targetScene.onEnter, vars, nextVisits);
  }

  const seed = Math.floor(Math.random() * 0x7fffffff) + 1;

  // Resolve visible blocks (including cross-block <<if ...>> branches) and run <<set ...>> / input defaults
  const resolvedBlocks = resolveSceneBlocks(targetScene.blocks, vars, nextVisits, seed);
  for (const { block, sourceIndex } of resolvedBlocks) {
    const blockRng = createSeededRng(seed + sourceIndex * 7919);
    if (block.type === 'text' || block.type === 'note' || block.type === 'speech') {
      const res = processPassageDirectives(block.content, vars, nextVisits, blockRng);
      vars = res.variables;
    } else if (block.type === 'input' && block.defaultValue !== undefined) {
      const cleanKey = block.var.startsWith('$') ? block.var.slice(1) : block.var;
      if (cleanKey && vars[cleanKey] === undefined) {
        vars[cleanKey] = block.defaultValue;
      }
    }
  }

  return {
    sceneId: targetScene.id,
    variables: vars,
    visits: nextVisits,
    step: prevStep + 1,
    seed,
  };
}

export function formatVariableValue(val: VariableValue | undefined): string {
  if (val === undefined || val === '') return '—';
  if (typeof val === 'boolean') return val ? 'Yes' : 'No';
  if (Array.isArray(val)) {
    if (val.length === 0) return 'Empty';
    return val
      .map((item) => {
        if (typeof item === 'object' && item !== null) {
          if ('title' in item && item.title) {
            return String(item.title);
          }
          return JSON.stringify(item);
        }
        return String(item);
      })
      .join(', ');
  }
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    return keys.length === 0 ? 'Empty' : JSON.stringify(val);
  }
  return String(val);
}
