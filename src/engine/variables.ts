import type {
  ConditionRule,
  HistoryFrame,
  Scene,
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
  const { var: key, op, value } = operation;

  switch (op) {
    case 'set':
      if (value !== undefined) {
        next[key] = Array.isArray(value) ? [...value] : value;
      }
      break;
    case 'add':
      next[key] = Number(next[key] ?? 0) + Number(value ?? 0);
      break;
    case 'sub':
      next[key] = Number(next[key] ?? 0) - Number(value ?? 0);
      break;
    case 'mul':
      next[key] = Number(next[key] ?? 0) * Number(value ?? 1);
      break;
    case 'toggle':
      next[key] = !isTruthy(next[key]);
      break;
    case 'push': {
      const item = String(value ?? '');
      const list = Array.isArray(next[key]) ? [...(next[key] as string[])] : [];
      if (item && !list.includes(item)) list.push(item);
      next[key] = list;
      break;
    }
    case 'remove': {
      const item = String(value ?? '');
      const list = Array.isArray(next[key]) ? [...(next[key] as string[])] : [];
      next[key] = list.filter((entry) => entry !== item);
      break;
    }
    case 'unset':
      delete next[key];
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

/**
 * Transitions deterministically into a target scene, applying:
 * 1. Choice effects (if coming from a choice)
 * 2. Incrementing scene visit count
 * 3. Scene onFirstVisit (if visit count === 1)
 * 4. Scene onEnter
 * 5. Inline <<set ...>> directives inside visible text/note blocks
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

  // Run inline <<set ...>> directives and initialize unset input defaults on visible blocks
  for (let idx = 0; idx < targetScene.blocks.length; idx++) {
    const block = targetScene.blocks[idx];
    const blockRng = createSeededRng(seed + idx * 7919);
    if (!evaluateCondition(block.condition, vars, nextVisits, blockRng)) continue;
    if (block.type === 'text' || block.type === 'note') {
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
  if (Array.isArray(val)) return val.length === 0 ? 'Empty' : val.join(', ');
  if (typeof val === 'object') {
    const keys = Object.keys(val);
    return keys.length === 0 ? 'Empty' : JSON.stringify(val);
  }
  return String(val);
}
