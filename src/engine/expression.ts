import type { VariableStore, VariableValue } from './types';

function stripDollar(name: string): string {
  return name.startsWith('$') ? name.slice(1) : name;
}

function deepCloneValue(val: VariableValue): VariableValue {
  if (Array.isArray(val)) return [...val];
  if (typeof val === 'object' && val !== null) {
    const copy: Record<string, VariableValue> = {};
    for (const [k, v] of Object.entries(val)) {
      copy[k] = deepCloneValue(v);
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

/**
 * Safely evaluates a single or compound condition string without eval().
 * Supports: &&, ||, ! / not, ==, !=, >=, <=, >, <, includes, excludes, visits('id'), parentheses.
 */
export function evaluateConditionString(
  expr: string,
  variables: VariableStore,
  visits: Record<string, number>
): boolean {
  const trimmed = expr.trim();
  if (!trimmed) return true;

  // Split by top-level ||
  const orParts = splitTopLevel(trimmed, '||');
  if (orParts.length > 1) {
    return orParts.some((part) => evaluateConditionString(part, variables, visits));
  }

  // Split by top-level &&
  const andParts = splitTopLevel(trimmed, '&&');
  if (andParts.length > 1) {
    return andParts.every((part) => evaluateConditionString(part, variables, visits));
  }

  // Strip outer parentheses if balanced
  if (trimmed.startsWith('(') && trimmed.endsWith(')') && isBalancedWrap(trimmed)) {
    return evaluateConditionString(trimmed.slice(1, -1), variables, visits);
  }

  // Unary negation
  if (trimmed.startsWith('!')) {
    return !evaluateConditionString(trimmed.slice(1), variables, visits);
  }
  if (/^not\s+/i.test(trimmed)) {
    return !evaluateConditionString(trimmed.replace(/^not\s+/i, ''), variables, visits);
  }

  // includes / excludes
  const incMatch = trimmed.match(/^(.+?)\s+(includes|contains|excludes)\s+(.+)$/i);
  if (incMatch) {
    const [, leftRaw, opRaw, rightRaw] = incMatch;
    const left = resolveValueOrIdentifier(leftRaw, variables, visits);
    const right = resolveValueOrIdentifier(rightRaw, variables, visits);
    const needle = String(right ?? '');
    const has = Array.isArray(left)
      ? left.includes(needle)
      : typeof left === 'string'
        ? left.includes(needle)
        : false;
    return opRaw.toLowerCase() === 'excludes' ? !has : has;
  }

  // Binary comparison operators
  const compMatch = trimmed.match(/^(.+?)\s*(===|!==|==|!=|>=|<=|>|<)\s*(.+)$/);
  if (compMatch) {
    const [, leftRaw, op, rightRaw] = compMatch;
    const left = resolveOperand(leftRaw, variables, visits);
    const right = resolveOperand(rightRaw, variables, visits);

    switch (op) {
      case '==':
      case '===':
        return left === right;
      case '!=':
      case '!==':
        return left !== right;
      case '>':
        return Number(left ?? 0) > Number(right ?? 0);
      case '>=':
        return Number(left ?? 0) >= Number(right ?? 0);
      case '<':
        return Number(left ?? 0) < Number(right ?? 0);
      case '<=':
        return Number(left ?? 0) <= Number(right ?? 0);
    }
  }

  // Single operand truthy check
  return isTruthy(resolveOperand(trimmed, variables, visits));
}

function resolveOperand(
  raw: string,
  variables: VariableStore,
  visits: Record<string, number>
): VariableValue | undefined {
  const trimmed = raw.trim();
  const visitFn = trimmed.match(/^visits\((['"])(.+?)\1\)$/);
  if (visitFn) {
    return visits[visitFn[2]] ?? 0;
  }
  return resolveValueOrIdentifier(trimmed, variables, visits);
}

function splitTopLevel(input: string, delimiter: string): string[] {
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
    else if (depth === 0 && input.slice(i, i + delimiter.length) === delimiter) {
      parts.push(input.slice(lastIndex, i));
      lastIndex = i + delimiter.length;
      i += delimiter.length - 1;
    }
  }
  parts.push(input.slice(lastIndex));
  return parts;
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
 * - $var = value / $var = $other + 5
 * - $var += n, $var -= n, $var *= n
 * - $var = !$var (toggle)
 * - $list.push("item"), $list.remove("item")
 * - unset $var
 */
export function applyStatementString(
  statement: string,
  variables: VariableStore,
  visits: Record<string, number>
): VariableStore {
  const next = cloneVariables(variables);
  const trimmed = statement.trim();
  if (!trimmed) return next;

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
    const argVal = resolveValueOrIdentifier(arrMethod[3], next, visits);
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

  // Compound numeric assignment: +=, -=, *=
  const compoundMatch = trimmed.match(/^(\$?[a-zA-Z_][a-zA-Z0-9_.]*)\s*(\+=|-=|\*=)\s*(.+)$/);
  if (compoundMatch) {
    const varName = stripDollar(compoundMatch[1]);
    const op = compoundMatch[2];
    const rhsVal = Number(resolveValueOrIdentifier(compoundMatch[3], next, visits) ?? 0);
    const curVal = Number(getByPath(next, varName) ?? 0);
    if (!Number.isNaN(rhsVal)) {
      if (op === '+=') setByPath(next, varName, curVal + rhsVal);
      else if (op === '-=') setByPath(next, varName, curVal - rhsVal);
      else if (op === '*=') setByPath(next, varName, curVal * rhsVal);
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
      setByPath(next, varName, !isTruthy(resolveValueOrIdentifier(target, next, visits)));
      return next;
    }

    // Simple binary arithmetic on RHS: $a + 5, $a - 2
    const arithMatch = rhsRaw.match(/^(.+?)\s*(\+|-|\*)\s*(.+)$/);
    if (arithMatch && !rhsRaw.startsWith('"') && !rhsRaw.startsWith("'")) {
      const left = resolveValueOrIdentifier(arithMatch[1], next, visits);
      const right = resolveValueOrIdentifier(arithMatch[3], next, visits);
      if (typeof left === 'number' || typeof right === 'number') {
        const lNum = Number(left ?? 0);
        const rNum = Number(right ?? 0);
        if (arithMatch[2] === '+') setByPath(next, varName, lNum + rNum);
        else if (arithMatch[2] === '-') setByPath(next, varName, lNum - rNum);
        else if (arithMatch[2] === '*') setByPath(next, varName, lNum * rNum);
        return next;
      }
    }

    const val = resolveValueOrIdentifier(rhsRaw, next, visits);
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
  visits: Record<string, number>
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

    const resolved = resolveOperand(trimmed, variables, visits);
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
  visits: Record<string, number>
): { text: string; variables: VariableStore } {
  let vars = cloneVariables(initialVariables);

  // First, recursively resolve conditional <<if ...>> blocks
  const resolvedConditionals = resolveConditionalBlocks(rawText, vars, visits);

  // Next, execute any remaining <<set ...>> statements in order
  const cleaned = resolvedConditionals.replace(/<<set\s+([^>]+)>>/gi, (_m, stmt: string) => {
    vars = applyStatementString(stmt, vars, visits);
    return '';
  });

  // Finally, interpolate {{var}} placeholders
  const interpolated = interpolateText(cleaned, vars, visits);
  return { text: interpolated.trim(), variables: vars };
}

function resolveConditionalBlocks(
  input: string,
  variables: VariableStore,
  visits: Record<string, number>
): string {
  let output = '';
  let cursor = 0;

  while (cursor < input.length) {
    const startIdx = input.indexOf('<<if ', cursor);
    if (startIdx === -1) {
      output += input.slice(cursor);
      break;
    }

    output += input.slice(cursor, startIdx);
    const openEnd = input.indexOf('>>', startIdx);
    if (openEnd === -1) {
      output += input.slice(startIdx);
      break;
    }

    const firstCondition = input.slice(startIdx + 5, openEnd).trim();

    // Find matching <</if>> while tracking nested <<if
    let depth = 1;
    let scan = openEnd + 2;
    const branches: Array<{ condition: string | null; bodyStart: number; bodyEnd: number }> = [];
    let currentCondition: string | null = firstCondition;
    let currentBodyStart = openEnd + 2;

    while (scan < input.length && depth > 0) {
      const nextIf = input.indexOf('<<if ', scan);
      const nextElseIf = input.indexOf('<<elseif ', scan);
      const nextElse = input.indexOf('<<else>>', scan);
      const nextEndIf = input.indexOf('<</if>>', scan);

      const candidates = [
        nextIf !== -1 ? { type: 'if', idx: nextIf } : null,
        nextElseIf !== -1 && depth === 1 ? { type: 'elseif', idx: nextElseIf } : null,
        nextElse !== -1 && depth === 1 ? { type: 'else', idx: nextElse } : null,
        nextEndIf !== -1 ? { type: 'endif', idx: nextEndIf } : null,
      ].filter((c): c is { type: string; idx: number } => c !== null);

      if (candidates.length === 0) break;
      candidates.sort((a, b) => a.idx - b.idx);
      const nearest = candidates[0];

      if (nearest.type === 'if') {
        depth++;
        scan = nearest.idx + 5;
      } else if (nearest.type === 'elseif') {
        const tagClose = input.indexOf('>>', nearest.idx);
        if (tagClose === -1) break;
        branches.push({
          condition: currentCondition,
          bodyStart: currentBodyStart,
          bodyEnd: nearest.idx,
        });
        currentCondition = input.slice(nearest.idx + 9, tagClose).trim();
        currentBodyStart = tagClose + 2;
        scan = tagClose + 2;
      } else if (nearest.type === 'else') {
        branches.push({
          condition: currentCondition,
          bodyStart: currentBodyStart,
          bodyEnd: nearest.idx,
        });
        currentCondition = null;
        currentBodyStart = nearest.idx + 8;
        scan = nearest.idx + 8;
      } else if (nearest.type === 'endif') {
        depth--;
        if (depth === 0) {
          branches.push({
            condition: currentCondition,
            bodyStart: currentBodyStart,
            bodyEnd: nearest.idx,
          });
          scan = nearest.idx + 7;
        } else {
          scan = nearest.idx + 7;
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
      if (branch.condition === null || evaluateConditionString(branch.condition, variables, visits)) {
        chosenBody = input.slice(branch.bodyStart, branch.bodyEnd);
        break;
      }
    }

    output += resolveConditionalBlocks(chosenBody, variables, visits);
    cursor = scan;
  }

  return output;
}
