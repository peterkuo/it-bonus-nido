'use strict';

(() => {
const isNodeCjs = typeof module !== 'undefined' && typeof require === 'function';
const calcMod = isNodeCjs
  ? require('./calc.js')
  : (typeof ItBonusNidoCalc !== 'undefined' ? ItBonusNidoCalc : null);
const CK = isNodeCjs
  ? require('./calc-kit.js')
  : (typeof CalculatorKit !== 'undefined' ? CalculatorKit : null);

if (!calcMod || !CK) {
  throw new Error('ItBonusNidoCalc (calc.js) and CalculatorKit (calc-kit.js) must be loaded before app.js');
}

const {
  LAW_META,
  isLawReviewDue,
  MAX_ISEE_CENTS,
  MAX_MONTHLY_FEE_CENTS,
  MAX_MONTHS_POST2024,
  MAX_MONTHS_PRE2024,
  VALID_BENEFIT_MODES,
  VALID_BIRTH_COHORTS,
  VALID_ISEE_FLAGS,
  DEFAULT_STATE,
  SCENARIO_PRESETS,
  fmtEurCents,
  fmtPctBps,
  formatCentsForInput,
  parseEurCentsStrict,
  parseIntStrict,
  encodeScenarioHash,
  parseScenarioHashStatus,
  evaluateRuntimeWithDrafts
} = calcMod;

if (typeof document !== 'undefined') {
  const el = id => document.getElementById(id);
  const OPTIN_KEY = 'it-bonus-nido.storageOptIn';
  const OPTIN_GEN_KEY = 'it-bonus-nido.storageOptInGen';
  const STORAGE_KEY = 'it-bonus-nido.state.v1';
  const LANG_KEY = 'it-bonus-nido.language';

  // R266 guardrail: EVERY derived output node (including #traceRuleVal) retracts to '—' on any invalid state/draft/hash.
  const DERIVED_OUTPUT_IDS = Object.freeze([
    'heroBonusOut', 'heroSubOut',
    'barFeesVal', 'barBonusVal', 'barNetVal',
    'monthlyOut', 'monthlySub',
    'eleventhOut', 'eleventhSub',
    'netCostOut', 'netCostSub',
    'maxCapOut', 'maxCapSub',
    'tierOut', 'scheduleOut', 'nominalVsClaimOut', 'unusedOut',
    'traceRuleVal'
  ]);

  function safeStorageNormalize(raw) {
    const obj = raw && typeof raw === 'object' && !Array.isArray(raw) ? raw : {};
    const validInt = (v, min, max, fb) =>
      typeof v === 'number' && Number.isSafeInteger(v) && v >= min && v <= max ? v : fb;
    return {
      benefitMode: VALID_BENEFIT_MODES.includes(obj.benefitMode) ? obj.benefitMode : DEFAULT_STATE.benefitMode,
      birthCohort: VALID_BIRTH_COHORTS.includes(obj.birthCohort) ? obj.birthCohort : DEFAULT_STATE.birthCohort,
      hasValidIsee: VALID_ISEE_FLAGS.includes(obj.hasValidIsee) ? obj.hasValidIsee : DEFAULT_STATE.hasValidIsee,
      iseeMinorenniCents: validInt(obj.iseeMinorenniCents, 0, MAX_ISEE_CENTS, DEFAULT_STATE.iseeMinorenniCents),
      monthlyFeeCents: validInt(obj.monthlyFeeCents, 0, MAX_MONTHLY_FEE_CENTS, DEFAULT_STATE.monthlyFeeCents),
      monthsAttended: validInt(obj.monthsAttended, 1, MAX_MONTHS_POST2024, DEFAULT_STATE.monthsAttended)
    };
  }

  const stateSchema = CK.createStrictStateSchema({
    benefitMode: { type: 'enum', values: [...VALID_BENEFIT_MODES], default: DEFAULT_STATE.benefitMode },
    birthCohort: { type: 'enum', values: [...VALID_BIRTH_COHORTS], default: DEFAULT_STATE.birthCohort },
    hasValidIsee: { type: 'enum', values: [...VALID_ISEE_FLAGS], default: DEFAULT_STATE.hasValidIsee },
    iseeMinorenniCents: { type: 'int', min: 0, max: MAX_ISEE_CENTS, default: DEFAULT_STATE.iseeMinorenniCents, v2String: true },
    monthlyFeeCents: { type: 'int', min: 0, max: MAX_MONTHLY_FEE_CENTS, default: DEFAULT_STATE.monthlyFeeCents, v2String: true },
    monthsAttended: { type: 'int', min: 1, max: MAX_MONTHS_POST2024, default: DEFAULT_STATE.monthsAttended }
  }, {
    normalizeState: safeStorageNormalize
  });

  let storageOptIn = false;
  let optInGen = null;
  let storageCorrupt = false;
  let includePrivateScenario = false;
  let activeHashError = null;
  let state = { ...DEFAULT_STATE };
  let drafts = {};
  let lastValidResult = null;
  let resetUndoSnapshot = null;
  let toastTimer = 0;

  // Language state (never writes localStorage unless storageOptIn === true)
  let langChoice = matchLanguage(new URLSearchParams(location.search).get('lang'));
  try {
    if (localStorage.getItem(OPTIN_KEY) === '1') {
      storageOptIn = true;
      optInGen = localStorage.getItem(OPTIN_GEN_KEY);
      langChoice ||= matchLanguage(localStorage.getItem(LANG_KEY));
      const rawSaved = localStorage.getItem(STORAGE_KEY);
      if (rawSaved !== null) {
        try {
          const parsed = JSON.parse(rawSaved);
          if (parsed && parsed.schemaVersion === 1 && parsed.state && typeof parsed.state === 'object') {
            state = safeStorageNormalize(parsed.state);
          } else {
            storageCorrupt = true;
          }
        } catch {
          storageCorrupt = true;
        }
      }
    }
  } catch { /* ignore private browsing storage errors */ }

  const initHash = parseScenarioHashStatus(location.hash);
  if (initHash.status === 'valid') {
    state = { ...initHash.state };
  } else if (initHash.status === 'invalid') {
    activeHashError = initHash.reason || 'invalid-hash';
  }

  const historyStack = CK.createHistoryStack({
    limit: 50,
    initial: { state: { ...state }, drafts: {} }
  });

  function getLang() {
    return langChoice || detectLanguage(navigator.languages, navigator.language);
  }

  function getMsg() {
    return messages[getLang()] || messages.it;
  }

  function verifyCrossTabOptInFence() {
    if (!storageOptIn) return false;
    try {
      const liveOpt = localStorage.getItem(OPTIN_KEY);
      const liveGen = localStorage.getItem(OPTIN_GEN_KEY);
      if (liveOpt !== '1' || liveGen !== optInGen) {
        storageOptIn = false;
        optInGen = null;
        if (el('saveLocalBtn')) el('saveLocalBtn').setAttribute('aria-pressed', 'false');
        return false;
      }
      return true;
    } catch {
      return false;
    }
  }

  function persistIfOptIn() {
    // P0-01 cross-tab generation fence + P1-05 never persist invalid evaluated states
    if (!storageOptIn || !lastValidResult || !lastValidResult.ok || activeHashError || Object.keys(drafts).length > 0) return;
    if (!verifyCrossTabOptInFence()) return;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify({ schemaVersion: 1, state }));
      if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
    } catch { /* ignore storage quota */ }
  }

  function clearAllSavedStorage() {
    try {
      for (const k of [OPTIN_KEY, OPTIN_GEN_KEY, STORAGE_KEY, LANG_KEY, 'it-bonus-nido.state.v2', 'it-bonus-nido.state.v2.mirror']) {
        localStorage.removeItem(k);
      }
    } catch { /* ignore */ }
  }

  function showToast(message, { durationMs = 2200, onUndo = null } = {}) {
    const toast = el('toast');
    if (!toast) return;
    clearTimeout(toastTimer);
    const toastText = el('toastText');
    const undoBtn = el('undoBtn');
    if (toastText) toastText.textContent = String(message ?? '');
    if (undoBtn) {
      if (typeof onUndo === 'function') {
        undoBtn.hidden = false;
        undoBtn.onclick = () => {
          clearTimeout(toastTimer);
          hideToast();
          onUndo();
        };
      } else {
        undoBtn.hidden = true;
        undoBtn.onclick = null;
      }
    }
    if (typeof toast.showPopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
      try { toast.showPopover(); } catch {}
    }
    toast.classList.add('show');
    toastTimer = setTimeout(hideToast, durationMs);
  }

  function hideToast() {
    const toast = el('toast');
    if (!toast) return;
    toast.classList.remove('show');
    if (typeof toast.hidePopover === 'function') {
      try { if (toast.matches(':popover-open')) toast.hidePopover(); } catch {}
    }
  }

  function clearCopyFallback() {
    const box = el('copyFallbackBox');
    const area = el('copyFallbackArea');
    if (box) box.hidden = true;
    if (area) area.value = '';
  }

  function clearHashErrorOnUserAction() {
    if (activeHashError) {
      activeHashError = null;
      if (typeof history !== 'undefined' && typeof history.replaceState === 'function' && location.hash) {
        try { history.replaceState(history.state, '', location.pathname + location.search); } catch {}
      }
    }
  }

  function statesMatch(a, b) {
    return a.benefitMode === b.benefitMode &&
      a.birthCohort === b.birthCohort &&
      a.hasValidIsee === b.hasValidIsee &&
      a.iseeMinorenniCents === b.iseeMinorenniCents &&
      a.monthlyFeeCents === b.monthlyFeeCents &&
      a.monthsAttended === b.monthsAttended;
  }

  const PRESET_BTN_MAP = [
    ['post2024Max3600', 'presetMax3600Btn'],
    ['post2024LowFeeCap', 'presetLowFeeBtn'],
    ['pre2024Cohort8m', 'presetPre2024Btn'],
    ['supportoDomiciliare', 'presetSupportoBtn']
  ];

  function syncTextInputsDom({ force = false } = {}) {
    const active = document.activeElement;
    const iseeIn = el('iseeIn');
    if (iseeIn && (force || active !== iseeIn)) {
      iseeIn.value = Object.prototype.hasOwnProperty.call(drafts, 'iseeMinorenniEur')
        ? drafts.iseeMinorenniEur
        : formatCentsForInput(state.iseeMinorenniCents);
    }
    const feeIn = el('monthlyFeeIn');
    if (feeIn && (force || active !== feeIn)) {
      feeIn.value = Object.prototype.hasOwnProperty.call(drafts, 'monthlyFeeEur')
        ? drafts.monthlyFeeEur
        : formatCentsForInput(state.monthlyFeeCents);
    }
    const monthsIn = el('monthsAttendedIn');
    if (monthsIn && (force || active !== monthsIn)) {
      monthsIn.value = Object.prototype.hasOwnProperty.call(drafts, 'monthsAttended')
        ? drafts.monthsAttended
        : String(state.monthsAttended);
    }
  }

  function translateUi() {
    const code = getLang();
    const t = getMsg();
    document.documentElement.lang = code;
    document.documentElement.dir = 'ltr';
    const langSel = el('language');
    if (langSel) {
      if (langSel.options.length === 0) {
        langSel.add(new Option(t.auto, 'auto'));
        for (const [k, v] of Object.entries(messages)) langSel.add(new Option(v.name, k));
      } else {
        langSel.options[0].textContent = t.auto;
      }
      langSel.value = langChoice || 'auto';
    }
    for (const node of document.querySelectorAll('[data-text]')) {
      const key = node.dataset.text;
      if (t[key] !== undefined) node.textContent = t[key];
    }
    if (el('help')) el('help').setAttribute('aria-label', t.help);
    if (el('close')) el('close').setAttribute('aria-label', t.close);
    if (el('undoStepBtn')) el('undoStepBtn').setAttribute('aria-label', t.undo);
    if (el('redoStepBtn')) el('redoStepBtn').setAttribute('aria-label', t.redo);
    if (el('moreApps')) el('moreApps').setAttribute('aria-label', t.moreAppsAria);
    const fb = el('feedback');
    if (fb) {
      const ver = typeof RELEASE === 'string' ? RELEASE : 'v001';
      const params = new URLSearchParams({ app: 'it-bonus-nido', v: ver, lang: code });
      fb.setAttribute('href', 'https://peterkuo.github.io/webApps/feedback/?' + params.toString());
    }
  }

  function setRetracted(message) {
    lastValidResult = null;
    CK.retractDerivedOutputs(DERIVED_OUTPUT_IDS, { placeholder: '—', doc: document });
    const t = getMsg();
    const pill = el('statusPill');
    if (pill) {
      pill.textContent = t.statusInvalid;
      pill.dataset.status = 'error';
    }
    for (const id of ['barFeesFill', 'barBonusFill', 'barNetFill']) {
      const b = el(id);
      if (b) b.style.width = '0%';
    }
    const msgEl = el('validationMsg');
    if (msgEl) {
      msgEl.textContent = message;
      msgEl.hidden = false;
    }
    for (const id of ['shareBtn', 'copySummary', 'exportCsvBtn', 'printBtn']) {
      const btn = el(id);
      if (btn) btn.disabled = true;
    }
  }

  function tierDisplayLabel(tierCode, lang) {
    const itMap = {
      POST2024_LOW: 'Nato ≥ 2024 · ISEE ≤ € 40.000 (€ 3.600/anno)',
      POST2024_BASE: 'Nato ≥ 2024 · ISEE > € 40.000 / Assente (€ 1.500/anno)',
      PRE2024_LOW: 'Nato 2023 · ISEE ≤ € 25.000,99 (€ 3.000/anno)',
      PRE2024_MID: 'Nato 2023 · ISEE € 25.001–40.000 (€ 2.500/anno)',
      PRE2024_BASE: 'Nato 2023 · ISEE > € 40.000 / Assente (€ 1.500/anno)'
    };
    const enMap = {
      POST2024_LOW: 'Born ≥ 2024 · ISEE ≤ €40,000 (€3,600/yr)',
      POST2024_BASE: 'Born ≥ 2024 · ISEE > €40,000 / None (€1,500/yr)',
      PRE2024_LOW: 'Born 2023 · ISEE ≤ €25,000.99 (€3,000/yr)',
      PRE2024_MID: 'Born 2023 · ISEE €25,001–40,000 (€2,500/yr)',
      PRE2024_BASE: 'Born 2023 · ISEE > €40,000 / None (€1,500/yr)'
    };
    return (lang === 'it' ? itMap : enMap)[tierCode] || tierCode;
  }

  function render({ shouldPersist = false } = {}) {
    const lang = getLang();
    const t = getMsg();
    const hasDraft = Object.keys(drafts).length > 0;

    if (el('benefitModeIn')) el('benefitModeIn').value = state.benefitMode;
    if (el('birthCohortIn')) el('birthCohortIn').value = state.birthCohort;
    if (el('hasValidIseeIn')) el('hasValidIseeIn').value = state.hasValidIsee;

    const isSupporto = state.benefitMode === 'supporto_domiciliare';
    if (el('iseeIn')) {
      el('iseeIn').disabled = state.hasValidIsee === '0';
      el('iseeIn').classList.toggle('is-invalid', Object.prototype.hasOwnProperty.call(drafts, 'iseeMinorenniEur'));
    }
    if (el('monthlyFeeIn')) {
      el('monthlyFeeIn').disabled = isSupporto;
      el('monthlyFeeIn').classList.toggle('is-invalid', Object.prototype.hasOwnProperty.call(drafts, 'monthlyFeeEur'));
    }
    if (el('monthsAttendedIn')) {
      el('monthsAttendedIn').disabled = isSupporto;
      el('monthsAttendedIn').classList.toggle('is-invalid', Object.prototype.hasOwnProperty.call(drafts, 'monthsAttended'));
    }

    if (el('monthsHintOut')) {
      el('monthsHintOut').textContent = state.birthCohort === 'born_before_2024' ? t.monthsHintPre : t.monthsHintPost;
    }
    if (el('feeHintOut')) {
      el('feeHintOut').textContent = isSupporto ? t.feeHintSupporto : t.feeHintNido;
    }
    if (el('heroLabelOut')) {
      el('heroLabelOut').textContent = isSupporto ? t.heroLabelSupporto : t.heroLabelNido;
    }
    if (el('saveLocalBtn')) {
      el('saveLocalBtn').setAttribute('aria-pressed', String(storageOptIn));
    }
    if (el('shareIncludeScenarioBtn')) {
      el('shareIncludeScenarioBtn').setAttribute('aria-pressed', String(includePrivateScenario));
    }
    if (el('undoStepBtn')) el('undoStepBtn').disabled = !historyStack.canUndo();
    if (el('redoStepBtn')) el('redoStepBtn').disabled = !historyStack.canRedo();
    if (el('storageBanner')) el('storageBanner').hidden = !storageCorrupt;
    if (el('lawReview')) {
      try { el('lawReview').hidden = !isLawReviewDue(new Date()); } catch { el('lawReview').hidden = true; }
    }

    for (const [presetKey, btnId] of PRESET_BTN_MAP) {
      const btn = el(btnId);
      if (btn) btn.classList.toggle('is-active', !activeHashError && !hasDraft && statesMatch(state, SCENARIO_PRESETS[presetKey]));
    }

    if (activeHashError) {
      setRetracted(t.invalidHashBanner);
      return null;
    }

    const res = evaluateRuntimeWithDrafts(state, drafts);
    if (!res.ok) {
      if (res.errorField === 'monthsAttended' && el('monthsAttendedIn')) {
        el('monthsAttendedIn').classList.add('is-invalid');
      }
      const detailMsg = res.reason === 'pre2024-max-8-months'
        ? t.invalidPre2024Months
        : `${t.invalidBannerPrefix} (${res.errorField || 'input'}: ${res.reason}).`;
      setRetracted(detailMsg);
      return null;
    }

    lastValidResult = res;
    if (el('validationMsg')) {
      el('validationMsg').textContent = '';
      el('validationMsg').hidden = true;
    }
    for (const id of ['shareBtn', 'copySummary', 'exportCsvBtn', 'printBtn']) {
      const btn = el(id);
      if (btn) btn.disabled = false;
    }

    // Hydrate #traceRuleVal strictly from snapshot
    if (el('traceRuleVal')) {
      el('traceRuleVal').textContent = `${res.snapshot.ruleSetId} · Circ. INPS 29/2026`;
    }

    const pill = el('statusPill');
    if (pill) {
      if (isSupporto) {
        pill.textContent = t.statusSupporto;
        pill.dataset.status = 'info';
      } else if (res.isReceiptCapped) {
        pill.textContent = t.statusReceiptCapped;
        pill.dataset.status = 'warn';
      } else if (res.tierCode === 'POST2024_BASE' || res.tierCode === 'PRE2024_BASE') {
        pill.textContent = t.statusBaseTier;
        pill.dataset.status = 'info';
      } else {
        pill.textContent = t.statusFullTier;
        pill.dataset.status = 'ok';
      }
    }

    const fmt = c => fmtEurCents(c, lang);
    el('heroBonusOut').textContent = fmt(res.annualReimbursementCents);
    if (isSupporto) {
      el('heroSubOut').textContent = lang === 'it'
        ? `Erogazione in unica soluzione · Mutuamente esclusivo con bonus nido nel 2026`
        : `Single annual lump sum · Mutually exclusive with nursery bonus in 2026`;
    } else {
      el('heroSubOut').textContent = lang === 'it'
        ? `${res.validatedMonthsAttended} mesi · Copertura ${fmtPctBps(res.effectiveCoverageBps, lang)} · Costo netto ${fmt(res.netAnnualCostCents)}`
        : `${res.validatedMonthsAttended} months · ${fmtPctBps(res.effectiveCoverageBps, lang)} covered · Net cost ${fmt(res.netAnnualCostCents)}`;
    }

    const fees = res.totalAnnualFeesCents;
    const pct = v => (fees > 0 ? Math.min(100, Math.max(0, (v / fees) * 100)).toFixed(1) : '0.0');
    el('barFeesVal').textContent = fmt(fees);
    el('barBonusVal').textContent = fmt(res.annualReimbursementCents);
    el('barNetVal').textContent = fmt(res.netAnnualCostCents);
    if (isSupporto) {
      el('barFeesFill').style.width = '0%';
      el('barBonusFill').style.width = '100%';
      el('barNetFill').style.width = '0%';
    } else {
      el('barFeesFill').style.width = fees > 0 ? '100%' : '0%';
      el('barBonusFill').style.width = `${pct(res.annualReimbursementCents)}%`;
      el('barNetFill').style.width = `${pct(res.netAnnualCostCents)}%`;
    }

    el('monthlyOut').textContent = isSupporto ? '—' : fmt(res.monthlyReimbursementCents);
    el('monthlySub').textContent = isSupporto
      ? (lang === 'it' ? 'Non frazionato in rate' : 'Not split monthly')
      : (lang === 'it'
          ? `${res.standardMonthsCount} rate · Tetto ${fmt(res.standardMonthlyCapCents)}/m`
          : `${res.standardMonthsCount} inst. · Cap ${fmt(res.standardMonthlyCapCents)}/mo`);

    el('eleventhOut').textContent = (!isSupporto && res.hasEleventhMonth) ? fmt(res.eleventhReimbCents) : fmt(0);
    el('eleventhSub').textContent = isSupporto
      ? (lang === 'it' ? 'Unica soluzione annua' : 'Annual lump sum')
      : (res.hasEleventhMonth
          ? (lang === 'it' ? `Conguaglio 11° mese (tetto ${fmt(res.balancingMonthlyCapCents)})` : `11th month balancing (cap ${fmt(res.balancingMonthlyCapCents)})`)
          : (lang === 'it' ? `Non raggiunta (${res.validatedMonthsAttended}/${res.maxClaimableMonths} mesi)` : `Not reached (${res.validatedMonthsAttended}/${res.maxClaimableMonths} mos)`));

    el('netCostOut').textContent = fmt(res.netAnnualCostCents);
    el('netCostSub').textContent = isSupporto
      ? (lang === 'it' ? 'Contributo diretto a domicilio' : 'Direct home-care grant')
      : (lang === 'it'
          ? `${fmt(res.effectiveMonthlyNetCostCents)}/m sui mesi 1–10`
          : `${fmt(res.effectiveMonthlyNetCostCents)}/mo on months 1–10`);

    el('maxCapOut').textContent = fmt(res.claimableMaxCapCents);
    el('maxCapSub').textContent = isSupporto
      ? (lang === 'it' ? 'Massimale annuo 2026 (unica soluzione)' : 'Full 2026 annual ceiling (lump sum)')
      : (res.birthCohort === 'born_before_2024'
          ? (lang === 'it'
              ? `Max 8 mesi gen–ago 2026 (nominale ${fmt(res.nominalAnnualCapCents)})`
              : `Max 8m Jan–Aug 2026 (nominal ${fmt(res.nominalAnnualCapCents)})`)
          : (lang === 'it' ? 'Massimale annuo 2026 (11 mensilità)' : 'Full 2026 annual ceiling (11 mos)'));

    el('tierOut').textContent = tierDisplayLabel(res.tierCode, lang);
    el('scheduleOut').textContent = isSupporto
      ? (lang === 'it' ? `1 rata unica da ${fmt(res.nominalAnnualCapCents)}` : `1 lump sum of ${fmt(res.nominalAnnualCapCents)}`)
      : `10 × ${fmt(res.standardMonthlyCapCents)} + 1 × ${fmt(res.balancingMonthlyCapCents)}`;
    el('nominalVsClaimOut').textContent = `${fmt(res.nominalAnnualCapCents)} / ${fmt(res.claimableMaxCapCents)}`;
    el('unusedOut').textContent = fmt(res.unusedClaimableCapCents);

    if (shouldPersist) persistIfOptIn();
    return res;
  }

  function pushHistory(label, mergeKey = null) {
    historyStack.push({ state: { ...state }, drafts: { ...drafts } }, label, { mergeKey });
  }

  function restoreHistoryEntry(entry) {
    if (!entry) return;
    resetUndoSnapshot = null;
    clearCopyFallback();
    clearHashErrorOnUserAction();
    state = safeStorageNormalize(entry.state);
    drafts = { ...(entry.drafts || {}) };
    syncTextInputsDom({ force: true });
    render({ shouldPersist: Object.keys(drafts).length === 0 });
  }

  function buildSummaryText(res) {
    const lang = getLang();
    const fmt = c => fmtEurCents(c, lang);
    const lines = lang === 'it'
      ? [
          `Bonus Asilo Nido INPS 2026 (${res.ruleSetId})`,
          `Fascia: ${tierDisplayLabel(res.tierCode, lang)}`,
          res.benefitMode === 'supporto_domiciliare'
            ? `Supporto Domiciliare (unica soluzione): ${fmt(res.annualReimbursementCents)}`
            : `Rimborso Stimato (${res.validatedMonthsAttended} mesi): ${fmt(res.annualReimbursementCents)} (Mesi 1–10: ${fmt(res.monthlyReimbursementCents)}/m)`,
          res.benefitMode === 'supporto_domiciliare'
            ? `Massimale annuo: ${fmt(res.claimableMaxCapCents)}`
            : `Rette ammissibili: ${fmt(res.totalAnnualFeesCents)} · Spesa netta: ${fmt(res.netAnnualCostCents)}`
        ]
      : [
          `Italy INPS Bonus Asilo Nido 2026 (${res.ruleSetId})`,
          `Tier: ${tierDisplayLabel(res.tierCode, lang)}`,
          res.benefitMode === 'supporto_domiciliare'
            ? `Home-Care Support (single lump sum): ${fmt(res.annualReimbursementCents)}`
            : `Estimated Reimbursement (${res.validatedMonthsAttended} mos): ${fmt(res.annualReimbursementCents)} (Months 1–10: ${fmt(res.monthlyReimbursementCents)}/mo)`,
          res.benefitMode === 'supporto_domiciliare'
            ? `Annual ceiling: ${fmt(res.claimableMaxCapCents)}`
            : `Eligible fees: ${fmt(res.totalAnnualFeesCents)} · Net cost: ${fmt(res.netAnnualCostCents)}`
        ];
    return lines.join('\n');
  }

  async function copyWithFallback(text) {
    if (navigator.clipboard && typeof navigator.clipboard.writeText === 'function') {
      try {
        await navigator.clipboard.writeText(text);
        return true;
      } catch { /* fall through */ }
    }
    const box = el('copyFallbackBox');
    const area = el('copyFallbackArea');
    if (box && area) {
      area.value = text;
      box.hidden = false;
      try { area.focus(); area.select(); } catch {}
    }
    return false;
  }

  function wireEvents() {
    if (el('version')) el('version').textContent = typeof RELEASE === 'string' ? RELEASE : 'v001';

    const dialog = document.querySelector('dialog');
    if (el('help') && dialog) el('help').onclick = () => dialog.showModal();
    if (el('close') && dialog) el('close').onclick = () => { if (dialog.open) dialog.close(); };

    const langSel = el('language');
    if (langSel) {
      langSel.onchange = () => {
        langChoice = matchLanguage(langSel.value);
        if (verifyCrossTabOptInFence()) {
          try {
            if (langChoice) localStorage.setItem(LANG_KEY, langChoice);
            else localStorage.removeItem(LANG_KEY);
          } catch {}
        }
        if (location.protocol !== 'file:') {
          try {
            const u = new URL(location.href);
            u.searchParams.delete('lang');
            history.replaceState(null, '', u);
          } catch {}
        }
        translateUi();
        render({ shouldPersist: false });
      };
    }

    // Preserve invalid drafts when changing selects/toggles; NEVER silently clamp monthsAttended on cohort switch (P1-01)!
    if (el('benefitModeIn')) {
      el('benefitModeIn').addEventListener('change', e => {
        clearHashErrorOnUserAction();
        state = { ...state, benefitMode: e.target.value };
        pushHistory('mode-change', 'mode-change');
        render({ shouldPersist: true });
      });
    }
    if (el('birthCohortIn')) {
      el('birthCohortIn').addEventListener('change', e => {
        clearHashErrorOnUserAction();
        state = { ...state, birthCohort: e.target.value };
        pushHistory('cohort-change', 'cohort-change');
        render({ shouldPersist: true });
      });
    }
    if (el('hasValidIseeIn')) {
      el('hasValidIseeIn').addEventListener('change', e => {
        clearHashErrorOnUserAction();
        state = { ...state, hasValidIsee: e.target.value };
        pushHistory('isee-flag-change', 'isee-flag-change');
        render({ shouldPersist: true });
      });
    }

    function wireNumberInput(inputId, draftKey, stateKey, parseFn, formatFn) {
      const inp = el(inputId);
      if (!inp) return;
      inp.addEventListener('input', () => {
        clearHashErrorOnUserAction();
        clearCopyFallback();
        const raw = inp.value;
        const parsed = parseFn(raw);
        if (parsed === null) {
          drafts[draftKey] = raw;
          render({ shouldPersist: false });
        } else {
          delete drafts[draftKey];
          state = { ...state, [stateKey]: parsed };
          pushHistory(`edit-${stateKey}`, `edit-${stateKey}`);
          render({ shouldPersist: true });
        }
      });
      inp.addEventListener('blur', () => {
        if (!Object.prototype.hasOwnProperty.call(drafts, draftKey)) {
          inp.value = formatFn(state[stateKey]);
        }
      });
    }

    wireNumberInput('iseeIn', 'iseeMinorenniEur', 'iseeMinorenniCents',
      raw => parseEurCentsStrict(raw, { min: 0, max: MAX_ISEE_CENTS }),
      formatCentsForInput);
    wireNumberInput('monthlyFeeIn', 'monthlyFeeEur', 'monthlyFeeCents',
      raw => parseEurCentsStrict(raw, { min: 0, max: MAX_MONTHLY_FEE_CENTS }),
      formatCentsForInput);
    wireNumberInput('monthsAttendedIn', 'monthsAttended', 'monthsAttended',
      raw => parseIntStrict(raw, { min: 1, max: MAX_MONTHS_POST2024 }),
      v => String(v));

    for (const [presetKey, btnId] of PRESET_BTN_MAP) {
      const btn = el(btnId);
      if (!btn) continue;
      btn.onclick = () => {
        clearHashErrorOnUserAction();
        clearCopyFallback();
        drafts = {};
        state = { ...SCENARIO_PRESETS[presetKey] };
        syncTextInputsDom({ force: true });
        pushHistory(`preset-${presetKey}`);
        render({ shouldPersist: true });
      };
    }

    if (el('undoStepBtn')) el('undoStepBtn').onclick = () => restoreHistoryEntry(historyStack.undo());
    if (el('redoStepBtn')) el('redoStepBtn').onclick = () => restoreHistoryEntry(historyStack.redo());

    if (el('resetBtn')) {
      el('resetBtn').onclick = () => {
        resetUndoSnapshot = { state: { ...state }, drafts: { ...drafts } };
        clearHashErrorOnUserAction();
        clearCopyFallback();
        state = { ...DEFAULT_STATE };
        drafts = {};
        syncTextInputsDom({ force: true });
        pushHistory('reset');
        render({ shouldPersist: true });
        const t = getMsg();
        showToast(t.resetDone, {
          durationMs: 4200,
          onUndo: () => {
            if (!resetUndoSnapshot) return;
            const snap = resetUndoSnapshot;
            resetUndoSnapshot = null;
            state = { ...snap.state };
            drafts = { ...snap.drafts };
            syncTextInputsDom({ force: true });
            pushHistory('undo-reset');
            render({ shouldPersist: Object.keys(drafts).length === 0 });
          }
        });
      };
    }

    if (el('errorReset')) {
      el('errorReset').onclick = () => {
        if (el('errorBanner')) el('errorBanner').hidden = true;
        if (el('resetBtn')) el('resetBtn').click();
      };
    }

    if (el('recoverStorageBtn')) {
      el('recoverStorageBtn').onclick = () => {
        storageOptIn = false;
        optInGen = null;
        storageCorrupt = false;
        clearAllSavedStorage();
        state = { ...DEFAULT_STATE };
        drafts = {};
        historyStack.clear({ state: { ...state }, drafts: {} });
        syncTextInputsDom({ force: true });
        render({ shouldPersist: false });
        showToast(getMsg().saveLocalDisabled);
      };
    }

    if (el('saveLocalBtn')) {
      el('saveLocalBtn').onclick = () => {
        storageOptIn = !storageOptIn;
        storageCorrupt = false;
        el('saveLocalBtn').setAttribute('aria-pressed', String(storageOptIn));
        if (storageOptIn) {
          optInGen = `${Date.now()}-${Math.random().toString(36).slice(2, 10)}`;
          try {
            localStorage.setItem(OPTIN_KEY, '1');
            localStorage.setItem(OPTIN_GEN_KEY, optInGen);
          } catch {}
          persistIfOptIn();
          showToast(getMsg().saveLocalEnabled);
        } else {
          optInGen = null;
          clearAllSavedStorage();
          showToast(getMsg().saveLocalDisabled);
        }
      };
    }

    if (el('shareIncludeScenarioBtn')) {
      el('shareIncludeScenarioBtn').onclick = () => {
        includePrivateScenario = !includePrivateScenario;
        el('shareIncludeScenarioBtn').setAttribute('aria-pressed', String(includePrivateScenario));
        clearCopyFallback();
      };
    }

    // Clean Share button: NO scenario summary or # hash unless #shareIncludeScenarioBtn is ON + AbortError handling!
    if (el('shareBtn')) {
      el('shareBtn').onclick = async () => {
        if (!lastValidResult) return;
        const t = getMsg();
        const isHttp = /^https?:$/.test(location.protocol);
        const baseUrl = isHttp ? location.origin + location.pathname : '';
        const title = document.title;

        let text;
        let url;
        let copiedMsg;
        if (!includePrivateScenario) {
          text = t.sharePublicText;
          url = baseUrl;
          copiedMsg = t.shareCopied;
        } else {
          text = `${buildSummaryText(lastValidResult)}\n${t.disclaimerShort}`;
          url = isHttp ? baseUrl + encodeScenarioHash(state) : '';
          copiedMsg = url ? t.copiedSuccess : t.copied;
        }

        if (typeof navigator.share === 'function') {
          try {
            await navigator.share(url ? { title, text, url } : { title, text });
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
        }
        const copyPayload = url ? `${text}\n${url}` : text;
        const ok = await copyWithFallback(copyPayload);
        showToast(ok ? copiedMsg : t.copyManualHint);
      };
    }

    // Dialog app-link share button (always clean link only)
    if (el('share')) {
      el('share').onclick = async () => {
        const t = getMsg();
        const url = /^https?:$/.test(location.protocol) ? location.origin + location.pathname : '';
        const title = document.title;
        if (typeof navigator.share === 'function') {
          try {
            await navigator.share(url ? { title, text: t.sharePublicText, url } : { title, text: t.sharePublicText });
            return;
          } catch (err) {
            if (err && err.name === 'AbortError') return;
          }
        }
        const ok = await copyWithFallback(url ? `${title} — ${url}` : title);
        showToast(ok ? t.shareCopied : t.shareFailed);
      };
    }

    if (el('copySummary')) {
      el('copySummary').onclick = async () => {
        if (!lastValidResult) return;
        const t = getMsg();
        const isHttp = /^https?:$/.test(location.protocol);
        const baseUrl = isHttp ? location.origin + location.pathname : '';
        const summary = `${buildSummaryText(lastValidResult)}\n${t.disclaimerShort}`;
        const shareUrl = isHttp && includePrivateScenario ? baseUrl + encodeScenarioHash(state) : '';
        const copyText = shareUrl ? `${summary}\n${shareUrl}` : summary;
        const ok = await copyWithFallback(copyText);
        showToast(ok ? (shareUrl ? t.copiedSuccess : t.copied) : t.copyManualHint);
      };
    }

    if (el('closeCopyFallbackBtn')) {
      el('closeCopyFallbackBtn').onclick = clearCopyFallback;
    }

    if (el('exportCsvBtn')) {
      el('exportCsvBtn').onclick = () => {
        if (!lastValidResult) return;
        const res = lastValidResult;
        const t = getMsg();
        const rows = [
          [{ kind: 'text', value: t.csvColItem }, { kind: 'text', value: t.csvColValue }, { kind: 'text', value: t.csvColUnit }],
          [{ kind: 'text', value: 'Rule Set' }, { kind: 'text', value: res.ruleSetId }, { kind: 'text', value: 'code' }],
          [{ kind: 'text', value: 'Benefit Mode' }, { kind: 'text', value: res.benefitMode }, { kind: 'text', value: 'mode' }],
          [{ kind: 'text', value: 'Birth Cohort' }, { kind: 'text', value: res.birthCohort }, { kind: 'text', value: 'cohort' }],
          [{ kind: 'text', value: 'Tier Code' }, { kind: 'text', value: res.tierCode }, { kind: 'text', value: 'tier' }],
          [{ kind: 'text', value: 'Nominal Annual Cap' }, { kind: 'validated-number', minor: BigInt(res.nominalAnnualCapCents), digits: 2 }, { kind: 'text', value: 'EUR/yr' }],
          [{ kind: 'text', value: '2026 Claimable Max Cap' }, { kind: 'validated-number', minor: BigInt(res.claimableMaxCapCents), digits: 2 }, { kind: 'text', value: 'EUR/yr' }]
        ];
        if (res.benefitMode === 'supporto_domiciliare') {
          rows.push([{ kind: 'text', value: 'Single Lump Sum Grant' }, { kind: 'validated-number', minor: BigInt(res.annualReimbursementCents), digits: 2 }, { kind: 'text', value: 'EUR/yr' }]);
        } else {
          rows.push(
            [{ kind: 'text', value: 'Months Attended' }, { kind: 'validated-number', minor: BigInt(res.validatedMonthsAttended), digits: 0 }, { kind: 'text', value: 'months' }],
            [{ kind: 'text', value: 'Monthly Reimbursement (Months 1-10)' }, { kind: 'validated-number', minor: BigInt(res.monthlyReimbursementCents), digits: 2 }, { kind: 'text', value: 'EUR/mo' }],
            [{ kind: 'text', value: '11th Balancing Installment' }, { kind: 'validated-number', minor: BigInt(res.eleventhReimbCents), digits: 2 }, { kind: 'text', value: 'EUR' }],
            [{ kind: 'text', value: 'Annual INPS Reimbursement' }, { kind: 'validated-number', minor: BigInt(res.annualReimbursementCents), digits: 2 }, { kind: 'text', value: 'EUR/yr' }],
            [{ kind: 'text', value: 'Eligible Annual Nursery Fees' }, { kind: 'validated-number', minor: BigInt(res.totalAnnualFeesCents), digits: 2 }, { kind: 'text', value: 'EUR/yr' }],
            [{ kind: 'text', value: 'Net Annual Family Cost' }, { kind: 'validated-number', minor: BigInt(res.netAnnualCostCents), digits: 2 }, { kind: 'text', value: 'EUR/yr' }]
          );
        }
        const csv = CK.serializeCsvWithBom(rows);
        const blob = new Blob([csv], { type: 'text/csv;charset=utf-8' });
        const url = URL.createObjectURL(blob);
        const a = document.createElement('a');
        a.href = url;
        a.download = `it-bonus-nido-${res.ruleSetId}.csv`;
        document.body.append(a);
        a.click();
        a.remove();
        setTimeout(() => { try { URL.revokeObjectURL(url); } catch {} }, 0);
      };
    }

    if (el('printBtn')) {
      el('printBtn').onclick = () => {
        if (!lastValidResult) return;
        window.print();
      };
    }

    // Mobile tabs
    const grid = document.querySelector('.workbench-grid');
    for (const btn of document.querySelectorAll('.tab-btn')) {
      btn.addEventListener('click', () => {
        const tab = btn.dataset.tab;
        if (grid) grid.dataset.activeTab = tab;
        for (const b of document.querySelectorAll('.tab-btn')) {
          b.classList.toggle('is-active', b === btn);
        }
      });
    }

    // Empty-# recovery & hashchange support (R266) + P1-04 history reset on external hash load
    window.addEventListener('hashchange', () => {
      const status = parseScenarioHashStatus(location.hash);
      if (status.status === 'empty') {
        activeHashError = null;
        render({ shouldPersist: false });
      } else if (status.status === 'invalid') {
        activeHashError = status.reason || 'invalid-hash';
        render({ shouldPersist: false });
      } else if (status.status === 'valid') {
        activeHashError = null;
        drafts = {};
        state = { ...status.state };
        historyStack.clear({ state: { ...state }, drafts: {} });
        syncTextInputsDom({ force: true });
        render({ shouldPersist: false });
      }
    });

    // Cross-tab opt-out synchronization (P0-01)
    window.addEventListener('storage', e => {
      if (!e || e.key === null || e.key === OPTIN_KEY || e.key === OPTIN_GEN_KEY) {
        verifyCrossTabOptInFence();
      }
    });

    window.addEventListener('languagechange', () => {
      if (!langChoice) {
        translateUi();
        render({ shouldPersist: false });
      }
    });
  }

  translateUi();
  wireEvents();
  syncTextInputsDom({ force: true });
  render({ shouldPersist: false });

  globalThis.webAppCanReload = () => Object.keys(drafts).length === 0;
}

if (isNodeCjs) {
  module.exports = calcMod;
}
})();
