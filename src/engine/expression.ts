import type { VariableStore, VariableValue } from './types';
import {
  addOrUpdateQuest,
  completeQuestEntry,
  hasActiveQuest,
  isQuestCompleted,
  removeQuestEntry,
  updateQuestEntry,
} from './quests';

function stripDollar(name: string): string {
  return name.startsWith('$') ? name.slice(1) : name;
}

function deepCloneValue(val: VariableValue): VariableValue {
  if (Array.isArray(val)) {
    return val.map((item) => deepCloneValue(item));
  }
  if (typeof val === 'object' && val !== null) {
    const copy: Record<string, VariableValue | undefined> = {};
    for (const [k, v] of Object.entries(val)) {
      if (v !== undefined) {
        copy[k] = deepCloneValue(v);
      }
    }
    return copy;
  }
  return val;
}

export function cloneVariables(vars: VariableStore): VariableStore {
  const next: VariableStore = {};
  for (const [key, val] of Object.entries(vars)) {
    next[key] = deepCloneValue(val);
  }
  return next;
}

function parseLiteral(raw: string): VariableValue | undefined {
  const trimmed = raw.trim();
  if (trimmed === 'true') return true;
  if (trimmed === 'false') return false;
  if (
    (trimmed.startsWith('"') && trimmed.endsWith('"')) ||
    (trimmed.startsWith("'") && trimmed.endsWith("'"))
  ) {
    return trimmed.slice(1, -1);
  }
  if (/^-?\d+(\.\d+)?$/.test(trimmed)) {
    return Number(trimmed);
  }
  if (trimmed.startsWith('[') && trimmed.endsWith(']')) {
    const inner = trimmed.slice(1, -1).trim();
    if (!inner) return [];
    return inner
      .split(',')
      .map((part) => {
        const lit = parseLiteral(part);
        return typeof lit === 'string' ? lit : String(lit ?? part.trim());
      });
  }
  return undefined;
}

function getByPath(variables: VariableStore, path: string): VariableValue | undefined {
  if (path in variables) return variables[path];
  if (!path.includes('.')) return undefined;
  const parts = path.split('.');
  let current: unknown = variables;
  for (const part of parts) {
    if (typeof current !== 'object' || current === null || Array.isArray(current)) {
      return undefined;
    }
    current = (current as Record<string, unknown>)[part];
  }
  return current as VariableValue | undefined;
}

function setByPath(variables: VariableStore, path: string, value: VariableValue): void {
  if (!path.includes('.')) {
    variables[path] = value;
    return;
  }
  const parts = path.split('.');
  let current: Record<string, VariableValue> = variables;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i];
    const existing = current[key];
    if (typeof existing !== 'object' || existing === null || Array.isArray(existing)) {
      current[key] = {};
    }
    current = current[key] as Record<string, VariableValue>;
  }
  current[parts[parts.length - 1]] = value;
}

function deleteByPath(variables: VariableStore, path: string): void {
  if (!path.includes('.')) {
    delete variables[path];
    return;
  }
  const parts = path.split('.');
  let current: unknown = variables;
  for (let i = 0; i < parts.length - 1; i++) {
    if (typeof current !== 'object' || current === null || Array.isArray(current)) return;
    current = (current as Record<string, unknown>)[parts[i]];
  }
  if (typeof current === 'object' && current !== null && !Array.isArray(current)) {
    delete (current as Record<string, unknown>)[parts[parts.length - 1]];
  }
}

export function resolveIdentifier(
  rawName: string,
  variables: VariableStore,
  visits: Record<string, number>
): VariableValue | undefined {
  const clean = stripDollar(rawName.trim());

  if (clean.startsWith('visits.')) {
    const sceneKey = clean.slice('visits.'.length);
    return visits[sceneKey] ?? 0;
  }

  if (clean.endsWith('.length')) {
    const base = clean.slice(0, -'.length'.length);
    const val = getByPath(variables, base);
    if (Array.isArray(val) || typeof val === 'string') {
      return val.length;
    }
    return 0;
  }

  return getByPath(variables, clean);
}

