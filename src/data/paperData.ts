export type StockTicker = 'BBCA' | 'BBRI' | 'BMRI';
export type ModelId = 'Persistence' | 'Drift60' | 'MA20' | 'MA50' | 'LR60';

export const PAPER_META = {
  shortTitle: 'STOCKVISION 1.0',
  fullTitle:
    'Comparative Analysis of Moving Average and Linear Regression Models for Forecasting Indonesian Banking Stock Prices',
  institution: 'BINUS School Semarang, Semarang, Indonesia',
  authors: [
    'Aushaf Nouval Javas Mardiyanto',
    'Aria Firmansyah Putra Kuntoro',
    'Ibnu Thyra Magani',
    'Rafiif Allaam Gaza Zein',
    'Aloysius River Gunawan',
    'Aflah Berlian Darmanta',
  ],
  sampleSpan: '3 January 2022 to 30 October 2026',
  totalRecords: 3468,
  recordsPerStock: 1156,
  originalTargetsPerStock: 434,
  originalStockDays: 1302,
  matchedOriginsPerStock: 415,
  matchedObservations: 3735,
  verificationReconstructedOriginal: 6510,
  verificationReconstructedMatched: 18675,
  verificationToleranceIdr: '0.00000001',
};

export const CHRONOLOGICAL_PARTITIONS = [
  {
    phase: 'Development',
    dates: '2022 to 2023',
    role: 'Historical data for rolling windows',
  },
  {
    phase: 'Validation',
    dates: '2024',
    role: 'Historical reference period; no test-outcome tuning',
  },
  {
    phase: 'Test',
    dates: '2025 to Oct 2026',
    role: 'Original one-step evaluation, 434 targets per stock (1,302 stock-days)',
  },
  {
    phase: 'Matched extension',
    dates: 'Origins 30 Dec 2024 to 2 Oct 2026',
    role: '415 origins per stock; all horizons (1, 5, 20 sessions) share dates',
  },
] as const;

export const MODEL_DEFINITIONS: Record<
  ModelId,
  {
    name: string;
    shortName: string;
    formula: string;
    description: string;
    role: 'Benchmark' | 'Reference' | 'Candidate';
  }
> = {
  Persistence: {
    name: 'Persistence (Last Close)',
    shortName: 'Persistence',
    formula: 'P_hat(t+h) = P_t',
    description: 'Holds the origin adjusted close constant (zero expected return).',
    role: 'Benchmark',
  },
  Drift60: {
    name: 'Local Drift (60-session)',
    shortName: 'Drift60',
    formula: 'P_hat(t+h) = P_t + h * (P_t - P_{t-59}) / 59',
    description: 'Extrapolates the average price change across the preceding 59 intervals.',
    role: 'Reference',
  },
  MA20: {
    name: '20-Session Moving Average',
    shortName: 'MA20',
    formula: 'P_hat(t+h) = (1/20) * sum(P_{t-19}..P_t)',
    description: 'Mean of the last 20 adjusted closes, held flat across horizon h.',
    role: 'Candidate',
  },
  MA50: {
    name: '50-Session Moving Average',
    shortName: 'MA50',
    formula: 'P_hat(t+h) = (1/50) * sum(P_{t-49}..P_t)',
    description: 'Mean of the last 50 adjusted closes, held flat across horizon h.',
    role: 'Candidate',
  },
  LR60: {
    name: '60-Session Rolling Linear Regression',
    shortName: 'LR60',
    formula: 'OLS on indices 0..59; evaluate at 59 + h',
    description: 'Fits a fresh OLS trend line to the last 60 closes and extrapolates to 59 + h.',
    role: 'Candidate',
  },
};

export const ORIGINAL_ONE_SESSION_MAPE: Array<{
  model: ModelId;
  label: string;
  BBCA: number;
  BBRI: number;
  BMRI: number;
  mean: number;
}> = [
  { model: 'Persistence', label: 'Last close', BBCA: 1.55, BBRI: 1.65, BMRI: 1.63, mean: 1.61 },
  { model: 'Drift60', label: 'Drift60', BBCA: 1.56, BBRI: 1.66, BMRI: 1.64, mean: 1.62 },
  { model: 'MA20', label: 'MA20', BBCA: 3.7, BBRI: 3.99, BMRI: 3.99, mean: 3.89 },
  { model: 'LR60', label: 'Linear regression', BBCA: 4.04, BBRI: 4.67, BMRI: 4.55, mean: 4.42 },
  { model: 'MA50', label: 'MA50', BBCA: 6.01, BBRI: 5.27, BMRI: 5.87, mean: 5.72 },
];

