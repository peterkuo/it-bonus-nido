# KNOWLEDGE — `it-bonus-nido`

## 🎯 願景、憲法與真人原話
- 遵循 `webapp-kit` Truth-First Constitution（R274）：先完成 R0 一次官方法源查核與獨立雙核（`docs/LAW-SPEC.md`），再實作確定性 BigInt 計算與獨立手算 Oracle。
- 100% 離線可用、零資料外傳、預設不寫入 `localStorage`（嚴格 opt-in）、預設乾淨分享不外洩個人 ISEE 與學費。

## 💡 給人看的技術真相與決策依據
- **2023 年出生梯次 2026 年上限 8 個月（INPS Circolare n. 29/2026 §5）**：2023 年出生之幼兒於 2026 年滿 3 歲，依規定僅得請領 2026 年 1 月至 8 月（最多 8 期），因此在 `asilo_nido` 模式下 2026 實際可領上限為 `€2,181.84`（名目 €3,000）／`€1,818.16`（名目 €2,500）／`€1,090.96`（名目 €1,500），輸入 9–11 個月直接拒絕並退回錯誤提示。
- **10 + 1 期精確分攤（INPS Circolare n. 29/2026）**：3,600 = `10 × 327.27 + 327.30`；3,000 = `10 × 272.73 + 272.70`；2,500 = `10 × 227.27 + 227.30`；1,500 = `10 × 136.37 + 136.30`，全數以整數歐分 BigInt 實作，零浮點誤差。
- **Asilo Nido 與 Supporto Domiciliare 全年互斥**：依 INPS Circ. 29/2026 §3 & §5.2，同一名子女於同一曆年內兩者嚴格互斥。

## ⭐ 核心決策與踩坑解法
- `monthsAttended > 8` 對 `born_before_2024` 在 `asilo_nido` 模式下透過 DAG 內 `monthsGuardDenom` + `math.divRound`（`errorField: "monthsAttended"`）直接攔截，確保 `engine.evaluate`、R230 probes 與 UI 行為 100% 一致。
- 切換選單／開關時嚴格保留已存在的無效輸入草稿（不悄悄清除無效狀態），避免繞過 R266 退縮護欄。

## 📥 近期收件區
- 2026-12-30：完成 R0 雙核與 `calculator-kit` v1.1.0 建置。