function resolveValueOrIdentifier(
  token: string,
  variables: VariableStore,
  visits: Record<string, number>
): VariableValue | undefined {
  const lit = parseLiteral(token);
  if (lit !== undefined) return lit;
  return resolveIdentifier(token, variables, visits);
}

export function isTruthy(val: VariableValue | undefined): boolean {
  if (val === undefined) return false;
  if (typeof val === 'boolean') return val;
  if (typeof val === 'number') return val !== 0;
  if (typeof val === 'string') return val.length > 0;
  if (Array.isArray(val)) return val.length > 0;
  if (typeof val === 'object') return Object.keys(val).length > 0;
  return Boolean(val);
}

export function createSeededRng(seed: number): () => number {
  let state = (seed >>> 0) || 1;
  return () => {
    state = (state + 0x6d2b79f5) | 0;
    let t = Math.imul(state ^ (state >>> 15), 1 | state);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/**
 * Safely evaluates a single or compound condition string without eval().
 * Supports: &&, ||, and, or, ! / not, ==, !=, >=, <=, >, <,
 * eq, neq, is, isnot, gt, gte, lt, lte, includes, excludes,
 * arithmetic (+, -, *, /, %), math/random functions, visits('id'), parentheses.
 */
export function evaluateConditionString(
  expr: string,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return true;

  // Split by top-level || or "or"
  const orParts = splitTopLevelLogical(trimmed, '||', 'or');
  if (orParts.length > 1) {
    return orParts.some((part) => evaluateConditionString(part, variables, visits, rng));
  }

  // Split by top-level && or "and"
  const andParts = splitTopLevelLogical(trimmed, '&&', 'and');
  if (andParts.length > 1) {
    return andParts.every((part) => evaluateConditionString(part, variables, visits, rng));
  }

  // Strip outer parentheses if balanced
  if (trimmed.startsWith('(') && trimmed.endsWith(')') && isBalancedWrap(trimmed)) {
    return evaluateConditionString(trimmed.slice(1, -1), variables, visits, rng);
  }

  // Unary negation
  if (trimmed.startsWith('!')) {
    return !evaluateConditionString(trimmed.slice(1), variables, visits, rng);
  }
  if (/^not\s+/i.test(trimmed)) {
    return !evaluateConditionString(trimmed.replace(/^not\s+/i, ''), variables, visits, rng);
  }

  // includes / excludes
  const incMatch = trimmed.match(/^(.+?)\s+(includes|contains|excludes)\s+(.+)$/i);
  if (incMatch) {
    const [, leftRaw, opRaw, rightRaw] = incMatch;
    const left = evaluateValueExpression(leftRaw, variables, visits, rng);
    const right = evaluateValueExpression(rightRaw, variables, visits, rng);
    const needle = String(right ?? '');
    const has = Array.isArray(left)
      ? left.includes(needle)
      : typeof left === 'string'
        ? left.includes(needle)
        : false;
    return opRaw.toLowerCase() === 'excludes' ? !has : has;
  }

  // Binary comparison operators (symbol or SugarCube keyword)
  const compMatch = findTopLevelComparison(trimmed);
  if (compMatch) {
    const { leftRaw, op, rightRaw } = compMatch;
    const left = resolveOperand(leftRaw, variables, visits, rng);
    const right = resolveOperand(rightRaw, variables, visits, rng);

    switch (op) {
      case '==':
      case '===':
      case 'eq':
      case 'is':
        return left === right;
      case '!=':
      case '!==':
      case 'neq':
      case 'isnot':
        return left !== right;
      case '>':
      case 'gt':
        return Number(left ?? 0) > Number(right ?? 0);
      case '>=':
      case 'gte':
        return Number(left ?? 0) >= Number(right ?? 0);
      case '<':
      case 'lt':
        return Number(left ?? 0) < Number(right ?? 0);
      case '<=':
      case 'lte':
        return Number(left ?? 0) <= Number(right ?? 0);
    }
  }

  // Single operand truthy check
  return isTruthy(resolveOperand(trimmed, variables, visits, rng));
}

function findTopLevelComparison(
  input: string
): { leftRaw: string; op: string; rightRaw: string } | null {
  let depth = 0;
  let quote: string | null = null;
  const symOps = ['===', '!==', '==', '!=', '>=', '<=', '>', '<'];
  const wordOps = ['isnot', 'neq', 'gte', 'lte', 'eq', 'is', 'gt', 'lt'];

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote && input[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') {
      depth++;
      continue;
    }
    if (ch === ')') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth !== 0) continue;

    for (const sym of symOps) {
      if (input.slice(i, i + sym.length) === sym) {
        return {
          leftRaw: input.slice(0, i),
          op: sym,
          rightRaw: input.slice(i + sym.length),
        };
      }
    }

    if (/\s/.test(ch)) {
      const rest = input.slice(i + 1);
      for (const word of wordOps) {
        const re = new RegExp(`^(${word})(?=\\s|\\(|"|'|\\$)`, 'i');
        const m = rest.match(re);
        if (m) {
          return {
            leftRaw: input.slice(0, i),
            op: word.toLowerCase(),
            rightRaw: rest.slice(m[0].length),
          };
        }
      }
    }
  }

  return null;
}