export const PAIRED_LOSS_DIFFERENCES: Array<{
  stock: StockTicker;
  model: Exclude<ModelId, 'Persistence' | 'Drift60'>;
  lossGapIdr: number;
  ciLowIdr: number;
  ciHighIdr: number;
  holmP: number;
}> = [
  { stock: 'BBCA', model: 'MA20', lossGapIdr: 149.55, ciLowIdr: 111.98, ciHighIdr: 184.61, holmP: 0.006 },
  { stock: 'BBCA', model: 'MA50', lossGapIdr: 309.55, ciLowIdr: 252.97, ciHighIdr: 354.62, holmP: 0.006 },
  { stock: 'BBCA', model: 'LR60', lossGapIdr: 178.55, ciLowIdr: 131.89, ciHighIdr: 231.23, holmP: 0.006 },
  { stock: 'BBRI', model: 'MA20', lossGapIdr: 77.84, ciLowIdr: 60.76, ciHighIdr: 96.36, holmP: 0.006 },
  { stock: 'BBRI', model: 'MA50', lossGapIdr: 118.98, ciLowIdr: 92.88, ciHighIdr: 144.06, holmP: 0.006 },
  { stock: 'BBRI', model: 'LR60', lossGapIdr: 101.29, ciLowIdr: 75.05, ciHighIdr: 127.46, holmP: 0.006 },
  { stock: 'BMRI', model: 'MA20', lossGapIdr: 99.11, ciLowIdr: 78.71, ciHighIdr: 122.49, holmP: 0.006 },
  { stock: 'BMRI', model: 'MA50', lossGapIdr: 176.54, ciLowIdr: 135.45, ciHighIdr: 214.6, holmP: 0.006 },
  { stock: 'BMRI', model: 'LR60', lossGapIdr: 124.32, ciLowIdr: 94.36, ciHighIdr: 160.39, holmP: 0.006 },
];

export const ANNUAL_STRATIFICATION_MAPE: Array<{
  model: ModelId;
  label: string;
  y2025: number;
  y2026: number;
}> = [
  { model: 'Persistence', label: 'Persistence', y2025: 1.54, y2026: 1.69 },
  { model: 'Drift60', label: 'Drift60', y2025: 1.56, y2026: 1.69 },
  { model: 'MA20', label: 'MA20', y2025: 4.01, y2026: 3.75 },
  { model: 'LR60', label: 'Linear regression', y2025: 4.72, y2026: 4.07 },
  { model: 'MA50', label: 'MA50', y2025: 5.75, y2026: 5.68 },
];

export const HORIZON_EXTENSION_MAPE: Array<{
  model: ModelId;
  label: string;
  h1: number;
  h5: number;
  h20: number;
}> = [
  { model: 'Persistence', label: 'Persistence', h1: 1.56, h5: 3.34, h20: 6.42 },
  { model: 'Drift60', label: 'Drift60', h1: 1.57, h5: 3.48, h20: 7.26 },
  { model: 'MA20', label: 'MA20', h1: 3.75, h5: 4.64, h20: 7.26 },
  { model: 'MA50', label: 'MA50', h1: 5.5, h5: 5.99, h20: 7.63 },
  { model: 'LR60', label: 'Linear regression', h1: 4.27, h5: 5.33, h20: 8.95 },
];

export const HORIZON_RELATIVE_MAE_SKILL: Array<{
  model: ModelId;
  label: string;
  h1: number;
  h5: number;
  h20: number;
}> = [
  { model: 'Persistence', label: 'Persistence', h1: 0.0, h5: 0.0, h20: 0.0 },
  { model: 'Drift60', label: 'Drift60', h1: -0.9, h5: -4.3, h20: -14.0 },
  { model: 'MA20', label: 'MA20', h1: -142.2, h5: -40.0, h20: -12.9 },
  { model: 'MA50', label: 'MA50', h1: -254.3, h5: -80.7, h20: -17.7 },
  { model: 'LR60', label: 'Linear regression', h1: -178.2, h5: -62.7, h20: -41.7 },
];

export const HOLM_CORRECTION_SUMMARY = {
  inScopeComparisons: 36,
  originalFamilySize: 54,
  originalSignificantlyWorse: 18,
  originalSignificantlyBetter: 0,
  restrictedFamilySize: 36,
  restrictedSignificantlyWorse: 20,
  restrictedSignificantlyBetter: 0,
  bootstrapReplicates: 6000,
  bootstrapSeed: 42,
  primaryBlockFormula: 'max(20, 2h)',
};

