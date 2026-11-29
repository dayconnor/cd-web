import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "src/data/polymarket-calibration");

function parseCsvLine(line: string): string[] {
  const fields: string[] = [];
  let cur = "";
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (inQuotes) {
      if (ch === '"') {
        if (line[i + 1] === '"') {
          cur += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        cur += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      fields.push(cur);
      cur = "";
    } else {
      cur += ch;
    }
  }
  fields.push(cur);
  return fields;
}

function readCsv(name: string): Record<string, string>[] {
  const raw = fs.readFileSync(path.join(DATA_DIR, `${name}.csv`), "utf8").trim();
  const lines = raw.split(/\r?\n/);
  const headers = parseCsvLine(lines[0]);
  return lines.slice(1).filter(Boolean).map((line) => {
    const vals = parseCsvLine(line);
    const row: Record<string, string> = {};
    for (let i = 0; i < headers.length; i++) {
      row[headers[i]] = vals[i] ?? "";
    }
    return row;
  });
}

const num = (v: string): number | null => {
  if (v === "" || v === undefined) return null;
  const n = Number(v);
  return Number.isFinite(n) ? n : null;
};

const bool = (v: string): boolean => v === "True" || v === "true";

export interface CalibrationBySubjectRow {
  horizon: string;
  format: string;
  subject: string;
  bin: number;
  n: number;
  clusters: number;
  mean_price: number;
  win_rate: number;
  ci_low: number | null;
  ci_high: number | null;
}

export interface Rq1TestRow {
  horizon: string;
  format: string;
  n_crypto: number;
  n_noncrypto: number;
  clusters_crypto: number;
  clusters_noncrypto: number;
  testable: boolean;
  estimable: boolean;
  slope_noncrypto: number | null;
  slope_crypto: number | null;
  interaction: number | null;
  ci_low: number | null;
  ci_high: number | null;
  p_value: number | null;
  p_holm: number | null;
  significant_holm: boolean;
}

export interface Rq1CurveRow {
  bin: number;
  n: number;
  mean_price: number;
  freq: number;
  lo: number | null;
  hi: number | null;
  horizon: string;
  format: string;
  crypto: boolean;
}

export interface Rq1SensitivityRow {
  horizon: string;
  format: string;
  n_crypto: number;
  n_noncrypto: number;
  estimable: boolean;
  interaction: number | null;
  ci_low: number | null;
  ci_high: number | null;
  sensitivity: string;
}

export interface Rq1DescriptiveRow {
  horizon: string;
  format: string;
  subject: string;
  n: number;
  clusters: number;
  brier: number;
  brier_lo: number | null;
  brier_hi: number | null;
  log_loss: number;
  ll_lo: number | null;
  ll_hi: number | null;
  citl: number;
  citl_lo: number | null;
  citl_hi: number | null;
}

export interface Rq2TestRow {
  test: string;
  estimate: number;
  se: number;
  ci_low: number;
  ci_high: number;
  p_value: number;
  clusters: number;
  n: number;
  p_holm: number;
  significant_holm: boolean;
}

export interface Rq2PriceBandRow {
  band: string;
  format?: string;
  subject?: string;
  n: number;
  clusters: number;
  wins: number;
  mean_price: number;
  win_rate: number;
  bias: number;
  ci_low: number | null;
  ci_high: number | null;
  relative_bias: number;
}

export interface Rq2LiquidityQuintileRow {
  liq_quintile: number;
  median_liq_usd: number;
  n: number;
  clusters: number;
  mean_resid: number;
  lo: number;
  hi: number;
}

export interface Rq2SensitivityRow {
  sensitivity: string;
  test: string;
  n: number;
  clusters: number;
  fitted: boolean;
  estimate: number | null;
  ci_low: number | null;
  ci_high: number | null;
}

export interface Rq3TestRow {
  test: string;
  signal_col: string;
  n: number;
  clusters: number;
  estimable: boolean;
  coef: number;
  se: number;
  ci_low: number;
  ci_high: number;
  p_value: number;
  slope_logit_p: number;
  ame_0_to_1: number;
}

export interface Rq3SignalBinRow {
  signal_bin: string;
  markets: number;
  clusters: number;
  mean_price: number;
  win_rate: number;
  resid: number;
  ci_low: number;
  ci_high: number;
}

export interface Rq3RefitRow {
  refit: string;
  n: number;
  clusters: number;
  estimable: boolean;
  coef: number;
  ci_low: number;
  ci_high: number;
  ame_0_to_1: number;
}

export interface Rq3SensitivityRow {
  sensitivity: string;
  fitted: boolean;
  n: number;
  clusters: number;
  coef: number;
  ci_low: number;
  ci_high: number;
}

export interface PolymarketDashboardData {
  calibration_by_subject: CalibrationBySubjectRow[];
  rq1_tests: Rq1TestRow[];
  rq1_curves: Rq1CurveRow[];
  rq1_curves_symmetrized: Rq1CurveRow[];
  rq1_sensitivities: Rq1SensitivityRow[];
  rq1_descriptives: Rq1DescriptiveRow[];
  rq2_tests: Rq2TestRow[];
  rq2_price_bands: Rq2PriceBandRow[];
  rq2_price_bands_subject: Rq2PriceBandRow[];
  rq2_liquidity_quintiles: Rq2LiquidityQuintileRow[];
  rq2_sensitivities: Rq2SensitivityRow[];
  rq3_tests: Rq3TestRow[];
  rq3_signal_bins: Rq3SignalBinRow[];
  rq3_refits: Rq3RefitRow[];
  rq3_sensitivities: Rq3SensitivityRow[];
}

export function loadPolymarketDashboardData(): PolymarketDashboardData {
  const parseCurve = (name: string): Rq1CurveRow[] =>
    readCsv(name).map((r) => ({
      bin: Number(r.bin),
      n: Number(r.n),
      mean_price: Number(r.mean_price),
      freq: Number(r.freq),
      lo: num(r.lo),
      hi: num(r.hi),
      horizon: r.horizon,
      format: r.format,
      crypto: bool(r.crypto),
    }));

  const parseBand = (name: string, groupCol: "format" | "subject"): Rq2PriceBandRow[] =>
    readCsv(name).map((r) => ({
      band: r.band,
      [groupCol]: r[groupCol],
      n: Number(r.n),
      clusters: Number(r.clusters),
      wins: Number(r.wins),
      mean_price: Number(r.mean_price),
      win_rate: Number(r.win_rate),
      bias: Number(r.bias),
      ci_low: num(r.ci_low),
      ci_high: num(r.ci_high),
      relative_bias: Number(r.relative_bias),
    }));

  return {
    calibration_by_subject: readCsv("calibration_by_subject").map((r) => ({
      horizon: r.horizon,
      format: r.format,
      subject: r.subject,
      bin: Number(r.bin),
      n: Number(r.n),
      clusters: Number(r.clusters),
      mean_price: Number(r.mean_price),
      win_rate: Number(r.win_rate),
      ci_low: num(r.ci_low),
      ci_high: num(r.ci_high),
    })),
    rq1_tests: readCsv("rq1_tests").map((r) => ({
      horizon: r.horizon,
      format: r.format,
      n_crypto: Number(r.n_crypto),
      n_noncrypto: Number(r.n_noncrypto),
      clusters_crypto: Number(r.clusters_crypto),
      clusters_noncrypto: Number(r.clusters_noncrypto),
      testable: bool(r.testable),
      estimable: bool(r.estimable),
      slope_noncrypto: num(r.slope_noncrypto),
      slope_crypto: num(r.slope_crypto),
      interaction: num(r.interaction),
      ci_low: num(r.ci_low),
      ci_high: num(r.ci_high),
      p_value: num(r.p_value),
      p_holm: num(r.p_holm),
      significant_holm: bool(r.significant_holm),
    })),
    rq1_curves: parseCurve("rq1_curves"),
    rq1_curves_symmetrized: parseCurve("rq1_curves_symmetrized"),
    rq1_sensitivities: readCsv("rq1_sensitivities").map((r) => ({
      horizon: r.horizon,
      format: r.format,
      n_crypto: Number(r.n_crypto),
      n_noncrypto: Number(r.n_noncrypto),
      estimable: bool(r.estimable),
      interaction: num(r.interaction),
      ci_low: num(r.ci_low),
      ci_high: num(r.ci_high),
      sensitivity: r.sensitivity,
    })),
    rq1_descriptives: readCsv("rq1_descriptives").map((r) => ({
      horizon: r.horizon,
      format: r.format,
      subject: r.subject,
      n: Number(r.n),
      clusters: Number(r.clusters),
      brier: Number(r.brier),
      brier_lo: num(r.brier_lo),
      brier_hi: num(r.brier_hi),
      log_loss: Number(r.log_loss),
      ll_lo: num(r.ll_lo),
      ll_hi: num(r.ll_hi),
      citl: Number(r.citl),
      citl_lo: num(r.citl_lo),
      citl_hi: num(r.citl_hi),
    })),
    rq2_tests: readCsv("rq2_tests").map((r) => ({
      test: r.test,
      estimate: Number(r.estimate),
      se: Number(r.se),
      ci_low: Number(r.ci_low),
      ci_high: Number(r.ci_high),
      p_value: Number(r.p_value),
      clusters: Number(r.clusters),
      n: Number(r.n),
      p_holm: Number(r.p_holm),
      significant_holm: bool(r.significant_holm),
    })),
    rq2_price_bands: parseBand("rq2_price_bands", "format"),
    rq2_price_bands_subject: parseBand("rq2_price_bands_subject", "subject"),
    rq2_liquidity_quintiles: readCsv("rq2_liquidity_quintiles").map((r) => ({
      liq_quintile: Number(r.liq_quintile),
      median_liq_usd: Number(r.median_liq_usd),
      n: Number(r.n),
      clusters: Number(r.clusters),
      mean_resid: Number(r.mean_resid),
      lo: Number(r.lo),
      hi: Number(r.hi),
    })),
    rq2_sensitivities: readCsv("rq2_sensitivities").map((r) => ({
      sensitivity: r.sensitivity,
      test: r.test,
      n: Number(r.n),
      clusters: Number(r.clusters),
      fitted: bool(r.fitted),
      estimate: num(r.estimate),
      ci_low: num(r.ci_low),
      ci_high: num(r.ci_high),
    })),
    rq3_tests: readCsv("rq3_tests").map((r) => ({
      test: r.test,
      signal_col: r.signal_col,
      n: Number(r.n),
      clusters: Number(r.clusters),
      estimable: bool(r.estimable),
      coef: Number(r.coef),
      se: Number(r.se),
      ci_low: Number(r.ci_low),
      ci_high: Number(r.ci_high),
      p_value: Number(r.p_value),
      slope_logit_p: Number(r.slope_logit_p),
      ame_0_to_1: Number(r.ame_0_to_1),
    })),
    rq3_signal_bins: readCsv("rq3_signal_bins").map((r) => ({
      signal_bin: r.signal_bin,
      markets: Number(r.markets),
      clusters: Number(r.clusters),
      mean_price: Number(r.mean_price),
      win_rate: Number(r.win_rate),
      resid: Number(r.resid),
      ci_low: Number(r.ci_low),
      ci_high: Number(r.ci_high),
    })),
    rq3_refits: readCsv("rq3_refits").map((r) => ({
      refit: r.refit,
      n: Number(r.n),
      clusters: Number(r.clusters),
      estimable: bool(r.estimable),
      coef: Number(r.coef),
      ci_low: Number(r.ci_low),
      ci_high: Number(r.ci_high),
      ame_0_to_1: Number(r.ame_0_to_1),
    })),
    rq3_sensitivities: readCsv("rq3_sensitivities").map((r) => ({
      sensitivity: r.sensitivity,
      fitted: bool(r.fitted),
      n: Number(r.n),
      clusters: Number(r.clusters),
      coef: Number(r.coef),
      ci_low: Number(r.ci_low),
      ci_high: Number(r.ci_high),
    })),
  };
}
