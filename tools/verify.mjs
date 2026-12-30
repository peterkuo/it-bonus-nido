import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, readdirSync } from 'node:fs';
import { createRequire } from 'node:module';
import { runInNewContext } from 'node:vm';
import { fixedHTML } from './history.mjs';
import { offlineHTML } from './offline.mjs';
import { isAllowedPreviewFile } from './preview.mjs';
import { validateDirectoryNames } from './directory-names.mjs';
import { loadProfile } from './test-profile.mjs';

const require = createRequire(import.meta.url);
const { messages, matchLanguage, detectLanguage } = require('../locales.js');
const CK = require('../calc-kit.js');
const calcMod = require('../calc.js');
const read = file => readFileSync(file, 'utf8').replaceAll('\r\n', '\n');

test('R219 test scope is versioned, linked and distinguishes draft from verified coverage', t => {
  const plan = loadProfile(process.cwd());
  assert.ok(!plan.reasons.includes('missing'), 'Restore tools/test-profile.json');
  assert.match(read('docs/HANDOFF.md'), /\]\(\.\.\/tools\/test-profile\.json\)/);
  if (plan.status !== 'confirmed') t.diagnostic('R219 scope pending. Run test-profile.mjs --require-confirmed before delivery.');
});

test('manual update instructions require a visible update control', () => {
  const page = read('index.html');
  assert.match(page, /id="update"[^>]*hidden[^>]*>[^<]*<\/button>\s*<p data-text="browserUpdates"/);
  assert.match(read('style.css'), /#update\[hidden\]\s*\{\s*display:\s*none/);
  assert.match(page, /id="offline"[\s\S]*?<\/a>\s*<p data-text="downloadHelp"/);
  assert.doesNotMatch(read('offline.html'), /data-text="(?:updates|browserUpdates|downloadHelp)"/);
});

test('bilingual it + en locales are complete and default to Italian', () => {
  assert.deepEqual(Object.keys(messages).sort(), ['en', 'it']);
  for (const [lang, t] of Object.entries(messages)) {
    assert.equal(detectLanguage([lang]), lang);
    for (const field of Object.keys(messages.it)) assert.ok(t[field]?.trim(), `${lang} missing ${field}`);
    for (const [, field] of read('index.html').matchAll(/data-text="([^"]+)"/g)) assert.ok(t[field], `missing data-text=${field}`);
  }
  assert.equal(detectLanguage(['it-IT']), 'it');
  assert.equal(detectLanguage(['en-GB']), 'en');
  assert.equal(detectLanguage(['de-DE']), 'it');
});

test('one portable file with same version and full license', () => {
  const html = read('offline.html');
  assert.equal(html, offlineHTML(), 'Rebuild with node tools/offline.mjs');
  assert.ok(html.includes(read('LICENSE').trimEnd()));
  const release = read('version.js').trim().match(/^const RELEASE = '(v(?:\d{3}|[1-9]\d{3,}))';$/)?.[1];
  assert.ok(release, 'Unrecognized version.js');
  assert.ok(html.includes(read('version.js').trim()));
  const homeUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/?$/;
  const feedbackUrlRe = /^https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?/;
  const staticHtml = html
    .replace(/<!--[\s\S]*?-->/g, '')
    .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, m => m.slice(0, m.indexOf('>') + 1))
    .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, '');
  const badRefs = [];
  for (const m of staticHtml.matchAll(/<([a-zA-Z][\w:-]*)\b([^>]*)>/g)) {
    const tag = m[1].toLowerCase();
    for (const am of m[2].matchAll(/\b(href|src)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+))/gi)) {
      const val = (am[2] ?? am[3] ?? am[4] ?? '').trim();
      if (!val || val.startsWith('#') || val.startsWith('data:') || val.startsWith('blob:')) continue;
      if (tag === 'a' && am[1].toLowerCase() === 'href' && (homeUrlRe.test(val) || feedbackUrlRe.test(val))) continue;
      badRefs.push(`${tag}[${am[1]}=${val}]`);
    }
  }
  assert.deepEqual(badRefs, [], 'Unexpected external/local href or src in offline.html');
  assert.doesNotMatch(staticHtml, /google-site-verification/i);
  assert.doesNotMatch(html, /goatcounter/i);
  assert.match(html, /id="moreApps" href="https:\/\/peterkuo\.github\.io\/webApps\/" target="_blank" rel="noopener noreferrer"/);
  assert.match(html, /id="feedback" href="https:\/\/peterkuo\.github\.io\/webApps\/feedback\/\?app=it-bonus-nido&amp;v=v001&amp;lang=it"/);
  const indexHtml = read('index.html');
  assert.match(indexHtml, /<code id="traceRuleVal"[^>]*>—<\/code>/, 'Static #traceRuleVal must start as — and hydrate from snapshot');
  assert.match(indexHtml, /<dialog\b[^>]*aria-labelledby="guide"[\s\S]*?id="moreApps"[\s\S]*?<\/dialog>/);
  assert.doesNotMatch(read('style.css'), /@import\b|url\(/i);
  assert.match(indexHtml, /href="\.\/offline.html" download=/);
});

