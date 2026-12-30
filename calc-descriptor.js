'use strict';
// Auto-generated calculator-kit descriptor payload for classic script & CommonJS adapters.
(function (root) {
  const descriptor = Object.freeze({
  "schemaVersion": "1.0.0",
  "id": "it-bonus-nido",
  "revision": "1.1.0",
  "mode": "production",
  "templates": [
    "A",
    "D",
    "E"
  ],
  "crossPeriodPolicy": "eventDate",
  "LAW_META": {
    "region": "IT",
    "jurisdiction": "IT-National",
    "taxYear": 2026,
    "effectiveFrom": "2026-01-01",
    "effectiveTo": "2026-12-31",
    "reviewDue": "2027-01-01",
    "authority": "INPS — Circolare n. 29 del 27 marzo 2026 & Messaggio n. 1136/2026; L. 232/2016 art. 1 c. 355; L. 207/2024 art. 1 cc. 209–211; D.L. 95/2025 art. 6-bis (conv. L. 118/2025); L. 199/2025",
    "officialUrl": "https://www.inps.it/it/it/dettaglio-scheda.it.schede-servizio-strumento.schede-servizi.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione-51105.bonus-asilo-nido-e-forme-di-supporto-presso-la-propria-abitazione.html",
    "checkedAt": "2026-12-30",
    "timeZone": "Europe/Rome",
    "sources": [
      "Legge 11 dicembre 2016, n. 232, art. 1, comma 355 (istituzione buono asilo nido e supporto domiciliare).",
      "Legge 30 dicembre 2024, n. 207 (Legge di Bilancio 2025), art. 1, commi 209–211 (abolizione requisito secondo figlio < 10 anni per nati dal 1° gennaio 2024; esclusione Assegno Unico dall'ISEE).",
      "Decreto-Legge 30 giugno 2025, n. 95, art. 6-bis (conv. L. 8 agosto 2025, n. 118): inclusione micronidi, sezioni primavera e servizi educativi D.Lgs. 65/2017; domanda pluriennale dal 2026.",
      "Legge 30 dicembre 2025, n. 199 (Legge di Bilancio 2026): conferma soglie e neutralizzazione AUU nell'ISEE per specifiche prestazioni familiari.",
      "INPS Circolare n. 29 del 27 marzo 2026 (PDF ufficiale) & Messaggio n. 1136/2026: 10 rate + 1 conguaglio (€327,27/€327,30; €272,73/€272,70; €227,27/€227,30; €136,37/€136,30), limite 8 mensilità gen–ago 2026 per nati 2023, esclusività annuale con supporto domiciliare."
    ],
    "exclusions": [
      "Bambini nati fino al 31 dicembre 2022 (già compiuti 3 anni prima del 2026) esclusi dal Bonus Asilo Nido 2026.",
      "Escluse spese di iscrizione, pre-scuola, post-scuola, ludoteche ricreative, centri estivi, centri per bambini e famiglie con adulto accompagnatore, e IVA ordinaria non ammessa.",
      "Incompatibile con la detrazione IRPEF del 19% sulle medesime rette e con il doppio rimborso tramite altri contributi pubblici sulla stessa quota di spesa; asilo nido e supporto domiciliare sono mutuamente esclusivi per l'intero anno solare."
    ],
    "assumptions": [
      "Calcolo esatto in centesimi di euro con aritmetica BigInt (arrotondamento HALF_UP, zero errori in virgola mobile).",
      "La simulazione assume uno stato ISEE Minorenni (già depurato dall'Assegno Unico) costante per l'anno 2026 e una retta mensile ammissibile uniforme sui mesi selezionati (l'INPS liquida ogni mensilità sulla singola ricevuta caricata)."
    ]
  },
  "privacy": {
    "storage": "optIn",
    "share": "none",
    "shareFields": [],
    "allowSensitiveShare": false
  },
  "ruleSets": [
    {
      "id": "it-bonus-nido-2026",
      "from": "2026-01-01",
      "toExclusive": "2027-01-01",
      "paramsRef": "it2026"
    }
  ],
  "format": {
    "currency": "EUR",
    "moneyDigits": 2,
    "decimal": ".",
    "group": ",",
    "date": "YYYY-MM-DD",
    "rounding": "HALF_UP"
  },
  "inputs": [
    {
      "id": "benefitMode",
      "type": "enum",
      "options": [
        "asilo_nido",
        "supporto_domiciliare"
      ],
      "default": "asilo_nido",
      "privacy": "public",
      "required": true
    },
    {
      "id": "birthCohort",
      "type": "enum",
      "options": [
        "born_2024_or_later",
        "born_before_2024"
      ],
      "default": "born_2024_or_later",
      "privacy": "private",
      "required": true
    },
    {
      "id": "hasValidIsee",
      "type": "enum",
      "options": [
        "1",
        "0"
      ],
      "default": "1",
      "privacy": "private",
      "required": true
    },
    {
      "id": "iseeMinorenniEur",
      "type": "money",
      "min": "0",
      "max": "100000000",
      "default": "35000.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "monthlyFeeEur",
      "type": "money",
      "min": "0",
      "max": "500000",
      "default": "450.00",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    },
    {
      "id": "monthsAttended",
      "type": "integer",
      "min": "1",
      "max": "11",
      "default": "11",
      "allowGrouping": false,
      "privacy": "private",
      "required": true
    }
  ],
  "presets": [
    {
      "id": "post2024Max3600",
      "kind": "official",
      "values": {
        "benefitMode": "asilo_nido",
        "birthCohort": "born_2024_or_later",
        "hasValidIsee": "1",
        "iseeMinorenniEur": "35000.00",
        "monthlyFeeEur": "450.00",
        "monthsAttended": "11"
      }
    },
    {
      "id": "post2024LowFeeCap",
      "kind": "official",
      "values": {
        "benefitMode": "asilo_nido",
        "birthCohort": "born_2024_or_later",
        "hasValidIsee": "1",
        "iseeMinorenniEur": "35000.00",
        "monthlyFeeEur": "250.00",
        "monthsAttended": "11"
      }
    },
    {
      "id": "pre2024Cohort8m",
      "kind": "official",
      "values": {
        "benefitMode": "asilo_nido",
        "birthCohort": "born_before_2024",
        "hasValidIsee": "1",
        "iseeMinorenniEur": "20000.00",
        "monthlyFeeEur": "400.00",
        "monthsAttended": "8"
      }
    },
    {
      "id": "supportoDomiciliare",
      "kind": "official",
      "values": {
        "benefitMode": "supporto_domiciliare",
        "birthCohort": "born_2024_or_later",
        "hasValidIsee": "1",
        "iseeMinorenniEur": "35000.00",
        "monthlyFeeEur": "0.00",
        "monthsAttended": "11"
      }
    }
  ],
  "params": {
    "it2026": {
      "iseeLowThresholdCents": "2500099",
      "iseeMidThresholdCents": "4000000",
      "post2024LowAnnualCents": "360000",
      "post2024LowStdCents": "32727",
      "post2024LowBalCents": "32730",
      "pre2024LowAnnualCents": "300000",
      "pre2024LowStdCents": "27273",
      "pre2024LowBalCents": "27270",
      "pre2024MidAnnualCents": "250000",
      "pre2024MidStdCents": "22727",
      "pre2024MidBalCents": "22730",
      "baseAnnualCents": "150000",
      "baseStdCents": "13637",
      "baseBalCents": "13630",
      "maxMonthsPost2024": "11",
      "maxMonthsPre2024": "8",
      "standardInstallmentLimit": "10",
      "maxIseeCents": "100000000",
      "maxMonthlyFeeCents": "500000"
    }
  },
  "nodes": [
    {
      "id": "isSupporto",
      "op": "logic.eq",
      "args": [
        "$in.benefitMode",
        {
          "literal": "supporto_domiciliare"
        }
      ]
    },
    {
      "id": "isPost2024",
      "op": "logic.eq",
      "args": [
        "$in.birthCohort",
        {
          "literal": "born_2024_or_later"
        }
      ]
    },
    {
      "id": "iseeValidFlag",
      "op": "logic.eq",
      "args": [
        "$in.hasValidIsee",
        {
          "literal": "1"
        }
      ]
    },
    {
      "id": "iseeLte25k",
      "op": "logic.lte",
      "args": [
        "$in.iseeMinorenniEur",
        "$p.iseeLowThresholdCents"
      ]
    },
    {
      "id": "iseeLte40k",
      "op": "logic.lte",
      "args": [
        "$in.iseeMinorenniEur",
        "$p.iseeMidThresholdCents"
      ]
    },
    {
      "id": "isPost2024Low",
      "op": "logic.and",
      "args": [
        "$n.isPost2024",
        "$n.iseeValidFlag",
        "$n.iseeLte40k"
      ]
    },
    {
      "id": "isPre2024",
      "op": "logic.not",
      "args": [
        "$n.isPost2024"
      ]
    },
    {
      "id": "isPre2024Low",
      "op": "logic.and",
      "args": [
        "$n.isPre2024",
        "$n.iseeValidFlag",
        "$n.iseeLte25k"
      ]
    },
    {
      "id": "iseeGt25k",
      "op": "logic.not",
      "args": [
        "$n.iseeLte25k"
      ]
    },
    {
      "id": "isPre2024Mid",
      "op": "logic.and",
      "args": [
        "$n.isPre2024",
        "$n.iseeValidFlag",
        "$n.iseeGt25k",
        "$n.iseeLte40k"
      ]
    },
    {
      "id": "tierCodePreMidOrBase",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Mid",
        {
          "literal": "PRE2024_MID"
        },
        {
          "literal": "PRE2024_BASE"
        }
      ]
    },
    {
      "id": "tierCodePre",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Low",
        {
          "literal": "PRE2024_LOW"
        },
        "$n.tierCodePreMidOrBase"
      ]
    },
    {
      "id": "tierCodePost",
      "op": "logic.if",
      "args": [
        "$n.isPost2024Low",
        {
          "literal": "POST2024_LOW"
        },
        {
          "literal": "POST2024_BASE"
        }
      ]
    },
    {
      "id": "tierCode",
      "op": "logic.if",
      "args": [
        "$n.isPost2024",
        "$n.tierCodePost",
        "$n.tierCodePre"
      ]
    },
    {
      "id": "nominalAnnualCapPreMidOrBase",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Mid",
        "$p.pre2024MidAnnualCents",
        "$p.baseAnnualCents"
      ]
    },
    {
      "id": "nominalAnnualCapPre",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Low",
        "$p.pre2024LowAnnualCents",
        "$n.nominalAnnualCapPreMidOrBase"
      ]
    },
    {
      "id": "nominalAnnualCapPost",
      "op": "logic.if",
      "args": [
        "$n.isPost2024Low",
        "$p.post2024LowAnnualCents",
        "$p.baseAnnualCents"
      ]
    },
    {
      "id": "nominalAnnualCapRawCents",
      "op": "logic.if",
      "args": [
        "$n.isPost2024",
        "$n.nominalAnnualCapPost",
        "$n.nominalAnnualCapPre"
      ]
    },
    {
      "id": "nominalAnnualCapCents",
      "op": "math.add",
      "args": [
        "$n.nominalAnnualCapRawCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "stdCapPreMidOrBase",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Mid",
        "$p.pre2024MidStdCents",
        "$p.baseStdCents"
      ]
    },
    {
      "id": "stdCapPre",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Low",
        "$p.pre2024LowStdCents",
        "$n.stdCapPreMidOrBase"
      ]
    },
    {
      "id": "stdCapPost",
      "op": "logic.if",
      "args": [
        "$n.isPost2024Low",
        "$p.post2024LowStdCents",
        "$p.baseStdCents"
      ]
    },
    {
      "id": "standardMonthlyCapRawCents",
      "op": "logic.if",
      "args": [
        "$n.isPost2024",
        "$n.stdCapPost",
        "$n.stdCapPre"
      ]
    },
    {
      "id": "standardMonthlyCapCents",
      "op": "math.add",
      "args": [
        "$n.standardMonthlyCapRawCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "balCapPreMidOrBase",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Mid",
        "$p.pre2024MidBalCents",
        "$p.baseBalCents"
      ]
    },
    {
      "id": "balCapPre",
      "op": "logic.if",
      "args": [
        "$n.isPre2024Low",
        "$p.pre2024LowBalCents",
        "$n.balCapPreMidOrBase"
      ]
    },
    {
      "id": "balCapPost",
      "op": "logic.if",
      "args": [
        "$n.isPost2024Low",
        "$p.post2024LowBalCents",
        "$p.baseBalCents"
      ]
    },
    {
      "id": "balancingMonthlyCapRawCents",
      "op": "logic.if",
      "args": [
        "$n.isPost2024",
        "$n.balCapPost",
        "$n.balCapPre"
      ]
    },
    {
      "id": "balancingMonthlyCapCents",
      "op": "math.add",
      "args": [
        "$n.balancingMonthlyCapRawCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "maxClaimableMonthsRaw",
      "op": "logic.if",
      "args": [
        "$n.isPost2024",
        "$p.maxMonthsPost2024",
        "$p.maxMonthsPre2024"
      ]
    },
    {
      "id": "maxClaimableMonths",
      "op": "math.add",
      "args": [
        "$n.maxClaimableMonthsRaw",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "monthsLteCohortMax",
      "op": "logic.lte",
      "args": [
        "$in.monthsAttended",
        "$n.maxClaimableMonths"
      ]
    },
    {
      "id": "monthsAllowedGuard",
      "op": "logic.or",
      "args": [
        "$n.isSupporto",
        "$n.monthsLteCohortMax"
      ]
    },
    {
      "id": "monthsGuardDenom",
      "op": "logic.if",
      "args": [
        "$n.monthsAllowedGuard",
        {
          "int": "1"
        },
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "validatedMonthsAttended",
      "op": "math.divRound",
      "errorField": "monthsAttended",
      "args": [
        "$in.monthsAttended",
        "$n.monthsGuardDenom"
      ]
    },
    {
      "id": "pre2024ClaimableMaxCents",
      "op": "math.mul",
      "args": [
        "$p.maxMonthsPre2024",
        "$n.standardMonthlyCapCents"
      ]
    },
    {
      "id": "nidoClaimableMaxCents",
      "op": "logic.if",
      "args": [
        "$n.isPost2024",
        "$n.nominalAnnualCapCents",
        "$n.pre2024ClaimableMaxCents"
      ]
    },
    {
      "id": "claimableMaxCapCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        "$n.nominalAnnualCapCents",
        "$n.nidoClaimableMaxCents"
      ]
    },
    {
      "id": "standardMonthsCount",
      "op": "math.min",
      "args": [
        "$n.validatedMonthsAttended",
        "$p.standardInstallmentLimit"
      ]
    },
    {
      "id": "hasEleventhMonth",
      "op": "logic.gt",
      "args": [
        "$n.validatedMonthsAttended",
        "$p.standardInstallmentLimit"
      ]
    },
    {
      "id": "stdMonthReimbCents",
      "op": "math.min",
      "args": [
        "$in.monthlyFeeEur",
        "$n.standardMonthlyCapCents"
      ]
    },
    {
      "id": "balMonthReimbCents",
      "op": "math.min",
      "args": [
        "$in.monthlyFeeEur",
        "$n.balancingMonthlyCapCents"
      ]
    },
    {
      "id": "stdSubtotalReimbCents",
      "op": "math.mul",
      "args": [
        "$n.standardMonthsCount",
        "$n.stdMonthReimbCents"
      ]
    },
    {
      "id": "nidoEleventhReimbCents",
      "op": "logic.if",
      "args": [
        "$n.hasEleventhMonth",
        "$n.balMonthReimbCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "eleventhReimbCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        {
          "minor": "0"
        },
        "$n.nidoEleventhReimbCents"
      ]
    },
    {
      "id": "nidoAnnualReimbCents",
      "op": "math.add",
      "args": [
        "$n.stdSubtotalReimbCents",
        "$n.nidoEleventhReimbCents"
      ]
    },
    {
      "id": "annualReimbursementCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        "$n.nominalAnnualCapCents",
        "$n.nidoAnnualReimbCents"
      ]
    },
    {
      "id": "nidoTotalFeesCents",
      "op": "math.mul",
      "args": [
        "$n.validatedMonthsAttended",
        "$in.monthlyFeeEur"
      ]
    },
    {
      "id": "totalAnnualFeesCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        {
          "minor": "0"
        },
        "$n.nidoTotalFeesCents"
      ]
    },
    {
      "id": "nidoNetCostCents",
      "op": "math.sub",
      "args": [
        "$n.nidoTotalFeesCents",
        "$n.nidoAnnualReimbCents"
      ]
    },
    {
      "id": "netAnnualCostCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        {
          "minor": "0"
        },
        "$n.nidoNetCostCents"
      ]
    },
    {
      "id": "unusedClaimableCapCents",
      "op": "math.sub",
      "args": [
        "$n.claimableMaxCapCents",
        "$n.annualReimbursementCents"
      ]
    },
    {
      "id": "feesPositive",
      "op": "logic.gt",
      "args": [
        "$n.totalAnnualFeesCents",
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "safeFeeDenom",
      "op": "logic.if",
      "args": [
        "$n.feesPositive",
        "$n.totalAnnualFeesCents",
        {
          "minor": "1"
        }
      ]
    },
    {
      "id": "rawCoverageBps",
      "op": "math.mulDivRound",
      "args": [
        "$n.annualReimbursementCents",
        {
          "int": "10000"
        },
        "$n.safeFeeDenom"
      ],
      "rounding": "HALF_UP"
    },
    {
      "id": "effectiveCoverageBps",
      "op": "logic.if",
      "args": [
        "$n.feesPositive",
        "$n.rawCoverageBps",
        {
          "int": "0"
        }
      ]
    },
    {
      "id": "monthlyReimbursementCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        {
          "minor": "0"
        },
        "$n.stdMonthReimbCents"
      ]
    },
    {
      "id": "monthlyNetCostCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        {
          "minor": "0"
        },
        {
          "minor": "0"
        }
      ]
    },
    {
      "id": "stdMonthNetCents",
      "op": "math.sub",
      "args": [
        "$in.monthlyFeeEur",
        "$n.stdMonthReimbCents"
      ]
    },
    {
      "id": "effectiveMonthlyNetCostCents",
      "op": "logic.if",
      "args": [
        "$n.isSupporto",
        {
          "minor": "0"
        },
        "$n.stdMonthNetCents"
      ]
    },
    {
      "id": "stdReceiptCappedFlag",
      "op": "logic.lt",
      "args": [
        "$in.monthlyFeeEur",
        "$n.standardMonthlyCapCents"
      ]
    },
    {
      "id": "balFeeLtCap",
      "op": "logic.lt",
      "args": [
        "$in.monthlyFeeEur",
        "$n.balancingMonthlyCapCents"
      ]
    },
    {
      "id": "balReceiptCappedFlag",
      "op": "logic.and",
      "args": [
        "$n.hasEleventhMonth",
        "$n.balFeeLtCap"
      ]
    },
    {
      "id": "anyReceiptCappedFlag",
      "op": "logic.or",
      "args": [
        "$n.stdReceiptCappedFlag",
        "$n.balReceiptCappedFlag"
      ]
    },
    {
      "id": "isNotSupporto",
      "op": "logic.not",
      "args": [
        "$n.isSupporto"
      ]
    },
    {
      "id": "isReceiptCapped",
      "op": "logic.and",
      "args": [
        "$n.isNotSupporto",
        "$n.anyReceiptCappedFlag",
        "$n.feesPositive"
      ]
    }
  ],
  "outputs": [
    {
      "id": "tierCode",
      "ref": "$n.tierCode",
      "type": "text",
      "role": "secondary",
      "required": true
    },
    {
      "id": "nominalAnnualCapCents",
      "ref": "$n.nominalAnnualCapCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "claimableMaxCapCents",
      "ref": "$n.claimableMaxCapCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "standardMonthlyCapCents",
      "ref": "$n.standardMonthlyCapCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "balancingMonthlyCapCents",
      "ref": "$n.balancingMonthlyCapCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "maxClaimableMonths",
      "ref": "$n.maxClaimableMonths",
      "type": "integer",
      "unit": "months",
      "role": "secondary",
      "required": true
    },
    {
      "id": "validatedMonthsAttended",
      "ref": "$n.validatedMonthsAttended",
      "type": "integer",
      "unit": "months",
      "role": "secondary",
      "required": true
    },
    {
      "id": "standardMonthsCount",
      "ref": "$n.standardMonthsCount",
      "type": "integer",
      "unit": "months",
      "role": "secondary",
      "required": true
    },
    {
      "id": "hasEleventhMonth",
      "ref": "$n.hasEleventhMonth",
      "type": "boolean",
      "role": "secondary",
      "required": true
    },
    {
      "id": "monthlyReimbursementCents",
      "ref": "$n.monthlyReimbursementCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "eleventhReimbCents",
      "ref": "$n.eleventhReimbCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "annualReimbursementCents",
      "ref": "$n.annualReimbursementCents",
      "type": "money",
      "role": "primary",
      "required": true
    },
    {
      "id": "totalAnnualFeesCents",
      "ref": "$n.totalAnnualFeesCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "netAnnualCostCents",
      "ref": "$n.netAnnualCostCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "effectiveMonthlyNetCostCents",
      "ref": "$n.effectiveMonthlyNetCostCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "unusedClaimableCapCents",
      "ref": "$n.unusedClaimableCapCents",
      "type": "money",
      "role": "secondary",
      "required": true
    },
    {
      "id": "effectiveCoverageBps",
      "ref": "$n.effectiveCoverageBps",
      "type": "integer",
      "unit": "bps",
      "role": "secondary",
      "required": true
    },
    {
      "id": "isReceiptCapped",
      "ref": "$n.isReceiptCapped",
      "type": "boolean",
      "role": "secondary",
      "required": true
    }
  ],
  "layout": {
    "blocks": [
      {
        "type": "header"
      },
      {
        "type": "quickInputs"
      },
      {
        "type": "kpi",
        "refs": [
          "annualReimbursementCents",
          "monthlyReimbursementCents",
          "netAnnualCostCents",
          "claimableMaxCapCents"
        ]
      },
      {
        "type": "compare"
      },
      {
        "type": "breakdown"
      },
      {
        "type": "actions"
      },
      {
        "type": "sources"
      }
    ],
    "mobileTabs": [
      "result",
      "input",
      "detail"
    ]
  },
  "oracles": {
    "manifest": "tools/oracles/index.json",
    "required": [
      "default-post2024-isee35k-450-11m",
      "post2024-low-fee-250-11m",
      "post2024-isee45k-450-11m",
      "pre2024-isee30k-400-8m",
      "pre2024-isee20k-400-8m",
      "pre2024-isee45k-400-8m",
      "cliff-post2024-exact-40000-00",
      "cliff-post2024-40000-01",
      "cliff-pre2024-exact-25000-99",
      "cliff-pre2024-exact-25001-00",
      "cliff-pre2024-exact-40000-00",
      "cliff-pre2024-40000-01",
      "post2024-no-valid-isee-11m",
      "pre2024-no-valid-isee-8m",
      "post2024-10-months-no-balancing",
      "post2024-1-month-single",
      "post2024-11th-month-between-327-27-and-327-30",
      "post2024-base-11th-month-between-136-30-and-136-37",
      "post2024-zero-fee-11m",
      "pre2024-low-fee-200-8m",
      "pre2024-1-month-jan-only",
      "post2024-isee-zero-11m",
      "supporto-post2024-low-3600",
      "supporto-post2024-high-1500",
      "supporto-post2024-no-isee-1500",
      "supporto-pre2024-low-3000",
      "supporto-pre2024-mid-2500",
      "supporto-pre2024-base-1500"
    ]
  },
  "acceptance": {
    "capabilities": [
      "amount",
      "boundary",
      "field"
    ],
    "print": true,
    "offline": true
  }
});
  if (typeof module !== 'undefined' && module.exports) {
    module.exports = descriptor;
  } else {
    root.CalculatorDescriptor = descriptor;
  }
})(typeof globalThis !== 'undefined' ? globalThis : (typeof self !== 'undefined' ? self : this));
