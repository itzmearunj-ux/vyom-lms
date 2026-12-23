'use strict';

const vm = require('node:vm');
const { DatabaseSync } = require('node:sqlite');

function deepEqual(a, b) {
  if (Object.is(a, b)) return true;
  if (typeof a !== typeof b || a === null || b === null) return false;
  if (Array.isArray(a) !== Array.isArray(b)) return false;
  if (Array.isArray(a)) {
    return a.length === b.length && a.every((v, i) => deepEqual(v, b[i]));
  }
  if (typeof a === 'object') {
    const ka = Object.keys(a).sort();
    const kb = Object.keys(b).sort();
    return deepEqual(ka, kb) && ka.every((k) => deepEqual(a[k], b[k]));
  }
  return false;
}

function formatVal(v) {
  if (v === undefined) return 'undefined';
  try {
    return typeof v === 'string' ? v : JSON.stringify(v);
  } catch {
    return String(v);
  }
}

/**
 * Execute user JavaScript code inside an isolated node:vm context with a strict 400ms timeout.
 */
function runJavaScriptChallenge(userCode, tests = [], fnName = 'solve') {
  const logs = [];
  const sandbox = {
    console: {
      log: (...args) => logs.push(args.map((x) => formatVal(x)).join(' ')),
      error: (...args) => logs.push(args.map((x) => formatVal(x)).join(' '))
    },
    Math,
    Number,
    String,
    Boolean,
    Array,
    Object,
    JSON,
    Set,
    Map,
    parseInt,
    parseFloat
  };

  try {
    const ctx = vm.createContext(sandbox);
    vm.runInContext(String(userCode || ''), ctx, { timeout: 400 });

    const results = [];
    for (let i = 0; i < tests.length; i++) {
      const tc = tests[i];
      if (tc.mode === 'stdout') {
        const expectedOut = String(tc.expected || '').trim();
        const actualOut = logs.join('\n').trim();
        const passed = actualOut === expectedOut;
        results.push({
          label: tc.label || `Test ${i + 1}`,
          passed,
          expected: expectedOut,
          actual: actualOut || '(no output)'
        });
      } else {
        const targetFn = ctx[fnName];
        if (typeof targetFn !== 'function') {
          return {
            ok: false,
            allPassed: false,
            output: logs.join('\n'),
            error: `Function \`${fnName}\` is not defined.`,
            results: [{
              label: tc.label || `Test ${i + 1}`,
              passed: false,
              expected: formatVal(tc.expected),
              actual: `Missing function ${fnName}`
            }]
          };
        }
        const argsJson = JSON.stringify(tc.args || []);
        const actual = vm.runInContext(`${fnName}(...${argsJson})`, ctx, { timeout: 300 });
        const passed = deepEqual(actual, tc.expected);
        results.push({
          label: tc.label || `Test ${i + 1}`,
          passed,
          expected: formatVal(tc.expected),
          actual: formatVal(actual)
        });
      }
    }

    const allPassed = results.length > 0 && results.every((r) => r.passed);
    return {
      ok: true,
      allPassed,
      output: logs.join('\n'),
      results
    };
  } catch (err) {
    return {
      ok: false,
      allPassed: false,
      output: logs.join('\n'),
      error: err.message,
      results: []
    };
  }
}

/**
 * Lightweight, safe Python-to-JavaScript transpiler for Coddy-style beginner/intermediate exercises.
 * Supports def, return, if/elif/else, for-in / range(), while, list/dict/set helpers, print, True/False/None.
 */