export const DRAWDOWN_STRESS_COUNTS: Array<{
  stock: StockTicker;
  stressOrigins: number;
  totalOrigins: number;
  sharePct: number;
}> = [
  { stock: 'BBCA', stressOrigins: 39, totalOrigins: 415, sharePct: 9.4 },
  { stock: 'BBRI', stressOrigins: 71, totalOrigins: 415, sharePct: 17.1 },
  { stock: 'BMRI', stressOrigins: 72, totalOrigins: 415, sharePct: 17.3 },
];

export const PRECISION_DIRECTION_TABLE: Array<{
  model: Exclude<ModelId, 'Persistence'>;
  label: string;
  ape1: { wrong: number; total: number; pct: number };
  ape2: { wrong: number; total: number; pct: number };
  ape5: { wrong: number; total: number; pct: number };
}> = [
  {
    model: 'Drift60',
    label: 'Drift60',
    ape1: { wrong: 233, total: 525, pct: 44.4 },
    ape2: { wrong: 421, total: 867, pct: 48.6 },
    ape5: { wrong: 585, total: 1166, pct: 50.2 },
  },
  {
    model: 'MA20',
    label: 'MA20',
    ape1: { wrong: 21, total: 183, pct: 11.5 },
    ape2: { wrong: 95, total: 385, pct: 24.7 },
    ape5: { wrong: 362, total: 869, pct: 41.7 },
  },
  {
    model: 'MA50',
    label: 'MA50',
    ape1: { wrong: 11, total: 118, pct: 9.3 },
    ape2: { wrong: 32, total: 222, pct: 14.4 },
    ape5: { wrong: 206, total: 607, pct: 33.9 },
  },
  {
    model: 'LR60',
    label: 'LR60',
    ape1: { wrong: 21, total: 184, pct: 11.4 },
    ape2: { wrong: 75, total: 345, pct: 21.7 },
    ape5: { wrong: 307, total: 790, pct: 38.9 },
  },
];

export const WORKED_EXAMPLE_BBCA = {
  stock: 'BBCA' as StockTicker,
  originDate: '2 January 2025',
  targetDate: '3 January 2025',
  originPriceIdr: 9023.97,
  ma20ForecastIdr: 9108.28,
  ma20PredictedPct: 0.93,
  observedCloseIdr: 8978.39,
  observedChangePct: -0.51,
  apePct: 1.45,
  persistenceErrorIdr: 45.58,
  ma20ErrorIdr: 129.89,
  note: 'First eligible MA20 case with APE at most 2% and opposite direction, selected as a concrete illustration.',
};

export const DIRECTIONAL_SUMMARY = {
  minBalancedAccPct: 47.82,
  maxBalancedAccPct: 54.71,
  topPair: 'BMRI MA50 (54.71%)',
  caveat:
    'Exploratory and unadjusted; persistence makes zero directional calls and is omitted from balanced directional comparisons.',
};

export const INDONESIA_LITERACY_2026 = {
  literacyPct: 69.57,
  inclusionPct: 93.61,
  gapPct: 24.04,
  source: 'OJK, LPS & BPS (2026 SNLIK)',
};

export const EDUCATIONAL_FRAMEWORK_STEPS = [
  {
    step: 1,
    title: 'Identify the forecast horizon',
    question: 'What exact target session (t + h) is the forecast claiming to predict?',
    workedCheck: 'Target is t + 1 (2 Jan 2025 close predicting 3 Jan 2025 close for BBCA).',
  },
  {
    step: 2,
    title: 'Compare out-of-sample errors with persistence',
    question: 'Does the model beat holding today’s adjusted close constant (P_t)?',
    workedCheck:
      'Persistence error is IDR 45.58 (|8,978.39 - 9,023.97|). MA20 error is IDR 129.89 (2.85x larger).',
  },
  {
    step: 3,
    title: 'Inspect directional performance and statistical uncertainty separately',
    question: 'Does low price error actually match the direction of price movement and survive block-bootstrap CIs?',
    workedCheck:
      'MA20 predicted +0.93% while BBCA moved -0.51%. Across 434 BBCA targets, MA20 loses by IDR 149.55 on average (Holm p = 0.006).',
  },
  {
    step: 4,
    title: 'Examine stress-period performance',
    question: 'How does the model behave during >= 10% drawdowns and calendar declines?',
    workedCheck:
      'During drawdown stress, moving-average relative skill deteriorates further because lagging windows remain anchored to pre-drop levels.',
  },
  {
    step: 5,
    title: 'Distinguish price accuracy from trading value',
    question: 'Could an investor mistake a 1.45% price proximity for an actionable directional signal?',
    workedCheck:
      'A 1.45% APE looks close on a price chart, yet acting on the +0.93% call enters on the wrong side of the move.',
  },
] as const;

