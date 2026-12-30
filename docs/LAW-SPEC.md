# LAW-SPEC — `it-bonus-nido` (`Italy` `2026`)

> **Truth-First Constitution (R274 r3 #3431 生效)**：
> 1. **沒有經過查核的真實知識規格，不開發。**（寫任何 `descriptor.json`、`calc.js`、`app.js` 或 Oracle 之前，必須先完成本文件並通過 R0 獨立雙核。）
> 2. **沒有確認真實依據的變動，不修改既有計算規則。**（凡例行巡檢或外界回報異動，必先走「變更核實閘門」確認是否為已生效修法；只要確認本文件不合現況，即使舊自動化測試全綠，App 也必須連動修改。）
> 3. **Oracle 必須獨立推導自一次官方法源**，禁止從 `descriptor.json` 或程式執行結果反推標準答案。

---

## 1. Metadata & Effective Window

- **App Slug**: `it-bonus-nido`
- **Primary Model / Region**: `M14` · `IT` (`timeZone`: `Europe/Rome`)
- **Active Law Window**: `2026-01-01` to `2026-12-31` (`reviewDue`: `2027-01-01`)
- **R0 Status**: `R0-VERIFIED`（獨立雙核通過 · Checked At: `2026-12-30`）
- **Rule pin**: `IT-INPS-BONUS-NIDO-2026.v1` — covers statutory 2026 INPS *Bonus asilo nido e forme di supporto presso la propria abitazione* (L. 232/2016 art. 1 c. 355, as amended by L. 207/2024 art. 1 cc. 209–211, D.L. 95/2025 art. 6-bis conv. L. 118/2025, L. 199/2025, INPS Circolare n. 29/2026 & Messaggio n. 1136/2026). Applies strictly to calendar year `2026` (`2026-01-01` to `2026-12-31`). Excludes children born `≤ 2022-12-31` (turned 3 before 2026), regional/municipal top-up nursery subsidies (*Nidi Gratis*, regional vouchers), IRPEF tax-deduction interactions (mutually exclusive with Bonus Nido), and pre-2025 sibling-under-10 rules. Calculator refuses out-of-window years (`!= 2026`), `monthsAttended > 8` for the `2023` birth cohort in `asilo_nido` mode, and invalid inputs.
- **Review**: Verified against Italian primary statutory texts (`normattiva.it`) and INPS official 2026 Circolare n. 29/2026 PDF & service schedule (`inps.it`); independent dual-check passed on `2026-12-30` (P0/P1 findings integrated prior to coding). Product-level modeling conveniences (uniform monthly fee and constant ISEE status across the year) are explicitly separated from statutory per-receipt reimbursement rules.

---

## 2. Official Primary Sources（一次官方法源）

| # | Authority / Statute / Gazette | Effective Window | Status | Official URL |
|---|---|---|---|---|
| S1 | Legge 11 dicembre 2016, n. 232, art. 1, comma 355 (*Istituzione del buono asilo nido e supporto domiciliare*, as amended by L. 160/2019 & L. 213/2023) | `2017-01-01` – `2026-12-31` | `in-force` | `https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:2016-12-11;232` |
| S2 | Legge 30 dicembre 2024, n. 207 (*Legge di Bilancio 2025*), art. 1, commi 209–211 (*Abolizione requisito secondo figlio < 10 anni per nati dal 2024; esclusione Assegno Unico dal calcolo ISEE*) | `2025-01-01` – `2026-12-31` | `in-force` | `https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:2024-12-30;207` |
| S3 | Decreto-Legge 30 giugno 2025, n. 95, art. 6-bis (conv. L. 8 agosto 2025, n. 118) (*Estensione a micronidi, sezioni primavera e servizi educativi D.Lgs. 65/2017; domanda pluriennale dal 2026*) | `2026-01-01` – `2026-12-31` | `in-force` | `https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:decreto.legge:2025-06-30;95` |
| S4 | Legge 30 dicembre 2025, n. 199 (*Legge di Bilancio 2026*), art. 1, comma 208 (*Disciplina ISEE prestazioni familiari 2026; esclusione AUU già introdotta da L. 207/2024 art. 1 c. 209*) | `2026-01-01` – `2026-12-31` | `in-force` | `https://www.normattiva.it/uri-res/N2Ls?urn:nir:stato:legge:2025-12-30;199` |
| S5 | INPS — Circolare n. 29 del 27 marzo 2026 (direct PDF) & Messaggio n. 1136/2026 (*Istruzioni operative Bonus Asilo Nido 2026, ripartizione 11 rate mensili, limite 8 mensilità gen–ago 2026 per nati 2023, domanda pluriennale e ISEE neutralizzato*) | `2026-01-01` – `2026-12-31` | `in-force` | `https://www.inps.it/content/dam/inps-site/it/scorporati/circolari-e-messaggi/2026/03/Circolare_15207/Allegati/16651_Circolare-numero-29-del-27-03-2026.pdf` |
| S6 | INPS — Scheda prestazione ufficiale *Bonus asilo nido e forme di supporto presso la propria abitazione* | `2026-01-01` – `2026-12-31` | `in-force` | `https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione-51105.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione.html` |

---

## 3. Statutory Parameters, Tables & Calculation Semantics

### 3.1 Parameters & Thresholds

All thresholds refer to **ISEE Minorenni** (specifically *ISEE per specifiche prestazioni familiari e per l'inclusione*, **neutralized** by excluding *Assegno Unico e Universale (AUU)* divided by the household equivalence scale per L. 207/2024 art. 1 c. 209 and INPS Circolare n. 29/2026).

#### Table 1 — 2026 Statutory Tiers & Exact 11-Installment Schedule (INPS Circolare n. 29/2026)

| Tier ID | Child Birth Date Cohort | Valid ISEE Minorenni (AUU-neutralized) | Annual Max Cap | Months 1–10 Cap (`10` installments) | Month 11 Balancing Cap (`1` installment) | Exact Sum Check |
|---|---|---|---:|---:|---:|---:|
| `POST2024_LOW` | Born `≥ 2024-01-01` | `≤ €40,000.00` | `€3,600.00` | `€327.27` | `€327.30` | `10 × 327.27 + 327.30 = €3,600.00` |
| `POST2024_BASE` | Born `≥ 2024-01-01` | `> €40,000.00` or no valid / non-compliant ISEE | `€1,500.00` | `€136.37` | `€136.30` | `10 × 136.37 + 136.30 = €1,500.00` |
| `PRE2024_LOW` | Born `< 2024-01-01` (still `< 3` in 2026) | `≤ €25,000.99` | `€3,000.00` | `€272.73` | `€272.70` | `10 × 272.73 + 272.70 = €3,000.00` |
| `PRE2024_MID` | Born `< 2024-01-01` (still `< 3` in 2026) | `> €25,000.99` to `≤ €40,000.00` (INPS: `€25,001 – €40,000`) | `€2,500.00` | `€227.27` | `€227.30` | `10 × 227.27 + 227.30 = €2,500.00` |
| `PRE2024_BASE` | Born `< 2024-01-01` (still `< 3` in 2026) | `> €40,000.00` or no valid / non-compliant ISEE | `€1,500.00` | `€136.37` | `€136.30` | `10 × 136.37 + 136.30 = €1,500.00` |

- **No older-sibling requirement (2025–2026)**: L. 207/2024 abolished the L. 213/2023 condition requiring an older sibling under age 10 for the `€3,600.00` tier. Every eligible child born on or after `2024-01-01` with valid ISEE Minorenni `≤ €40,000.00` qualifies for `€3,600.00/year`, including firstborn/only children.
- **Maximum reimbursable months per calendar year**:
  - **Born `≥ 2024-01-01` (`2024–2026` cohort)**: up to **`11` months** (`1 ≤ M ≤ 11`) per calendar year.
  - **Born `< 2024-01-01` (`2023` cohort — turning 3 in 2026, INPS Circolare n. 29/2026 §5)**: eligible **only through August 2026** (January–August 2026 = **at most `8` months**, `1 ≤ M ≤ 8`). Consequently, the **claimable 2026 maximum** for the `2023` cohort in `asilo_nido` mode is strictly capped at `8` standard installments: **`€2,181.84`** (`8 × €272.73`, nominal annual tier €3,000), **`€1,818.16`** (`8 × €227.27`, nominal annual tier €2,500), or **`€1,090.96`** (`8 × €136.37`, nominal annual tier €1,500). Requests with `M > 8` for the `2023` cohort MUST be rejected (`invalid` / out of statutory eligibility window). Children born `≤ 2022-12-31` are excluded (already turned 3 before 2026).
- **Multi-year application (`domanda pluriennale`)**: Effective `2026-01-01` (D.L. 95/2025 art. 6-bis; INPS Circolare n. 29/2026), an accepted application remains valid through **August of the calendar year in which the child turns 3** (annual booking of months and upload of payment receipts still required; receipts for 2026 months due by `2027-04-30`).

### 3.2 Formula, Calculation Order & Statutory Rounding

1. **Tier Resolution**:
   - If `hasValidIsee === false` (no ISEE, expired DSU, or ISEE with *omissioni/difformità*), assign base tier (`€1,500.00/year`: `standardCap = 136.37`, `balancingCap = 136.30`).
   - Otherwise, branch on `birthCohort`:
     - `born_2024_or_later` (`birthDate ≥ 2024-01-01`): `isee <= 40000.00` → `POST2024_LOW` (`3600.00`, `327.27`, `327.30`); else `POST2024_BASE` (`1500.00`, `136.37`, `136.30`).
     - `born_before_2024` (`birthDate < 2024-01-01`): `isee <= 25000.99` → `PRE2024_LOW` (`3000.00`, `272.73`, `272.70`); `isee <= 40000.00` → `PRE2024_MID` (`2500.00`, `227.27`, `227.30`); else `PRE2024_BASE` (`1500.00`, `136.37`, `136.30`).
2. **Mode A — Nursery Attendance Reimbursement (`asilo_nido`, *rimborso a piè di lista*)**:
   - Let `maxMonths = (birthCohort === 'born_before_2024') ? 8 : 11`.
   - Let `M` be billable attended months (`integer`, `1 ≤ M ≤ maxMonths`; reject `M > 8` when `birthCohort === 'born_before_2024'` per INPS Circolare n. 29/2026 §5) and `F` be the eligible monthly receipt paid (`F ≥ 0`, EUR rounded to 2 decimals via `HALF_UP`).
   - For each month `i = 1..M`:
     - `cap_i = (i <= 10) ? standardCap : balancingCap`
     - `reimb_i = roundHalfUp(min(F, cap_i), 2)` — reimbursement **never exceeds** the actual eligible receipt paid for that month, nor that month's installment cap.
   - `claimableMaxCap = (birthCohort === 'born_before_2024') ? roundHalfUp(8 * standardCap, 2) : annualCap` (distinguishes the nominal full-year tier cap from the actual 2026 claimable ceiling for the 2023 cohort).
   - `annualReimbursement = roundHalfUp(sum_{i=1..M} reimb_i, 2)`
   - `annualEligibleFees = roundHalfUp(M * F, 2)`
   - `netAnnualCost = roundHalfUp(annualEligibleFees - annualReimbursement, 2)`
   - `unusedClaimableAllowance = roundHalfUp(claimableMaxCap - annualReimbursement, 2)`
   - `effectiveCoverageRate = (annualEligibleFees > 0) ? (annualReimbursement / annualEligibleFees) : 0`
3. **Mode B — Home-Care Support (`supporto_domiciliare`, severe chronic pathology under age 3 — INPS Circolare n. 29/2026 §3, §4, §5.2)**:
   - Requires the child to be **under age 3 at the time of application** and supported by an annual pediatrician certificate (*attestazione pediatra di libera scelta*) certifying inability to attend nursery for the **entire calendar year**.
   - Paid by INPS in a **single lump sum (`unica soluzione`)** equal to the full `annualCap` for the applicable birth-cohort & ISEE tier (`€3,600.00`, `€3,000.00`, `€2,500.00`, or `€1,500.00`). Per INPS Circolare n. 29/2026 §4, if no valid ISEE Minorenni is present at the time of entitlement/payment, the base `€1,500.00` tier applies; submitting a valid ISEE later applies the higher tier **prospectively** from the date of ISEE validity (not as retroactive back-pay for prior installments), and the applicant parent must be included in the child's ISEE nucleus. This calculator models a single constant ISEE status for the reference year.
   - Monthly installment splitting and nursery fee capping do **not** apply.
   - **Calendar-year mutual exclusion (§3, §5.2)**: `asilo_nido` and `supporto_domiciliare` are **strictly mutually exclusive per child per calendar year** — claiming even 1 month of nursery reimbursement precludes the home-care lump sum for that entire calendar year (and vice versa).
4. **Statutory Rules vs Product Assumptions**:
   - **Statutory**: Exact 10 + 1 installment caps (`327.27/327.30`, `272.73/272.70`, `227.27/227.30`, `136.37/136.30`), 8-month Jan–Aug 2026 statutory limit for the 2023 birth cohort (`€2,181.84` / `€1,818.16` / `€1,090.96`), receipt-capped reimbursement per month (`min(F, cap_i)`), AUU-neutralized ISEE Minorenni thresholds, single lump sum & calendar-year mutual exclusion for *supporto domiciliare*.
   - **Product assumption**: The quick estimator models a **constant ISEE status** across the entire 2026 calendar year (rather than mid-year ISEE updates/retroactive adjustments) and a **uniform representative `eligibleMonthlyFee`** across `M` attended months (while noting that INPS evaluates each month's uploaded receipt individually).

### 3.3 Eligibility, Exceptions & Exclusions

- **Applicant requirements**: Parent (or adoptive/foster parent) residing in Italy, Italian/EU citizen or non-EU citizen with qualifying residence permit, included in the child's ISEE Minorenni nucleus (for ISEE-based tiers above `€1,500.00`, per INPS Circ. 29/2026 §4), who **actually pays** the nursery fee (for *asilo nido*) or cohabits with the child in the same municipality (for *supporto domiciliare*).
- **Eligible facilities (D.L. 95/2025 art. 6-bis & D.Lgs. 65/2017)**: Public and authorized private *asili nido*, *micronidi* (3–36 months), *sezioni primavera* (24–36 months), and regionally authorized *spazi gioco* (12–36 months) and *servizi educativi in contesto domiciliare*.
- **Eligible receipt items**: Monthly attendance fee (*retta mensile*), monthly meal charge (*pasti / mensa*) tied to the attended month, **reduced-rate VAT (*IVA agevolata*)** where applicable to qualifying social-cooperative/educational entities, and the `€2.00` stamp duty (*imposta di bollo*) on the invoice/receipt if borne by the parent. Payments must be **traceable** (bank transfer, POS/card, PagoPA, etc.).
- **Excluded expenses & facilities**: Registration/enrollment fees (*spese di iscrizione*), ordinary/general VAT (*IVA ordinaria*) where excluded, *pre-scuola* and *post-scuola*, recreational playrooms (*ludoteche*), summer camps (*centri estivi*), and *centri per bambini e famiglie* requiring an accompanying adult. Children born `≤ 2022-12-31` are ineligible for 2026.
- **Incompatibilities & no double-dipping**: Cannot be combined with the 19% IRPEF nursery-fee tax deduction (art. 2 c. 6 L. 203/2008) for the same fees, nor double-dipped with other public nursery subsidies covering the exact same fee portion (total combined reimbursement cannot exceed actual out-of-pocket expenditure). `asilo_nido` and `supporto_domiciliare` are **mutually exclusive per child for the entire calendar year** (INPS Circolare n. 29/2026 §3, §5.2).

---

## 4. Independent Ground-Truth Spot Checks（3–5 筆獨立手算官方算例）

> Derived directly from Section 2–3 primary statutory text (L. 207/2024, D.L. 95/2025, INPS Circolare n. 29/2026) BEFORE coding:

1. **Case 1 (Default / Representative — Born 2024, ISEE €35,000, Full Fee €450/mo × 11m)**: `mode = asilo_nido`, `birthCohort = born_2024_or_later`, `hasValidIsee = true`, `iseeMinorenni = €35,000.00`, `eligibleMonthlyFee = €450.00`, `monthsAttended = 11` → Tier `POST2024_LOW` (`€3,600.00/yr`; 10 × `€327.27` + 1 × `€327.30`); `10 × min(450.00, 327.27) + 1 × min(450.00, 327.30) = €3,272.70 + €327.30` = **`€3,600.00`** annual reimbursement (`€4,950.00` total fees, **`€1,350.00`** net annual cost).
2. **Case 2 (Receipt Cap — Born 2024, ISEE €35,000, Low Fee €250/mo × 11m)**: `mode = asilo_nido`, `birthCohort = born_2024_or_later`, `hasValidIsee = true`, `iseeMinorenni = €35,000.00`, `eligibleMonthlyFee = €250.00`, `monthsAttended = 11` → Tier `POST2024_LOW` (caps `€327.27` / `€327.30`); capped at actual paid receipt every month: `10 × min(250.00, 327.27) + 1 × min(250.00, 327.30) = €2,500.00 + €250.00` = **`€2,750.00`** annual reimbursement (`€850.00` unused cap, **`€0.00`** net annual cost).
3. **Case 3 (High ISEE Cliff — Born 2024, ISEE €45,000, Fee €450/mo × 11m)**: `mode = asilo_nido`, `birthCohort = born_2024_or_later`, `hasValidIsee = true`, `iseeMinorenni = €45,000.00` (`> €40,000.00`), `eligibleMonthlyFee = €450.00`, `monthsAttended = 11` → Tier `POST2024_BASE` (`€1,500.00/yr`; 10 × `€136.37` + 1 × `€136.30`); `10 × min(450.00, 136.37) + 1 × min(450.00, 136.30) = €1,363.70 + €136.30` = **`€1,500.00`** annual reimbursement (`€4,950.00` total fees, **`€3,450.00`** net annual cost).
4. **Case 4 (Pre-2024 Cohort Mid-Tier — Born 2023, ISEE €30,000, Fee €400/mo × 8m Jan–Aug 2026)**: `mode = asilo_nido`, `birthCohort = born_before_2024`, `hasValidIsee = true`, `iseeMinorenni = €30,000.00` (`€25,001 – €40,000`), `eligibleMonthlyFee = €400.00`, `monthsAttended = 8` (statutory max for 2023 cohort in 2026 per INPS Circolare n. 29/2026 §5) → Tier `PRE2024_MID` (nominal annual cap `€2,500.00/yr`, 2026 claimable max `8 × €227.27 = €1,818.16`); `8 × min(400.00, 227.27)` = **`€1,818.16`** 2026 reimbursement (`€3,200.00` total fees for 8m, **`€1,381.84`** net cost; `monthsAttended > 8` rejected).
5. **Case 5 (Pre-2024 Cohort Low-ISEE Tier — Born 2023, ISEE €20,000, Fee €400/mo × 8m Jan–Aug 2026)**: `mode = asilo_nido`, `birthCohort = born_before_2024`, `hasValidIsee = true`, `iseeMinorenni = €20,000.00` (`≤ €25,000.99`), `eligibleMonthlyFee = €400.00`, `monthsAttended = 8` (statutory max for 2023 cohort in 2026) → Tier `PRE2024_LOW` (nominal annual cap `€3,000.00/yr`, 2026 claimable max `8 × €272.73 = €2,181.84`); `8 × min(400.00, 272.73)` = **`€2,181.84`** 2026 reimbursement (`€3,200.00` total fees for 8m, **`€1,018.16`** net cost; under `supporto_domiciliare` full-year lump sum when child is `< 3` at application and no nursery bonus is claimed in 2026: **`€3,000.00`**).

---

## 5. Uncertainties & Open Questions
- None.

---

## 6. Change Verification Gate Log（既有 App 變更核實紀錄）

| Date | Reported Change | Classification | Primary Evidence | Action Taken |
|---|---|---|---|---|
| `2026-12-30` | Initial 2026 R0 baseline (L. 207/2024, D.L. 95/2025 conv. L. 118/2025, L. 199/2025, INPS Circolare n. 29/2026) | `verified-enacted-in-force` | S1–S6 | R0 dual-verified (P0/P1 findings integrated: 2023 cohort 8m cap, calendar-year mutual exclusion, direct INPS PDF); cleared for build |

> Allowed classifications: `verified-enacted-in-force`（更新規格→Oracle→程式）｜`enacted-future-scheduled`（建未來版本規則集，不動現行）｜`draft-or-announcement`（僅追蹤，不改現行）｜`misread-or-false-alarm`（記誤判原因，維持原程式）｜`implementation-bug`（依已確認規格修程式）｜`insufficient-evidence`（暫緩變更，交叉查核）。