function transpileSimplePythonToJs(pySource) {
  const rawLines = String(pySource || '').replace(/\r\n/g, '\n').split('\n');
  const out = [];
  const indentStack = [0];

  const convertExpr = (expr) => {
    let s = expr.trim();
    // Protect strings cleanly during keyword/operator rewrites
    const strings = [];
    s = s.replace(/(["'])(?:\\.|(?!\1).)*\1/g, (m) => {
      const idx = strings.length;
      strings.push(m);
      return `@@STR_${idx}@@`;
    });

    s = s.replace(/\bTrue\b/g, 'true')
      .replace(/\bFalse\b/g, 'false')
      .replace(/\bNone\b/g, 'null')
      .replace(/\band\b/g, '&&')
      .replace(/\bor\b/g, '||')
      .replace(/\bnot\s+/g, '!')
      .replace(/==/g, '===')
      .replace(/!=/g, '!==')
      .replace(/\.append\(/g, '.push(')
      .replace(/\.upper\(\)/g, '.toUpperCase()')
      .replace(/\.lower\(\)/g, '.toLowerCase()')
      .replace(/\.strip\(\)/g, '.trim()');

    // Support Python membership (`ch in "aeiou"` or `x in items`)
    s = s.replace(/\b([a-zA-Z_]\w*|@@STR_\d+@@)\s+in\s+([a-zA-Z_]\w*(?:\([^)]*\))?|@@STR_\d+@@|\[[^\]]*\])/g, '__pyIn($1, $2)');

    // Integer floor division a // b
    s = s.replace(/([a-zA-Z0-9_)\]]+)\s*\/\/\s*([a-zA-Z0-9_(\]]+)/g, 'Math.floor(($1)/($2))');

    // Restore strings
    s = s.replace(/@@STR_(\d+)@@/g, (_, idx) => strings[Number(idx)]);
    return s;
  };

  for (const rawLine of rawLines) {
    if (!rawLine.trim() || rawLine.trim().startsWith('#')) continue;
    const stripped = rawLine.replace(/#.*$/, '');
    if (!stripped.trim()) continue;

    const indent = rawLine.match(/^(\s*)/)[1].length;
    while (indent < indentStack[indentStack.length - 1]) {
      indentStack.pop();
      out.push(' '.repeat(indentStack[indentStack.length - 1]) + '}');
    }

    const line = stripped.trim();
    const pad = ' '.repeat(indent);

    let m;
    if ((m = line.match(/^def\s+([a-zA-Z_]\w*)\s*\(([^)]*)\)\s*:$/))) {
      indentStack.push(indent + 1);
      out.push(`${pad}function ${m[1]}(${m[2]}) {`);
    } else if ((m = line.match(/^if\s+(.+):$/))) {
      indentStack.push(indent + 1);
      out.push(`${pad}if (${convertExpr(m[1])}) {`);
    } else if ((m = line.match(/^elif\s+(.+):$/))) {
      indentStack.push(indent + 1);
      out.push(`${pad}else if (${convertExpr(m[1])}) {`);
    } else if (/^else\s*:$/.test(line)) {
      indentStack.push(indent + 1);
      out.push(`${pad}else {`);
    } else if ((m = line.match(/^for\s+([a-zA-Z_]\w*)\s+in\s+(.+):$/))) {
      indentStack.push(indent + 1);
      out.push(`${pad}for (let ${m[1]} of ${convertExpr(m[2])}) {`);
    } else if ((m = line.match(/^while\s+(.+):$/))) {
      indentStack.push(indent + 1);
      out.push(`${pad}while (${convertExpr(m[1])}) {`);
    } else if ((m = line.match(/^return\s*(.*)$/))) {
      out.push(`${pad}return ${m[1] ? convertExpr(m[1]) : ''};`);
    } else if ((m = line.match(/^([a-zA-Z_]\w*)\s*([+\-*\/]?=)\s*(.+)$/))) {
      const varName = m[1];
      const op = m[2];
      const rhs = convertExpr(m[3]);
      if (op === '=') {
        out.push(`${pad}var ${varName} = ${rhs};`);
      } else {
        out.push(`${pad}${varName} ${op} ${rhs};`);
      }
    } else {
      out.push(`${pad}${convertExpr(line)};`);
    }
  }

  while (indentStack.length > 1) {
    indentStack.pop();
    out.push('}');
  }

  return out.join('\n');
}