export const DRAWDOWN_STRESS_SKILL: Array<{
  model: Exclude<ModelId, 'Persistence'>;
  label: string;
  stressSkillPct: number;
  otherSkillPct: number;
}> = [
  { model: 'Drift60', label: 'Drift60', stressSkillPct: -2.8, otherSkillPct: -0.6 },
  { model: 'MA20', label: 'MA20', stressSkillPct: -224.4, otherSkillPct: -125.1 },
  { model: 'LR60', label: 'Linear regression', stressSkillPct: -184.6, otherSkillPct: -176.1 },
  { model: 'MA50', label: 'MA50', stressSkillPct: -345.1, otherSkillPct: -233.9 },
];

export const DIRECTIONAL_ACCURACY_BY_STOCK: Array<{
  stock: StockTicker;
  Drift60: number;
  MA20: number;
  LR60: number;
  MA50: number;
}> = [
  { stock: 'BBCA', Drift60: 47.32, MA20: 50.32, LR60: 50.26, MA50: 50.37 },
  { stock: 'BBRI', Drift60: 46.36, MA20: 47.82, LR60: 49.19, MA50: 52.32 },
  { stock: 'BMRI', Drift60: 49.7, MA20: 51.79, LR60: 53.14, MA50: 54.71 },
];

export const REFERENCES_LIST = [
  {
    citation:
      'Barber, B. M., & Odean, T. (2000). Trading is hazardous to your wealth: The common stock investment performance of individual investors. The Journal of Finance, 55(2), 773-806.',
    url: 'https://doi.org/10.1111/0022-1082.00226',
  },
  {
    citation:
      'Diebold, F. X., & Mariano, R. S. (1995). Comparing predictive accuracy. Journal of Business & Economic Statistics, 13(3), 253-263.',
    url: 'https://doi.org/10.1080/07350015.1995.10524599',
  },
  {
    citation:
      'Fama, E. F. (1970). Efficient capital markets: A review of theory and empirical work. Journal of Finance, 25(2), 383-417.',
    url: 'https://doi.org/10.2307/2325486',
  },
  {
    citation:
      'Holm, S. (1979). A simple sequentially rejective multiple test procedure. Scandinavian Journal of Statistics, 6(2), 65-70.',
    url: '',
  },
  {
    citation: 'Hyndman, R. J., & Athanasopoulos, G. (2021). Forecasting: Principles and practice (3rd ed.). OTexts.',
    url: 'https://otexts.com/fpp3/',
  },
  {
    citation:
      'Hyndman, R. J., & Koehler, A. B. (2006). Another look at measures of forecast accuracy. International Journal of Forecasting, 22(4), 679-688.',
    url: 'https://doi.org/10.1016/j.ijforecast.2006.03.001',
  },
  {
    citation:
      'Künsch, H. R. (1989). The jackknife and the bootstrap for general stationary observations. Annals of Statistics, 17(3), 1217-1241.',
    url: 'https://doi.org/10.1214/aos/1176347265',
  },
  {
    citation:
      'Lo, A. W., & MacKinlay, A. C. (1988). Stock market prices do not follow random walks: Evidence from a simple specification test. Review of Financial Studies, 1(1), 41-66.',
    url: 'https://doi.org/10.1093/rfs/1.1.41',
  },
  {
    citation:
      'Lusardi, A., & Mitchell, O. S. (2014). The economic importance of financial literacy: Theory and evidence. Journal of Economic Literature, 52(1), 5-44.',
    url: 'https://doi.org/10.1257/jel.52.1.5',
  },
  {
    citation:
      'Otoritas Jasa Keuangan, Lembaga Penjamin Simpanan, & Badan Pusat Statistik. (2026, August 11). Indonesia’s financial literacy and inclusion indices continue to rise: 2026 SNLIK results announcement.',
    url: 'https://ojk.go.id/en/berita-dan-kegiatan/siaran-pers/Pages/Indonesias-Financial-Literacy-and-Inclusion-Indices-Continue-to-Rise-2026-SNLIK-Results-Announcement.aspx',
  },
  {
    citation:
      'Welch, I., & Goyal, A. (2008). A comprehensive look at the empirical performance of equity premium prediction. Review of Financial Studies, 21(4), 1455-1508.',
    url: 'https://doi.org/10.1093/rfs/hhm014',
  },
] as const;
