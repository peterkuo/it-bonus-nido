'use strict';

// Single-source-of-truth adapter delegating all Italy 2026 INPS Bonus Asilo Nido
// exact BigInt euro-cent calculations to calculator-kit v1.1.0 + calc-descriptor.js.
const ItBonusNidoCalc = (() => {
const isNodeCjs = typeof module !== 'undefined' && typeof require === 'function';
const CK = isNodeCjs
  ? require('./calc-kit.js')
  : (typeof CalculatorKit !== 'undefined' ? CalculatorKit : null);
const DESCRIPTOR = isNodeCjs
  ? require('./calc-descriptor.js')
  : (typeof CalculatorDescriptor !== 'undefined' ? CalculatorDescriptor : null);

if (!CK || !DESCRIPTOR) {
  throw new Error('CalculatorKit runtime and CalculatorDescriptor must be loaded before calc.js');
}

const kitEngine = CK.createCalculatorEngine(DESCRIPTOR);
const IT_2026 = DESCRIPTOR.params.it2026;

const LAW_META = Object.freeze({
  region: 'IT',
  jurisdiction: DESCRIPTOR.LAW_META.jurisdiction,
  taxYear: Number(DESCRIPTOR.LAW_META.taxYear),
  effectiveFrom: DESCRIPTOR.LAW_META.effectiveFrom,
  effectiveTo: DESCRIPTOR.LAW_META.effectiveTo,
  reviewDue: DESCRIPTOR.LAW_META.reviewDue,
  timeZone: DESCRIPTOR.LAW_META.timeZone,
  authority: DESCRIPTOR.LAW_META.authority,
  officialUrl: DESCRIPTOR.LAW_META.officialUrl
});

function isLawReviewDue(now = new Date()) {
  if (!(now instanceof Date) || Number.isNaN(now.getTime())) {
    throw new TypeError('isLawReviewDue requires a valid Date');
  }
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('it-IT', {
      timeZone: LAW_META.timeZone || 'Europe/Rome',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).formatToParts(now).map(p => [p.type, p.value])
  );
  const localDay = Number(`${parts.year}${parts.month}${parts.day}`);
  return localDay >= Number(LAW_META.reviewDue.replaceAll('-', ''));
}

const MAX_ISEE_CENTS = Number(IT_2026.maxIseeCents); // 100000000 (€1,000,000.00)
const MAX_MONTHLY_FEE_CENTS = Number(IT_2026.maxMonthlyFeeCents); // 500000 (€5,000.00)
const ISEE_LOW_THRESHOLD_CENTS = Number(IT_2026.iseeLowThresholdCents); // 2500099
const ISEE_MID_THRESHOLD_CENTS = Number(IT_2026.iseeMidThresholdCents); // 4000000
const MAX_MONTHS_POST2024 = Number(IT_2026.maxMonthsPost2024); // 11
const MAX_MONTHS_PRE2024 = Number(IT_2026.maxMonthsPre2024); // 8

const VALID_BENEFIT_MODES = Object.freeze(['asilo_nido', 'supporto_domiciliare']);
const VALID_BIRTH_COHORTS = Object.freeze(['born_2024_or_later', 'born_before_2024']);
const VALID_ISEE_FLAGS = Object.freeze(['1', '0']);

const DEFAULT_EVALUATION_DATE = '2026-04-15';

const RUNTIME_STATE_ALLOWED_KEYS = Object.freeze([
  'benefitMode',
  'birthCohort',
  'hasValidIsee',
  'iseeMinorenniCents',
  'monthlyFeeCents',
  'monthsAttended'
]);
const RUNTIME_STATE_KEY_SET = new Set(RUNTIME_STATE_ALLOWED_KEYS);

const RUNTIME_DRAFT_ALLOWED_KEYS = Object.freeze([
  'iseeMinorenniEur',
  'monthlyFeeEur',
  'monthsAttended'
]);
const RUNTIME_DRAFT_KEY_SET = new Set(RUNTIME_DRAFT_ALLOWED_KEYS);

const COMPUTE_INPUT_ALLOWED_KEYS = Object.freeze([
  'benefitMode',
  'birthCohort',
  'hasValidIsee',
  'iseeMinorenniEur',
  'iseeMinorenniCents',
  'monthlyFeeEur',
  'monthlyFeeCents',
  'monthsAttended',
  'evaluationDate'
]);
const COMPUTE_INPUT_KEY_SET = new Set(COMPUTE_INPUT_ALLOWED_KEYS);

const OPTIONS_ALLOWED_KEYS = Object.freeze([
  'evaluationDate',
  'now'
]);
const OPTIONS_KEY_SET = new Set(OPTIONS_ALLOWED_KEYS);

const HASH_ALLOWED_KEYS = Object.freeze([
  'bm', 'bc', 'iv', 'isee', 'fee', 'm'
]);
const HASH_KEY_SET = new Set(HASH_ALLOWED_KEYS);

const DEFAULT_STATE = Object.freeze({
  benefitMode: 'asilo_nido',
  birthCohort: 'born_2024_or_later',
  hasValidIsee: '1',
  iseeMinorenniCents: 3500000,
  monthlyFeeCents: 45000,
  monthsAttended: 11
});

const SCENARIO_PRESETS = Object.freeze({
  post2024Max3600: DEFAULT_STATE,
  post2024LowFeeCap: Object.freeze({
    benefitMode: 'asilo_nido',
    birthCohort: 'born_2024_or_later',
    hasValidIsee: '1',
    iseeMinorenniCents: 3500000,
    monthlyFeeCents: 25000,
    monthsAttended: 11
  }),
  pre2024Cohort8m: Object.freeze({
    benefitMode: 'asilo_nido',
    birthCohort: 'born_before_2024',
    hasValidIsee: '1',
    iseeMinorenniCents: 2000000,
    monthlyFeeCents: 40000,
    monthsAttended: 8
  }),
  supportoDomiciliare: Object.freeze({
    benefitMode: 'supporto_domiciliare',
    birthCohort: 'born_2024_or_later',
    hasValidIsee: '1',
    iseeMinorenniCents: 3500000,
    monthlyFeeCents: 0,
    monthsAttended: 11
  })
});

// Guardrail #4: formatMinorCurrencyBigInt (zero float drift up to arbitrary BigInt)
function fmtEurCents(cents, locale = 'it') {
  const isIt = locale === 'it';
  return CK.formatMinorCurrencyBigInt(cents, {
    digits: 2,
    decimal: isIt ? ',' : '.',
    group: isIt ? '.' : ',',
    symbol: '€',
    symbolPosition: 'prefix',
    space: isIt ? ' ' : '',
    signed: false
  });
}

function fmtSignedEurCents(cents, locale = 'it') {
  const isIt = locale === 'it';
  return CK.formatMinorCurrencyBigInt(cents, {
    digits: 2,
    decimal: isIt ? ',' : '.',
    group: isIt ? '.' : ',',
    symbol: '€',
    symbolPosition: 'prefix',
    space: isIt ? ' ' : '',
    signed: true
  });
}

// Guardrail #5: roundMajorNumberToMinorBigInt (exact decimal BigInt HALF_UP)
function fmtEur(major, locale = 'it') {
  const minor = CK.roundMajorNumberToMinorBigInt(major, 2, 'HALF_UP');
  return fmtEurCents(minor, locale);
}

function fmtSignedEur(major, locale = 'it') {
  const minor = CK.roundMajorNumberToMinorBigInt(major, 2, 'HALF_UP');
  return fmtSignedEurCents(minor, locale);
}

function fmtPctBps(bps, locale = 'it') {
  const n = typeof bps === 'bigint' ? Number(bps) : bps;
  if (!Number.isSafeInteger(n)) throw new RangeError('bps must be a safe integer');
  const abs = Math.abs(n);
  const whole = Math.floor(abs / 100);
  const tenths = Math.floor((abs % 100 + 5) / 10);
  const adjWhole = tenths === 10 ? whole + 1 : whole;
  const adjTenths = tenths === 10 ? 0 : tenths;
  const dec = locale === 'it' ? ',' : '.';
  return `${n < 0 ? '−' : ''}${adjWhole}${dec}${adjTenths}%`;
}

function formatCentsForInput(cents) {
  if (!Number.isSafeInteger(cents) || cents < 0) return '0.00';
  const whole = Math.floor(cents / 100);
  const frac = String(cents % 100).padStart(2, '0');
  return `${whole}.${frac}`;
}

function parseEurCentsStrict(raw, { min = 0, max = MAX_ISEE_CENTS } = {}) {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed) return null;
  // Accept standard decimal '.' or Italian single ',' decimal without grouping separators
  const normalized = trimmed.includes(',') && !trimmed.includes('.')
    ? trimmed.replace(',', '.')
    : trimmed;
  const p = CK.parseStrictInputNumber(normalized, {
    digits: 2,
    decimal: '.',
    group: ',',
    allowGrouping: false,
    allowSpaceGrouping: false,
    signed: false,
    min: BigInt(min),
    max: BigInt(max)
  });
  if (p.status !== 'ok') return null;
  const num = Number(p.value);
  return Number.isSafeInteger(num) ? num : null;
}

function parseIntStrict(raw, { min = 1, max = 11 } = {}) {
  if (typeof raw !== 'string') return null;
  const p = CK.parseStrictInputNumber(raw.trim(), {
    digits: 0,
    decimal: '.',
    group: ',',
    allowGrouping: false,
    allowSpaceGrouping: false,
    signed: false,
    min: BigInt(min),
    max: BigInt(max)
  });
  if (p.status !== 'ok') return null;
  const num = Number(p.value);
  return Number.isSafeInteger(num) ? num : null;
}

function normalizeStateRuntime(raw) {
  // Guardrail #1: assertPlainObjectKeys
  CK.assertPlainObjectKeys(raw, RUNTIME_STATE_KEY_SET, {
    allowUndefinedValues: false,
    rejectAccessors: true,
    label: 'state'
  });
  if (!VALID_BENEFIT_MODES.includes(raw.benefitMode)) {
    throw new RangeError('Invalid benefitMode');
  }
  if (!VALID_BIRTH_COHORTS.includes(raw.birthCohort)) {
    throw new RangeError('Invalid birthCohort');
  }
  if (!VALID_ISEE_FLAGS.includes(raw.hasValidIsee)) {
    throw new RangeError('Invalid hasValidIsee');
  }
  if (!Number.isSafeInteger(raw.iseeMinorenniCents) || raw.iseeMinorenniCents < 0 || raw.iseeMinorenniCents > MAX_ISEE_CENTS) {
    throw new RangeError('Invalid iseeMinorenniCents');
  }
  if (!Number.isSafeInteger(raw.monthlyFeeCents) || raw.monthlyFeeCents < 0 || raw.monthlyFeeCents > MAX_MONTHLY_FEE_CENTS) {
    throw new RangeError('Invalid monthlyFeeCents');
  }
  if (!Number.isSafeInteger(raw.monthsAttended) || raw.monthsAttended < 1 || raw.monthsAttended > MAX_MONTHS_POST2024) {
    throw new RangeError('Invalid monthsAttended');
  }
  return {
    benefitMode: raw.benefitMode,
    birthCohort: raw.birthCohort,
    hasValidIsee: raw.hasValidIsee,
    iseeMinorenniCents: raw.iseeMinorenniCents,
    monthlyFeeCents: raw.monthlyFeeCents,
    monthsAttended: raw.monthsAttended
  };
}

function encodeScenarioHash(state) {
  const s = normalizeStateRuntime(state);
  const params = new URLSearchParams();
  params.set('bm', s.benefitMode);
  params.set('bc', s.birthCohort);
  params.set('iv', s.hasValidIsee);
  params.set('isee', formatCentsForInput(s.iseeMinorenniCents));
  params.set('fee', formatCentsForInput(s.monthlyFeeCents));
  params.set('m', String(s.monthsAttended));
  return `#${params.toString()}`;
}

function parseScenarioHashStatus(rawHash) {
  // Guardrail #2: parseStrictScenarioHash
  const parsed = CK.parseStrictScenarioHash(rawHash, HASH_KEY_SET);
  if (parsed.status === 'empty') {
    return { status: 'empty', state: null, reason: null };
  }
  if (parsed.status !== 'valid') {
    return { status: 'invalid', state: null, reason: parsed.reason || 'invalid-hash' };
  }
  const p = parsed.params;
  const next = { ...DEFAULT_STATE };
  if (Object.prototype.hasOwnProperty.call(p, 'bm')) {
    if (!VALID_BENEFIT_MODES.includes(p.bm)) return { status: 'invalid', state: null, reason: 'invalid-benefitMode' };
    next.benefitMode = p.bm;
  }
  if (Object.prototype.hasOwnProperty.call(p, 'bc')) {
    if (!VALID_BIRTH_COHORTS.includes(p.bc)) return { status: 'invalid', state: null, reason: 'invalid-birthCohort' };
    next.birthCohort = p.bc;
  }
  if (Object.prototype.hasOwnProperty.call(p, 'iv')) {
    if (!VALID_ISEE_FLAGS.includes(p.iv)) return { status: 'invalid', state: null, reason: 'invalid-hasValidIsee' };
    next.hasValidIsee = p.iv;
  }
  if (Object.prototype.hasOwnProperty.call(p, 'isee')) {
    const val = parseEurCentsStrict(p.isee, { min: 0, max: MAX_ISEE_CENTS });
    if (val === null) return { status: 'invalid', state: null, reason: 'invalid-iseeMinorenniEur' };
    next.iseeMinorenniCents = val;
  }
  if (Object.prototype.hasOwnProperty.call(p, 'fee')) {
    const val = parseEurCentsStrict(p.fee, { min: 0, max: MAX_MONTHLY_FEE_CENTS });
    if (val === null) return { status: 'invalid', state: null, reason: 'invalid-monthlyFeeEur' };
    next.monthlyFeeCents = val;
  }
  if (Object.prototype.hasOwnProperty.call(p, 'm')) {
    const val = parseIntStrict(p.m, { min: 1, max: MAX_MONTHS_POST2024 });
    if (val === null) return { status: 'invalid', state: null, reason: 'invalid-monthsAttended' };
    next.monthsAttended = val;
  }
  if (next.benefitMode === 'asilo_nido' && next.birthCohort === 'born_before_2024' && next.monthsAttended > MAX_MONTHS_PRE2024) {
    return { status: 'invalid', state: null, reason: 'pre2024-max-8-months' };
  }
  return { status: 'valid', state: next, reason: null };
}

function parseScenarioHash(rawHash) {
  const res = parseScenarioHashStatus(rawHash);
  return res.status === 'valid' ? res.state : null;
}

function toSafeNum(val) {
  if (typeof val === 'bigint') {
    const n = Number(val);
    if (!Number.isSafeInteger(n)) throw new RangeError('BigInt exceeds MAX_SAFE_INTEGER');
    return n;
  }
  if (typeof val === 'string' && /^-?\d+$/.test(val.trim())) {
    const n = Number(val.trim());
    if (!Number.isSafeInteger(n)) throw new RangeError('Integer string exceeds MAX_SAFE_INTEGER');
    return n;
  }
  return val;
}

function computeBonusNido(rawInput = {}, options = {}) {
  // Guardrail #1: assertPlainObjectKeys on both input and options
  CK.assertPlainObjectKeys(rawInput, COMPUTE_INPUT_KEY_SET, {
    allowUndefinedValues: false,
    rejectAccessors: true,
    label: 'computeBonusNido input'
  });
  CK.assertPlainObjectKeys(options, OPTIONS_KEY_SET, {
    allowUndefinedValues: false,
    rejectAccessors: true,
    label: 'computeBonusNido options'
  });

  // Guardrail #3: resolveEvaluationDateStrict
  const evalDateRes = CK.resolveEvaluationDateStrict(
    rawInput.evaluationDate,
    options.evaluationDate,
    DEFAULT_EVALUATION_DATE
  );
  if (!evalDateRes.ok) {
    return {
      ok: false,
      actionsAllowed: false,
      errorField: 'evaluationDate',
      reason: evalDateRes.reason,
      snapshot: null
    };
  }

  const benefitMode = rawInput.benefitMode ?? DEFAULT_STATE.benefitMode;
  const birthCohort = rawInput.birthCohort ?? DEFAULT_STATE.birthCohort;
  const hasValidIsee = rawInput.hasValidIsee ?? DEFAULT_STATE.hasValidIsee;

  let iseeStr;
  if (Object.prototype.hasOwnProperty.call(rawInput, 'iseeMinorenniEur')) {
    iseeStr = typeof rawInput.iseeMinorenniEur === 'string'
      ? (rawInput.iseeMinorenniEur.includes(',') && !rawInput.iseeMinorenniEur.includes('.')
          ? rawInput.iseeMinorenniEur.replace(',', '.')
          : rawInput.iseeMinorenniEur)
      : String(rawInput.iseeMinorenniEur);
  } else if (Object.prototype.hasOwnProperty.call(rawInput, 'iseeMinorenniCents')) {
    iseeStr = formatCentsForInput(rawInput.iseeMinorenniCents);
  } else {
    iseeStr = formatCentsForInput(DEFAULT_STATE.iseeMinorenniCents);
  }

  let feeStr;
  if (Object.prototype.hasOwnProperty.call(rawInput, 'monthlyFeeEur')) {
    feeStr = typeof rawInput.monthlyFeeEur === 'string'
      ? (rawInput.monthlyFeeEur.includes(',') && !rawInput.monthlyFeeEur.includes('.')
          ? rawInput.monthlyFeeEur.replace(',', '.')
          : rawInput.monthlyFeeEur)
      : String(rawInput.monthlyFeeEur);
  } else if (Object.prototype.hasOwnProperty.call(rawInput, 'monthlyFeeCents')) {
    feeStr = formatCentsForInput(rawInput.monthlyFeeCents);
  } else {
    feeStr = formatCentsForInput(DEFAULT_STATE.monthlyFeeCents);
  }

  const monthsStr = Object.prototype.hasOwnProperty.call(rawInput, 'monthsAttended')
    ? String(rawInput.monthsAttended)
    : String(DEFAULT_STATE.monthsAttended);

  const engineInput = {
    benefitMode,
    birthCohort,
    hasValidIsee,
    iseeMinorenniEur: iseeStr,
    monthlyFeeEur: feeStr,
    monthsAttended: monthsStr
  };

  const evalOpts = { evaluationDate: evalDateRes.date };
  if (options.now !== undefined) evalOpts.now = options.now;

  const res = kitEngine.evaluate(engineInput, evalOpts);
  if (!res.actionsAllowed || !res.snapshot) {
    let reason = res.reason || 'invalid-calculation';
    if (res.errorField === 'monthsAttended' && birthCohort === 'born_before_2024' && benefitMode === 'asilo_nido') {
      reason = 'pre2024-max-8-months';
    }
    return {
      ok: false,
      actionsAllowed: false,
      errorField: res.errorField || 'iseeMinorenniEur',
      reason,
      snapshot: null
    };
  }

  const out = res.snapshot.outputs;
  return {
    ok: true,
    actionsAllowed: true,
    errorField: null,
    reason: null,
    ruleSetId: res.snapshot.ruleSetId,
    evaluationDate: res.snapshot.evaluationDate,
    benefitMode,
    birthCohort,
    hasValidIsee,
    tierCode: String(out.tierCode),
    nominalAnnualCapCents: toSafeNum(out.nominalAnnualCapCents),
    claimableMaxCapCents: toSafeNum(out.claimableMaxCapCents),
    standardMonthlyCapCents: toSafeNum(out.standardMonthlyCapCents),
    balancingMonthlyCapCents: toSafeNum(out.balancingMonthlyCapCents),
    maxClaimableMonths: toSafeNum(out.maxClaimableMonths),
    validatedMonthsAttended: toSafeNum(out.validatedMonthsAttended),
    standardMonthsCount: toSafeNum(out.standardMonthsCount),
    hasEleventhMonth: Boolean(out.hasEleventhMonth),
    monthlyReimbursementCents: toSafeNum(out.monthlyReimbursementCents),
    eleventhReimbCents: toSafeNum(out.eleventhReimbCents),
    annualReimbursementCents: toSafeNum(out.annualReimbursementCents),
    totalAnnualFeesCents: toSafeNum(out.totalAnnualFeesCents),
    netAnnualCostCents: toSafeNum(out.netAnnualCostCents),
    effectiveMonthlyNetCostCents: toSafeNum(out.effectiveMonthlyNetCostCents),
    unusedClaimableCapCents: toSafeNum(out.unusedClaimableCapCents),
    effectiveCoverageBps: toSafeNum(out.effectiveCoverageBps),
    isReceiptCapped: Boolean(out.isReceiptCapped),
    snapshot: res.snapshot
  };
}

function evaluateRuntimeWithDrafts(state, drafts = {}, options = {}) {
  const s = normalizeStateRuntime(state);
  CK.assertPlainObjectKeys(drafts, RUNTIME_DRAFT_KEY_SET, {
    allowUndefinedValues: false,
    rejectAccessors: true,
    label: 'drafts'
  });

  const payload = {
    benefitMode: s.benefitMode,
    birthCohort: s.birthCohort,
    hasValidIsee: s.hasValidIsee,
    iseeMinorenniEur: Object.prototype.hasOwnProperty.call(drafts, 'iseeMinorenniEur')
      ? drafts.iseeMinorenniEur
      : formatCentsForInput(s.iseeMinorenniCents),
    monthlyFeeEur: Object.prototype.hasOwnProperty.call(drafts, 'monthlyFeeEur')
      ? drafts.monthlyFeeEur
      : formatCentsForInput(s.monthlyFeeCents),
    monthsAttended: Object.prototype.hasOwnProperty.call(drafts, 'monthsAttended')
      ? drafts.monthsAttended
      : String(s.monthsAttended)
  };

  return computeBonusNido(payload, options);
}

return Object.freeze({
  LAW_META,
  isLawReviewDue,
  MAX_ISEE_CENTS,
  MAX_MONTHLY_FEE_CENTS,
  ISEE_LOW_THRESHOLD_CENTS,
  ISEE_MID_THRESHOLD_CENTS,
  MAX_MONTHS_POST2024,
  MAX_MONTHS_PRE2024,
  VALID_BENEFIT_MODES,
  VALID_BIRTH_COHORTS,
  VALID_ISEE_FLAGS,
  DEFAULT_EVALUATION_DATE,
  DEFAULT_STATE,
  SCENARIO_PRESETS,
  fmtEurCents,
  fmtSignedEurCents,
  fmtEur,
  fmtSignedEur,
  fmtPctBps,
  formatCentsForInput,
  parseEurCentsStrict,
  parseIntStrict,
  normalizeStateRuntime,
  encodeScenarioHash,
  parseScenarioHash,
  parseScenarioHashStatus,
  computeBonusNido,
  evaluateRuntimeWithDrafts
});
})();

if (typeof module !== 'undefined') {
  module.exports = ItBonusNidoCalc;
}