function runPythonChallenge(userCode, tests = [], fnName = 'solve') {
  const logs = [];
  const pyHelpers = {
    print: (...args) => logs.push(args.map((x) => {
      if (x === true) return 'True';
      if (x === false) return 'False';
      if (x === null) return 'None';
      return typeof x === 'string' ? x : JSON.stringify(x);
    }).join(' ')),
    len: (x) => (x && typeof x.length === 'number' ? x.length : (x instanceof Set || x instanceof Map ? x.size : Object.keys(x || {}).length)),
    range: (a, b, step = 1) => {
      const start = b === undefined ? 0 : Number(a);
      const stop = b === undefined ? Number(a) : Number(b);
      const st = Number(step) || 1;
      const arr = [];
      for (let i = start; st > 0 ? i < stop : i > stop; i += st) arr.push(i);
      return arr;
    },
    sum: (arr) => (arr || []).reduce((acc, v) => acc + Number(v), 0),
    min: (...args) => Math.min(...(Array.isArray(args[0]) ? args[0] : args)),
    max: (...args) => Math.max(...(Array.isArray(args[0]) ? args[0] : args)),
    abs: (n) => Math.abs(n),
    sorted: (arr) => [...(arr || [])].sort((a, b) => (a < b ? -1 : a > b ? 1 : 0)),
    int: (v) => parseInt(v, 10),
    float: (v) => parseFloat(v),
    str: (v) => String(v),
    set: (arr) => new Set(arr || []),
    list: (iter) => Array.from(iter || []),
    __pyIn: (item, container) => {
      if (typeof container === 'string' || Array.isArray(container)) return container.includes(item);
      if (container instanceof Set || container instanceof Map) return container.has(item);
      if (container && typeof container === 'object') return Object.prototype.hasOwnProperty.call(container, item);
      return false;
    },
    Math
  };

  try {
    const jsCode = transpileSimplePythonToJs(userCode);
    const ctx = vm.createContext(pyHelpers);
    vm.runInContext(jsCode, ctx, { timeout: 400 });

    const results = [];
    for (let i = 0; i < tests.length; i++) {
      const tc = tests[i];
      if (tc.mode === 'stdout') {
        const expectedOut = String(tc.expected || '').trim();
        const actualOut = logs.join('\n').trim();
        results.push({
          label: tc.label || `Test ${i + 1}`,
          passed: actualOut === expectedOut,
          expected: expectedOut,
          actual: actualOut || '(no output)'
        });
      } else {
        const targetFn = ctx[fnName];
        if (typeof targetFn !== 'function') {
          return {
            ok: false,
            allPassed: false,
            output: logs.join('\n'),
            error: `Python function \`${fnName}\` is not defined.`,
            results: [{
              label: tc.label || `Test ${i + 1}`,
              passed: false,
              expected: formatVal(tc.expected),
              actual: `Missing def ${fnName}`
            }]
          };
        }
        const argsJson = JSON.stringify(tc.args || []);
        const actual = vm.runInContext(`${fnName}(...${argsJson})`, ctx, { timeout: 300 });
        results.push({
          label: tc.label || `Test ${i + 1}`,
          passed: deepEqual(actual, tc.expected),
          expected: formatVal(tc.expected),
          actual: formatVal(actual)
        });
      }
    }

    const allPassed = results.length > 0 && results.every((r) => r.passed);
    return { ok: true, allPassed, output: logs.join('\n'), results };
  } catch (err) {
    return {
      ok: false,
      allPassed: false,
      output: logs.join('\n'),
      error: err.message,
      results: []
    };
  }
}

/**
 * Execute user SQL inside an ephemeral in-memory node:sqlite database seeded with challenge tables.
 */
function runSqlChallenge(userSql, setupSql, expectedRows = []) {
  const mem = new DatabaseSync(':memory:');
  try {
    if (setupSql) mem.exec(setupSql);
    const cleaned = String(userSql || '').trim();
    if (!cleaned) {
      return { ok: false, allPassed: false, error: 'SQL query cannot be empty.', columns: [], rows: [], results: [] };
    }
    if (!/^(select|with)\b/i.test(cleaned)) {
      return { ok: false, allPassed: false, error: 'Only SELECT / WITH read queries are allowed in this SQL lab.', columns: [], rows: [], results: [] };
    }

    const rows = mem.prepare(cleaned).all().map((r) => ({ ...r }));
    const columns = rows.length > 0 ? Object.keys(rows[0]) : [];
    const passed = deepEqual(rows, expectedRows);

    return {
      ok: true,
      allPassed: passed,
      columns,
      rows,
      results: [{
        label: 'Query Result Match',
        passed,
        expected: `${expectedRows.length} row(s): ${formatVal(expectedRows.slice(0, 3))}`,
        actual: `${rows.length} row(s): ${formatVal(rows.slice(0, 3))}`
      }]
    };
  } catch (err) {
    return {
      ok: false,
      allPassed: false,
      error: err.message,
      columns: [],
      rows: [],
      results: [{ label: 'SQL Syntax Check', passed: false, expected: 'Valid query', actual: err.message }]
    };
  } finally {
    mem.close();
  }
}

function executeCodeChallenge(step, userCode) {
  const lang = String(step.language || 'javascript').toLowerCase();
  if (lang === 'sql') {
    return runSqlChallenge(userCode, step.setup_sql || '', step.expected_rows || []);
  }
  if (lang === 'python') {
    return runPythonChallenge(userCode, step.tests || [], step.fn_name || 'solve');
  }
  return runJavaScriptChallenge(userCode, step.tests || [], step.fn_name || 'solve');
}

module.exports = {
  executeCodeChallenge,
  runJavaScriptChallenge,
  runPythonChallenge,
  runSqlChallenge
};