function splitTopLevelLogical(input: string, symbol: string, keyword: string): string[] {
  const parts: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let lastIndex = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote && input[i - 1] !== '\\') {
        quote = null;
      }
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') depth = Math.max(0, depth - 1);
    else if (depth === 0) {
      if (input.slice(i, i + symbol.length) === symbol) {
        parts.push(input.slice(lastIndex, i));
        lastIndex = i + symbol.length;
        i += symbol.length - 1;
      } else if (/\s/.test(ch)) {
        const rest = input.slice(i + 1);
        const re = new RegExp(`^(${keyword})(?=\\s|\\()`, 'i');
        const m = rest.match(re);
        if (m) {
          parts.push(input.slice(lastIndex, i));
          lastIndex = i + 1 + m[0].length;
          i = lastIndex - 1;
        }
      }
    }
  }
  parts.push(input.slice(lastIndex));
  return parts;
}

function resolveOperand(
  raw: string,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): VariableValue | undefined {
  return evaluateValueExpression(raw, variables, visits, rng);
}

function splitTopLevelCommas(input: string): string[] {
  const args: string[] = [];
  let depth = 0;
  let quote: string | null = null;
  let start = 0;

  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote && input[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(' || ch === '[') depth++;
    else if (ch === ')' || ch === ']') depth = Math.max(0, depth - 1);
    else if (depth === 0 && ch === ',') {
      args.push(input.slice(start, i).trim());
      start = i + 1;
    }
  }
  const tail = input.slice(start).trim();
  if (tail.length > 0 || args.length > 0) {
    args.push(tail);
  }
  return args;
}

function findTopLevelBinaryOp(
  input: string,
  operators: string[]
): { left: string; op: string; right: string } | null {
  let depth = 0;
  let quote: string | null = null;

  // Scan right-to-left for left-associative evaluation
  for (let i = input.length - 1; i >= 0; i--) {
    const ch = input[i];
    if (quote) {
      if (ch === quote && input[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === ')' || ch === ']') {
      depth++;
      continue;
    }
    if (ch === '(' || ch === '[') {
      depth = Math.max(0, depth - 1);
      continue;
    }
    if (depth !== 0) continue;

    if (operators.includes(ch)) {
      const leftPart = input.slice(0, i).trim();
      // Ignore unary + / - when nothing precedes it or preceded by another operator
      if ((ch === '+' || ch === '-') && (!leftPart || /[+\-*/%(]$/.test(leftPart))) {
        continue;
      }
      return {
        left: leftPart,
        op: ch,
        right: input.slice(i + 1).trim(),
      };
    }
  }

  return null;
}

function evaluateBuiltinFunction(
  fnName: string,
  args: Array<VariableValue | undefined>,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number
): VariableValue | undefined {
  const lower = fnName.toLowerCase();

  switch (lower) {
    case 'visits': {
      const sceneKey = String(args[0] ?? '');
      return visits[sceneKey] ?? 0;
    }
    case 'hasquest': {
      const questId = String(args[0] ?? '');
      return hasActiveQuest(variables, questId);
    }
    case 'questcompleted': {
      const questId = String(args[0] ?? '');
      return isQuestCompleted(variables, questId);
    }
    case 'random': {
      if (args.length === 0) return rng();
      if (args.length === 1) {
        const max = Math.floor(Number(args[0] ?? 0));
        if (max <= 0) return 0;
        return Math.floor(rng() * (max + 1));
      }
      const lo = Math.ceil(Number(args[0] ?? 0));
      const hi = Math.floor(Number(args[1] ?? 0));
      if (hi <= lo) return lo;
      return lo + Math.floor(rng() * (hi - lo + 1));
    }
    case 'randomfloat':
    case 'randfloat': {
      const lo = Number(args[0] ?? 0);
      const hi = Number(args[1] ?? 1);
      return lo + rng() * (hi - lo);
    }
    case 'chance': {
      const pct = Number(args[0] ?? 0);
      return rng() * 100 < pct;
    }
    case 'either': {
      if (args.length === 0) return '';
      if (args.length === 1 && Array.isArray(args[0])) {
        const arr = args[0];
        if (arr.length === 0) return '';
        return arr[Math.floor(rng() * arr.length)];
      }
      return args[Math.floor(rng() * args.length)];
    }
    case 'dice': {
      const count = Math.max(0, Math.min(100, Math.floor(Number(args[0] ?? 1))));
      const sides = Math.max(1, Math.floor(Number(args[1] ?? 6)));
      let total = 0;
      for (let i = 0; i < count; i++) {
        total += 1 + Math.floor(rng() * sides);
      }
      return total;
    }
    case 'roll': {
      const sides = Math.max(1, Math.floor(Number(args[0] ?? 6)));
      return 1 + Math.floor(rng() * sides);
    }
    case 'round':
      return Math.round(Number(args[0] ?? 0));
    case 'floor':
      return Math.floor(Number(args[0] ?? 0));
    case 'ceil':
      return Math.ceil(Number(args[0] ?? 0));
    case 'abs':
      return Math.abs(Number(args[0] ?? 0));
    case 'min': {
      const nums = args.map((a) => Number(a ?? 0));
      return nums.length ? Math.min(...nums) : 0;
    }
    case 'max': {
      const nums = args.map((a) => Number(a ?? 0));
      return nums.length ? Math.max(...nums) : 0;
    }
    case 'clamp': {
      const val = Number(args[0] ?? 0);
      const lo = Number(args[1] ?? 0);
      const hi = Number(args[2] ?? 100);
      return Math.min(Math.max(val, lo), hi);
    }
    default:
      return undefined;
  }
}

export function evaluateValueExpression(
  raw: string,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): VariableValue | undefined {
  const trimmed = raw.trim();
  if (!trimmed) return undefined;

  // Strip balanced outer parentheses
  if (trimmed.startsWith('(') && trimmed.endsWith(')') && isBalancedWrap(trimmed)) {
    return evaluateValueExpression(trimmed.slice(1, -1), variables, visits, rng);
  }

  // Exact literal check first (so "-5" or "['a', 'b']" parses directly)
  const lit = parseLiteral(trimmed);
  if (lit !== undefined) return lit;

  // Additive (+, -)
  const addSplit = findTopLevelBinaryOp(trimmed, ['+', '-']);
  if (addSplit) {
    const lVal = evaluateValueExpression(addSplit.left, variables, visits, rng);
    const rVal = evaluateValueExpression(addSplit.right, variables, visits, rng);
    if (addSplit.op === '+' && (typeof lVal === 'string' || typeof rVal === 'string')) {
      return `${lVal ?? ''}${rVal ?? ''}`;
    }
    const lNum = Number(lVal ?? 0);
    const rNum = Number(rVal ?? 0);
    return addSplit.op === '+' ? lNum + rNum : lNum - rNum;
  }

  // Multiplicative (*, /, %)
  const mulSplit = findTopLevelBinaryOp(trimmed, ['*', '/', '%']);
  if (mulSplit) {
    const lNum = Number(evaluateValueExpression(mulSplit.left, variables, visits, rng) ?? 0);
    const rNum = Number(evaluateValueExpression(mulSplit.right, variables, visits, rng) ?? 0);
    if (mulSplit.op === '*') return lNum * rNum;
    if (mulSplit.op === '/') return rNum === 0 ? 0 : lNum / rNum;
    return rNum === 0 ? 0 : lNum % rNum;
  }

  // Unary + / -
  if (trimmed.startsWith('-')) {
    return -Number(evaluateValueExpression(trimmed.slice(1), variables, visits, rng) ?? 0);
  }
  if (trimmed.startsWith('+')) {
    return Number(evaluateValueExpression(trimmed.slice(1), variables, visits, rng) ?? 0);
  }

  // Function call: fnName(arg1, arg2, ...)
  const fnMatch = trimmed.match(/^([a-zA-Z_][a-zA-Z0-9_]*)\(([\s\S]*)\)$/);
  if (fnMatch) {
    const fnName = fnMatch[1];
    const argStr = fnMatch[2].trim();
    const rawArgs = argStr ? splitTopLevelCommas(argStr) : [];
    const evalArgs = rawArgs.map((arg) => evaluateValueExpression(arg, variables, visits, rng));
    return evaluateBuiltinFunction(fnName, evalArgs, variables, visits, rng);
  }

  // Variable / dotted path / visits.x / .length
  return resolveValueOrIdentifier(trimmed, variables, visits);
}

function isBalancedWrap(input: string): boolean {
  let depth = 0;
  let quote: string | null = null;
  for (let i = 0; i < input.length; i++) {
    const ch = input[i];
    if (quote) {
      if (ch === quote && input[i - 1] !== '\\') quote = null;
      continue;
    }
    if (ch === '"' || ch === "'") {
      quote = ch;
      continue;
    }
    if (ch === '(') depth++;
    else if (ch === ')') {
      depth--;
      if (depth === 0 && i < input.length - 1) {
        return false;
      }
    }
  }
  return depth === 0;
}

/**
 * Executes a SugarCube-style assignment string on a cloned VariableStore.
 * Supports:
 * - $var = expr (including math and random functions)
 * - $var += n, $var -= n, $var *= n, $var /= n, $var %= n
 * - $var = !$var (toggle)
 * - $list.push("item"), $list.remove("item")
 * - unset $var
 */
export function applyStatementString(
  statement: string,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): VariableStore {
  const next = cloneVariables(variables);
  const trimmed = statement.trim();
  if (!trimmed) return next;

  // Quest helper calls: questAdd(...), questUpdate(...), questHint(...), questComplete(...), questRemove(...)
  const questCall = trimmed.match(/^(questAdd|questUpdate|questHint|questComplete|questRemove)\(([\s\S]*)\)$/i);
  if (questCall) {
    const fn = questCall[1].toLowerCase();
    const rawArgs = questCall[2].trim() ? splitTopLevelCommas(questCall[2].trim()) : [];
    const args = rawArgs.map((arg) => {
      const v = evaluateValueExpression(arg, next, visits, rng);
      return v === undefined ? undefined : String(v);
    });

    if (fn === 'questadd' && args[0]) {
      next.quests = addOrUpdateQuest(next, {
        id: args[0],
        title: args[1] ?? args[0],
        summary: args[2] ?? '',
        hint: args[3],
      });
    } else if (fn === 'questhint' && args[0]) {
      next.quests = updateQuestEntry(next, args[0], {
        hint: args[1] ?? '',
      });
    } else if (fn === 'questupdate' && args[0]) {
      next.quests = updateQuestEntry(next, args[0], {
        ...(args[1] !== undefined && args[1] !== '' ? { summary: args[1] } : {}),
        ...(args[2] !== undefined ? { hint: args[2] } : {}),
      });
    } else if (fn === 'questcomplete' && args[0]) {
      next.quests = completeQuestEntry(next, args[0], args[1]);
    } else if (fn === 'questremove' && args[0]) {
      next.quests = removeQuestEntry(next, args[0]);
    }
    return next;
  }

  // unset $var
  const unsetMatch = trimmed.match(/^unset\s+(\$?[a-zA-Z_][a-zA-Z0-9_.]*)$/);
  if (unsetMatch) {
    deleteByPath(next, stripDollar(unsetMatch[1]));
    return next;
  }

  // $arr.push("val") or $arr.remove("val")
  const arrMethod = trimmed.match(/^(\$?[a-zA-Z_][a-zA-Z0-9_.]*)\.(push|remove)\((.+)\)$/);
  if (arrMethod) {
    const varName = stripDollar(arrMethod[1]);
    const method = arrMethod[2];
    const argVal = evaluateValueExpression(arrMethod[3], next, visits, rng);
    const item = String(argVal ?? '');
    const existing = getByPath(next, varName);
    const current = Array.isArray(existing) ? [...existing] : [];
    if (method === 'push') {
      if (!current.includes(item)) current.push(item);
      setByPath(next, varName, current);
    } else {
      setByPath(
        next,
        varName,
        current.filter((x) => x !== item)
      );
    }
    return next;
  }

  // Compound numeric assignment: +=, -=, *=, /=, %=
  const compoundMatch = trimmed.match(/^(\$?[a-zA-Z_][a-zA-Z0-9_.]*)\s*(\+=|-=|\*=|\/=|%=)\s*(.+)$/);
  if (compoundMatch) {
    const varName = stripDollar(compoundMatch[1]);
    const op = compoundMatch[2];
    const rhsVal = Number(evaluateValueExpression(compoundMatch[3], next, visits, rng) ?? 0);
    const curVal = Number(getByPath(next, varName) ?? 0);
    if (!Number.isNaN(rhsVal)) {
      if (op === '+=') setByPath(next, varName, curVal + rhsVal);
      else if (op === '-=') setByPath(next, varName, curVal - rhsVal);
      else if (op === '*=') setByPath(next, varName, curVal * rhsVal);
      else if (op === '/=') setByPath(next, varName, rhsVal === 0 ? 0 : curVal / rhsVal);
      else if (op === '%=') setByPath(next, varName, rhsVal === 0 ? 0 : curVal % rhsVal);
    }
    return next;
  }

  // Simple assignment: $var = expr
  const assignMatch = trimmed.match(/^(\$?[a-zA-Z_][a-zA-Z0-9_.]*)\s*=\s*(.+)$/);
  if (assignMatch) {
    const varName = stripDollar(assignMatch[1]);
    const rhsRaw = assignMatch[2].trim();

    // Toggle check: !$var or not $var
    if (rhsRaw.startsWith('!') || /^not\s+/i.test(rhsRaw)) {
      const target = rhsRaw.replace(/^(!|not\s+)/i, '').trim();
      setByPath(next, varName, !isTruthy(evaluateValueExpression(target, next, visits, rng)));
      return next;
    }

    const val = evaluateValueExpression(rhsRaw, next, visits, rng);
    if (val !== undefined) {
      setByPath(next, varName, deepCloneValue(val));
    }
  }

  return next;
}

/**
 * Interpolates {{varName}} or {{$varName}} or {{arr.join(", ")}} inside text.
 */
export function interpolateText(
  text: string,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): string {
  return text.replace(/\{\{([^}]+)\}\}/g, (_full, expr: string) => {
    const trimmed = expr.trim();

    // Support {{arr.join(", ")}}
    const joinMatch = trimmed.match(/^(\$?[a-zA-Z_][a-zA-Z0-9_.]*)\.join\((['"])(.*?)\2\)$/);
    if (joinMatch) {
      const val = getByPath(variables, stripDollar(joinMatch[1]));
      if (Array.isArray(val)) {
        return val.length > 0 ? val.join(joinMatch[3]) : 'none';
      }
      return '';
    }

    const resolved = resolveOperand(trimmed, variables, visits, rng);
    if (resolved === undefined) return '';
    if (Array.isArray(resolved)) return resolved.join(', ');
    if (typeof resolved === 'object') return JSON.stringify(resolved);
    return String(resolved);
  });
}

/**
 * Processes SugarCube-inspired <<if ...>>...<<elseif ...>>...<<else>>...<</if>>
 * blocks and <<set ...>> directives inside a passage string.
 */
export function processPassageDirectives(
  rawText: string,
  initialVariables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): { text: string; variables: VariableStore } {
  let vars = cloneVariables(initialVariables);

  // First, recursively resolve conditional <<if ...>> blocks
  const resolvedConditionals = resolveConditionalBlocks(rawText, vars, visits, rng);

  // Next, execute any remaining <<set ...>> or <<quest* ...>> statements in order
  const cleaned = executeInlineStatements(resolvedConditionals, (stmt) => {
    vars = applyStatementString(stmt, vars, visits, rng);
  });

  // Finally, interpolate {{var}} placeholders
  const interpolated = interpolateText(cleaned, vars, visits, rng);
  return { text: interpolated.trim(), variables: vars };
}

function executeInlineStatements(
  input: string,
  onStatement: (stmt: string) => void
): string {
  let out = '';
  let cursor = 0;

  while (cursor < input.length) {
    const tagStart = input.indexOf('<<', cursor);
    if (tagStart === -1) {
      out += input.slice(cursor);
      break;
    }

    const afterOpen = input.slice(tagStart + 2);
    const setMatch = afterOpen.match(/^set\s+/i);
    const questMatch = afterOpen.match(/^(quest(?:Add|Update|Hint|Complete|Remove)\s*\()/i);
    if (!setMatch && !questMatch) {
      out += input.slice(cursor, tagStart + 2);
      cursor = tagStart + 2;
      continue;
    }

    // Scan for closing >> while respecting quoted strings
    let quote: string | null = null;
    let tagEnd = -1;
    for (let i = tagStart + 2; i < input.length - 1; i++) {
      const ch = input[i];
      if (quote) {
        if (ch === quote && input[i - 1] !== '\\') quote = null;
        continue;
      }
      if (ch === '"' || ch === "'") {
        quote = ch;
        continue;
      }
      if (ch === '>' && input[i + 1] === '>') {
        tagEnd = i;
        break;
      }
    }

    if (tagEnd === -1) {
      out += input.slice(cursor);
      break;
    }

    out += input.slice(cursor, tagStart);
    const inner = setMatch
      ? input.slice(tagStart + 2 + setMatch[0].length, tagEnd).trim()
      : input.slice(tagStart + 2, tagEnd).trim();
    if (inner) {
      onStatement(inner);
    }
    cursor = tagEnd + 2;
  }

  return out;
}

function findNextMatch(
  input: string,
  regex: RegExp,
  fromIndex: number
): { idx: number; len: number } | null {
  regex.lastIndex = fromIndex;
  const m = regex.exec(input);
  if (!m) return null;
  return { idx: m.index, len: m[0].length };
}

function resolveConditionalBlocks(
  input: string,
  variables: VariableStore,
  visits: Record<string, number>,
  rng: () => number = Math.random
): string {
  let output = '';
  let cursor = 0;

  while (cursor < input.length) {
    const startMatch = findNextMatch(input, /<<if\s+/gi, cursor);
    if (!startMatch) {
      output += input.slice(cursor);
      break;
    }

    const startIdx = startMatch.idx;
    output += input.slice(cursor, startIdx);
    const openEnd = input.indexOf('>>', startIdx);
    if (openEnd === -1) {
      output += input.slice(startIdx);
      break;
    }

    const firstCondition = input.slice(startIdx + startMatch.len, openEnd).trim();

    // Find matching <</if>> or <<endif>> while tracking nested <<if
    let depth = 1;
    let scan = openEnd + 2;
    const branches: Array<{ condition: string | null; bodyStart: number; bodyEnd: number }> = [];
    let currentCondition: string | null = firstCondition;
    let currentBodyStart = openEnd + 2;

    while (scan < input.length && depth > 0) {
      const nextIf = findNextMatch(input, /<<if\s+/gi, scan);
      const nextElseIf =
        depth === 1 ? findNextMatch(input, /<<(?:elseif|elif)\s+/gi, scan) : null;
      const nextElse = depth === 1 ? findNextMatch(input, /<<else>>/gi, scan) : null;
      const nextEndIf = findNextMatch(input, /<<(?:\/if|endif)>>/gi, scan);

      const candidates = [
        nextIf ? { type: 'if', idx: nextIf.idx, len: nextIf.len } : null,
        nextElseIf ? { type: 'elseif', idx: nextElseIf.idx, len: nextElseIf.len } : null,
        nextElse ? { type: 'else', idx: nextElse.idx, len: nextElse.len } : null,
        nextEndIf ? { type: 'endif', idx: nextEndIf.idx, len: nextEndIf.len } : null,
      ].filter((c): c is { type: string; idx: number; len: number } => c !== null);

      if (candidates.length === 0) break;
      candidates.sort((a, b) => a.idx - b.idx);
      const nearest = candidates[0];

      if (nearest.type === 'if') {
        depth++;
        scan = nearest.idx + nearest.len;
      } else if (nearest.type === 'elseif') {
        const tagClose = input.indexOf('>>', nearest.idx);
        if (tagClose === -1) break;
        branches.push({
          condition: currentCondition,
          bodyStart: currentBodyStart,
          bodyEnd: nearest.idx,
        });
        currentCondition = input.slice(nearest.idx + nearest.len, tagClose).trim();
        currentBodyStart = tagClose + 2;
        scan = tagClose + 2;
      } else if (nearest.type === 'else') {
        branches.push({
          condition: currentCondition,
          bodyStart: currentBodyStart,
          bodyEnd: nearest.idx,
        });
        currentCondition = null;
        currentBodyStart = nearest.idx + nearest.len;
        scan = nearest.idx + nearest.len;
      } else if (nearest.type === 'endif') {
        depth--;
        if (depth === 0) {
          branches.push({
            condition: currentCondition,
            bodyStart: currentBodyStart,
            bodyEnd: nearest.idx,
          });
          scan = nearest.idx + nearest.len;
        } else {
          scan = nearest.idx + nearest.len;
        }
      }
    }

    if (depth !== 0) {
      // Unclosed tag fallback
      output += input.slice(startIdx);
      break;
    }

    // Pick first matching branch
    let chosenBody = '';
    for (const branch of branches) {
      if (
        branch.condition === null ||
        evaluateConditionString(branch.condition, variables, visits, rng)
      ) {
        chosenBody = input.slice(branch.bodyStart, branch.bodyEnd);
        break;
      }
    }

    output += resolveConditionalBlocks(chosenBody, variables, visits, rng);
    cursor = scan;
  }

  return output;
}