test('keyboard shortcuts trigger the download link', () => {
  let keydown;
  let calls = 0;
  runInNewContext(read('download.js'), {
    document: {
      addEventListener(type, fn) { if (type === 'keydown') keydown = fn; },
      getElementById(id) { assert.equal(id, 'offline'); return { click() { calls++; } }; }
    }
  });
  for (const [ctrlKey, metaKey] of [[false, true], [true, false], [false, false]]) {
    keydown({ ctrlKey, metaKey, key: 's', cancelable: true, preventDefault() {} });
  }
  assert.equal(calls, 2);
});

test('cache and home screen assets are local', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const f of files) assert.ok(f.startsWith('./') && existsSync(f), f);
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) assert.ok(files.has(url), url);
  const manifest = JSON.parse(read('manifest.webmanifest'));
  assert.equal(manifest.scope, './');
  assert.equal(manifest.start_url, './');
  for (const icon of manifest.icons) assert.ok(files.has(icon.src), icon.src);
});

test('Help distinguishes browser and installed updates from fixed offline files', () => {
  const page = read('index.html');
  const file = read('offline.html');
  assert.match(page, /id="update".*data-text="checkUpdate"/);
  assert.match(page, /id="update"[\s\S]*?data-text="browserUpdates"[\s\S]*?id="offline"[\s\S]*?data-text="downloadHelp"/);
  assert.match(file, /data-text="fixedVersion"/);
  assert.doesNotMatch(file, /data-text="updates"|serviceWorker|location\.reload|id="offline"|id="update"|\bfetch\(/);
  for (const t of Object.values(messages)) {
    for (const key of ['checking', 'latest', 'updated', 'updateFailed', 'checkUpdate']) assert.ok(t[key]?.trim());
    assert.ok(t.updates.includes(t.checkUpdate) && t.downloadHelp.includes('HTML'));
    assert.ok(t.updates && t.browserUpdates && t.updates !== t.browserUpdates && t.fixedVersion.includes('HTML'));
  }
  assert.match(page, /<dialog\b(?:(?!<\/dialog>)[\s\S])*id="update"/);
});

test('localized public directory names (all 18 languages)', () => {
  const names = JSON.parse(read('tools/directory-names.json'));
  assert.equal(Object.keys(names).length, 18);
  validateDirectoryNames(names);
});

test('preview server allows every local asset referenced by index.html and sw.js', () => {
  const files = new Set();
  const self = { registration: { scope: 'https://example.org/project/' }, addEventListener() {} };
  runInNewContext(read('sw.js') + '\nfor (const f of files) seen.add(f);',
    { self, seen: files, importScripts() {}, RELEASE: 'test' });
  for (const [, url] of read('index.html').matchAll(/(?:href|src)="(\.\/[^"]+)"/g)) files.add(url);
  for (const f of files) {
    if (f === './') continue;
    const rel = f.split(/[?#]/)[0].replace(/^\.\//, '');
    assert.ok(isAllowedPreviewFile(rel), 'preview.mjs must allow ' + rel);
  }
});

test('archive builder refuses networked, unlicensed or unsupported storage copies', () => {
  const html = read('offline.html');
  const license = read('LICENSE');
  const version = html.match(/const RELEASE = '(v\d+)';/)[1];
  assert.match(fixedHTML(html, version, license), /Content-Security-Policy/);
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>fetch(url)</script></body>'), version, license));
  assert.throws(() => fixedHTML(html, version, ''));
  assert.throws(() => fixedHTML(html.replace('</body>', '<script>localStorage.clear()</script></body>'), version, license));
});

test('interactive controls with ids in index.html are wired in scripts', () => {
  const html = read('index.html');
  const scripts = readdirSync('.').filter(f => f.endsWith('.js') && f !== 'sw.js').map(read).join('\n');
  const dialogFormCloseIds = new Set(
    [...html.matchAll(/<form[^>]*method="dialog"[^>]*>[\s\S]*?<\/form>/gi)]
      .flatMap(m => [...m[0].matchAll(/<button\b[^>]*\bid="([^"]+)"/gi)].map(b => b[1]))
  );
  for (const [, tag, id] of html.matchAll(/<(button|select|input)\b[^>]*\bid="([^"]+)"/gi)) {
    if (dialogFormCloseIds.has(id)) continue;
    const escaped = id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const wired = new RegExp(`(['"\`#])${escaped}\\b`).test(scripts);
    assert.ok(wired, `Orphan <${tag} id="${id}"> in index.html is never referenced by any script`);
  }
});

test('all 5 CalculatorKit v1.1.0 guardrails & 2026 INPS statutory rules', () => {
  // 1. assertPlainObjectKeys rejects unknown keys & explicit undefined
  assert.throws(() => calcMod.computeBonusNido({ extraKey: 1 }), TypeError);
  assert.throws(() => calcMod.computeBonusNido({ iseeMinorenniEur: undefined }), TypeError);

  // 2. parseStrictScenarioHash rejects malformed/duplicate/leading-? hashes
  assert.equal(calcMod.parseScenarioHashStatus('').status, 'empty');
  assert.equal(calcMod.parseScenarioHashStatus('#?bm=asilo_nido').status, 'invalid');
  assert.equal(calcMod.parseScenarioHashStatus('#bm=asilo_nido&&m=5').status, 'invalid');
  assert.equal(calcMod.parseScenarioHashStatus('#bm=asilo_nido&bm=asilo_nido').status, 'invalid');
  assert.equal(calcMod.parseScenarioHashStatus('#bc=born_before_2024&m=9').status, 'invalid');
  assert.equal(calcMod.parseScenarioHashStatus('#bc=born_before_2024&m=8').status, 'valid');

  // 3. resolveEvaluationDateStrict rejects conflicting dates & out-of-window years
  const conflict = calcMod.computeBonusNido(
    { evaluationDate: '2026-04-01' },
    { evaluationDate: '2026-05-01' }
  );
  assert.equal(conflict.ok, false);
  assert.equal(conflict.reason, 'conflicting-evaluation-dates');
  const outYear = calcMod.computeBonusNido({}, { evaluationDate: '2027-01-15' });
  assert.equal(outYear.ok, false);

  // 4 & 5. BigInt formatters
  assert.equal(calcMod.fmtEur(3600, 'it'), '€ 3.600,00');
  assert.equal(calcMod.fmtEurCents(32727n, 'en'), '€327.27');

  // Statutory 2026 checks: born >= 2024 (10*327.27 + 327.30 = 3600.00), born 2023 max 8m, 9m rejected
  const r1 = calcMod.computeBonusNido({ birthCohort: 'born_2024_or_later', iseeMinorenniEur: '35000.00', monthlyFeeEur: '450.00', monthsAttended: 11 });
  assert.equal(r1.ok, true);
  assert.equal(r1.annualReimbursementCents, 360000);
  assert.equal(r1.netAnnualCostCents, 135000);

  const r2023ok = calcMod.computeBonusNido({ birthCohort: 'born_before_2024', iseeMinorenniEur: '20000.00', monthlyFeeEur: '400.00', monthsAttended: 8 });
  assert.equal(r2023ok.ok, true);
  assert.equal(r2023ok.annualReimbursementCents, 218184);
  assert.equal(r2023ok.netAnnualCostCents, 101816);

  const r2023bad = calcMod.computeBonusNido({ birthCohort: 'born_before_2024', iseeMinorenniEur: '20000.00', monthlyFeeEur: '400.00', monthsAttended: 9 });
  assert.equal(r2023bad.ok, false);
  assert.equal(r2023bad.reason, 'pre2024-max-8-months');

  const rSupp = calcMod.computeBonusNido({ benefitMode: 'supporto_domiciliare', birthCohort: 'born_before_2024', iseeMinorenniEur: '20000.00', monthlyFeeEur: '0.00', monthsAttended: 8 });
  assert.equal(rSupp.ok, true);
  assert.equal(rSupp.annualReimbursementCents, 300000);
  assert.equal(rSupp.eleventhReimbCents, 0);
  assert.equal(rSupp.isReceiptCapped, false);

  // P2-03: €327.28 × 11m is receipt-capped on the 11th balancing installment (€327.28 < €327.30)
  const r32728 = calcMod.computeBonusNido({ birthCohort: 'born_2024_or_later', iseeMinorenniEur: '35000.00', monthlyFeeEur: '327.28', monthsAttended: 11 });
  assert.equal(r32728.ok, true);
  assert.equal(r32728.annualReimbursementCents, 359998);
  assert.equal(r32728.isReceiptCapped, true);
});

test('real workbench lifecycle: opt-in storage, clean share + AbortError, Copy/CSV/Print, R266 retraction & empty-# recovery', async () => {
  const html = read('index.html');
  const nodes = new Map();
  const makeNode = (id, tag = 'div') => {
    const attrs = new Map();
    const classes = new Set();
    const listeners = new Map();
    const node = {
      id, tagName: tag.toUpperCase(),
      value: '', textContent: '', hidden: false, disabled: false, open: false,
      dataset: {}, style: {}, options: [],
      add(opt) { this.options.push(opt); },
      setAttribute(k, v) { attrs.set(k, String(v)); },
      getAttribute(k) { return attrs.get(k) ?? null; },
      classList: {
        add: c => classes.add(c),
        remove: c => classes.delete(c),
        toggle: (c, force) => { if (force === undefined) { classes.has(c) ? classes.delete(c) : classes.add(c); } else if (force) classes.add(c); else classes.delete(c); },
        contains: c => classes.has(c)
      },
      addEventListener(type, fn) { if (!listeners.has(type)) listeners.set(type, []); listeners.get(type).push(fn); },
      dispatch(type, evt = {}) {
        const e = { target: node, ...evt };
        for (const fn of (listeners.get(type) || [])) fn(e);
        if (type === 'click' && typeof node.onclick === 'function') node.onclick(e);
        if (type === 'change' && typeof node.onchange === 'function') node.onchange(e);
      },
      click() { this.dispatch('click'); },
      focus() {}, select() {}, remove() {}, showModal() { this.open = true; }, close() { this.open = false; }
    };
    return node;
  };

  for (const [, tag, id] of html.matchAll(/<([a-z0-9-]+)\b[^>]*\bid="([^"]+)"/gi)) {
    nodes.set(id, makeNode(id, tag));
  }
  const dialogNode = makeNode('__dialog', 'dialog');
  const gridNode = makeNode('__grid', 'div');

  const storageMap = new Map();
  let setItemCalls = 0;
  const localStorageMock = {
    getItem: k => storageMap.has(k) ? storageMap.get(k) : null,
    setItem: (k, v) => { setItemCalls += 1; storageMap.set(k, String(v)); },
    removeItem: k => storageMap.delete(k)
  };

  const clipboardWrites = [];
  const shareCalls = [];
  let shareThrowAbort = false;
  const csvDownloads = [];
  let printCount = 0;
  const winListeners = new Map();

  const ctx = {
    console, setTimeout, clearTimeout, URL, URLSearchParams, Blob, Option: class { constructor(text, value) { this.textContent = text; this.value = value; } },
    RELEASE: 'v001',
    messages, matchLanguage, detectLanguage,
    localStorage: localStorageMock,
    location: { protocol: 'https:', origin: 'https://peterkuo.github.io', pathname: '/it-bonus-nido/', search: '', hash: '', href: 'https://peterkuo.github.io/it-bonus-nido/' },
    history: { state: null, replaceState(_s, _t, url) { ctx.location.hash = String(url).includes('#') ? '#' + String(url).split('#')[1] : ''; } },
    navigator: {
      languages: ['it-IT'], language: 'it-IT',
      clipboard: { writeText: async txt => { clipboardWrites.push(txt); } },
      share: async payload => {
        if (shareThrowAbort) { const e = new Error('cancelled'); e.name = 'AbortError'; throw e; }
        shareCalls.push(payload);
      }
    },
    document: {
      title: 'Bonus Asilo Nido 2026 — INPS Italia',
      documentElement: { lang: 'it', dir: 'ltr' },
      activeElement: null,
      body: { append() {} },
      getElementById: id => nodes.get(id) || null,
      querySelector: sel => sel === 'dialog' ? dialogNode : (sel === '.workbench-grid' ? gridNode : null),
      querySelectorAll: () => [],
      createElement: tag => {
        const a = makeNode('__tmp', tag);
        a.click = () => { if (a.download) csvDownloads.push(a.download); };
        return a;
      }
    },
    window: {
      print: () => { printCount += 1; },
      addEventListener: (type, fn) => { if (!winListeners.has(type)) winListeners.set(type, []); winListeners.get(type).push(fn); }
    }
  };
  ctx.URL = class extends URL {
    static createObjectURL(blob) { csvDownloads.push(blob); return 'blob:csv'; }
    static revokeObjectURL() {}
  };
  ctx.globalThis = ctx;

  runInNewContext(
    read('calc-kit.js') + '\n' + read('calc-descriptor.js') + '\n' + read('calc.js') + '\n' + read('app.js'),
    ctx
  );

  // 1. Hydrated from snapshot + ZERO localStorage.setItem before opt-in
  assert.equal(setItemCalls, 0, 'Must NEVER write localStorage before opt-in');
  assert.match(nodes.get('traceRuleVal').textContent, /it-bonus-nido-2026/);
  assert.equal(nodes.get('heroBonusOut').textContent, '€ 3.600,00');

  // 2. Opt-in storage toggle ON writes, OFF clears
  nodes.get('saveLocalBtn').click();
  assert.ok(setItemCalls >= 2);
  assert.equal(storageMap.get('it-bonus-nido.storageOptIn'), '1');
  nodes.get('saveLocalBtn').click();
  assert.equal(storageMap.has('it-bonus-nido.storageOptIn'), false);
  assert.equal(storageMap.has('it-bonus-nido.state.v1'), false);

  // 3. Clean share (default OFF) has NO summary/hash; AbortError is silent; ON includes scenario + # hash
  await nodes.get('shareBtn').onclick();
  assert.equal(shareCalls.length, 1);
  assert.doesNotMatch(shareCalls[0].url, /#/);
  assert.doesNotMatch(shareCalls[0].text, /Rimborso Stimato|Fascia:/);

  shareThrowAbort = true;
  await nodes.get('shareBtn').onclick();
  assert.equal(clipboardWrites.length, 0, 'AbortError must NOT fall back to clipboard');
  shareThrowAbort = false;

  nodes.get('shareIncludeScenarioBtn').click();
  await nodes.get('shareBtn').onclick();
  assert.equal(shareCalls.length, 2);
  assert.match(shareCalls[1].url, /#bm=asilo_nido/);
  assert.match(shareCalls[1].text, /3\.600,00/);

  // 4. Copy / CSV / Print real onclick
  await nodes.get('copySummary').onclick();
  assert.equal(clipboardWrites.length, 1);
  assert.match(clipboardWrites[0], /3\.600,00/);

  nodes.get('exportCsvBtn').onclick();
  assert.ok(csvDownloads.includes('it-bonus-nido-it-bonus-nido-2026.csv'));
  const csvBlob = csvDownloads.find(x => x instanceof Blob);
  assert.ok(csvBlob, 'CSV Blob must be created');
  assert.match(await csvBlob.text(), /Annual INPS Reimbursement,3600\.00,EUR\/yr/);

  nodes.get('printBtn').onclick();
  assert.equal(printCount, 1);

  // 5. Invalid draft retracts ALL derived outputs (including #traceRuleVal) & persists across select change!
  nodes.get('iseeIn').value = 'bad-isee';
  nodes.get('iseeIn').dispatch('input');
  assert.equal(nodes.get('heroBonusOut').textContent, '—');
  assert.equal(nodes.get('traceRuleVal').textContent, '—');
  assert.equal(nodes.get('copySummary').disabled, true);

  nodes.get('benefitModeIn').value = 'supporto_domiciliare';
  nodes.get('benefitModeIn').dispatch('change');
  assert.equal(nodes.get('heroBonusOut').textContent, '—', 'Invalid draft must stay retracted across select changes');

  // Recover by typing valid ISEE
  nodes.get('iseeIn').value = '35000.00';
  nodes.get('iseeIn').dispatch('input');
  assert.equal(nodes.get('heroBonusOut').textContent, '€ 3.600,00');

  // 6. Invalid hash retracts & empty-# hashchange recovers cleanly
  ctx.location.hash = '#unknown=1';
  for (const fn of (winListeners.get('hashchange') || [])) fn();
  assert.equal(nodes.get('heroBonusOut').textContent, '—');
  assert.equal(nodes.get('traceRuleVal').textContent, '—');

  ctx.location.hash = '';
  for (const fn of (winListeners.get('hashchange') || [])) fn();
  assert.equal(nodes.get('heroBonusOut').textContent, '€ 3.600,00');
  assert.match(nodes.get('traceRuleVal').textContent, /it-bonus-nido-2026/);

  // 7. P0-01 2-tab cross-tab opt-out generation fence: Tab B removes OPTIN_KEY -> Tab A must NOT resurrect it!
  nodes.get('saveLocalBtn').click();
  assert.equal(storageMap.get('it-bonus-nido.storageOptIn'), '1');
  assert.ok(storageMap.get('it-bonus-nido.storageOptInGen'));
  // Simulate Tab B opting out
  storageMap.delete('it-bonus-nido.storageOptIn');
  storageMap.delete('it-bonus-nido.storageOptInGen');
  storageMap.delete('it-bonus-nido.state.v1');
  const writesBefore = setItemCalls;
  nodes.get('iseeIn').value = '30000.00';
  nodes.get('iseeIn').dispatch('input');
  assert.equal(setItemCalls, writesBefore, 'Stale Tab A must NEVER write after Tab B opted out');
  assert.equal(storageMap.has('it-bonus-nido.storageOptIn'), false);
  assert.equal(storageMap.has('it-bonus-nido.state.v1'), false);
  assert.equal(nodes.get('saveLocalBtn').getAttribute('aria-pressed'), 'false');

  // 8. P1-01 + P1-05: Switching to born_before_2024 with 11 months does NOT silently clamp & NEVER persists invalid state!
  nodes.get('saveLocalBtn').click();
  nodes.get('benefitModeIn').value = 'asilo_nido';
  nodes.get('benefitModeIn').dispatch('change');
  const savedBeforeInvalid = storageMap.get('it-bonus-nido.state.v1');
  nodes.get('birthCohortIn').value = 'born_before_2024';
  nodes.get('birthCohortIn').dispatch('change');
  assert.equal(nodes.get('heroBonusOut').textContent, '—', 'Must retract on 2023 + 11 months instead of clamping');
  assert.equal(nodes.get('monthsAttendedIn').value, '11', 'Must preserve user 11 months without silent clamping');
  assert.equal(storageMap.get('it-bonus-nido.state.v1'), savedBeforeInvalid, 'Must NOT persist invalid 2023+11m state');

  // 9. P1-04: External valid # hash load resets Undo/Redo history
  ctx.location.hash = '#bm=supporto_domiciliare&bc=born_2024_or_later&iv=1&isee=35000.00&fee=0.00&m=11';
  for (const fn of (winListeners.get('hashchange') || [])) fn();
  assert.equal(nodes.get('undoStepBtn').disabled, true, 'Undo history must reset on external hash load');
  assert.equal(nodes.get('redoStepBtn').disabled, true);
  assert.doesNotMatch(nodes.get('maxCapSub').textContent, /11\s*(mos|mensilità)/i, 'Supporto must not display 11 mos');

  // 10. P1-02: Supporto domiciliare CSV omits nursery month/11th rows and includes Single Lump Sum Grant
  const csvCountBefore = csvDownloads.length;
  nodes.get('exportCsvBtn').onclick();
  const suppBlob = csvDownloads.slice(csvCountBefore).find(x => x instanceof Blob);
  assert.ok(suppBlob);
  const suppCsv = await suppBlob.text();
  assert.match(suppCsv, /Single Lump Sum Grant,3600\.00,EUR\/yr/);
  assert.doesNotMatch(suppCsv, /Months Attended|11th Balancing Installment/);
});
