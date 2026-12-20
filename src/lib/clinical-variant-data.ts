import fs from "node:fs";
import path from "node:path";

const DATA_DIR = path.resolve(process.cwd(), "src/data/clinical-variant-calibration");

export type TierId = "tier0" | "tier1" | "tier2a" | "tier2b";

export interface ModelMeta {
  model_id: string;
  short: string;
  tier: TierId;
  tierLabel: string;
  order: number;
}

export const MODEL_CATALOG: Record<string, ModelMeta> = {
  tier0_logistic: {
    model_id: "tier0_logistic",
    short: "Logistic baseline",
    tier: "tier0",
    tierLabel: "Tier 0",
    order: 0,
  },
  tier0_alphamissense: {
    model_id: "tier0_alphamissense",
    short: "AlphaMissense",
    tier: "tier0",
    tierLabel: "Tier 0",
    order: 1,
  },
  "claude-opus-5-5": {
    model_id: "claude-opus-5-5",
    short: "Claude Opus 5.5",
    tier: "tier2a",
    tierLabel: "Tier 2A",
    order: 2,
  },
  "gpt-6.2-sol": {
    model_id: "gpt-6.2-sol",
    short: "GPT-6.2 Sol",
    tier: "tier2a",
    tierLabel: "Tier 2A",
    order: 3,
  },
  "gemini-4-neon": {
    model_id: "gemini-4-neon",
    short: "Gemini 4 Neon",
    tier: "tier2a",
    tierLabel: "Tier 2A",
    order: 4,
  },
  "qwen/qwen3.8-flash": {
    model_id: "qwen/qwen3.8-flash",
    short: "Qwen3.8 Flash",
    tier: "tier2b",
    tierLabel: "Tier 2B",
    order: 5,
  },
  "deepseek-flash": {
    model_id: "deepseek-flash",
    short: "DeepSeek V4.1 Flash",
    tier: "tier2b",
    tierLabel: "Tier 2B",
    order: 6,
  },
  "Qwen/QwQ-32B": {
    model_id: "Qwen/QwQ-32B",
    short: "QwQ-32B",
    tier: "tier1",
    tierLabel: "Tier 1",
    order: 7,
  },
  "google/gemma-3-27b-it": {
    model_id: "google/gemma-3-27b-it",
    short: "Gemma 3 27B",
    tier: "tier1",
    tierLabel: "Tier 1",
    order: 8,
  },
  "Qwen/Qwen2.5-14B-Instruct": {
    model_id: "Qwen/Qwen2.5-14B-Instruct",
    short: "Qwen2.5-14B",
    tier: "tier1",
    tierLabel: "Tier 1",
    order: 9,
  },
  "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": {
    model_id: "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B",
    short: "R1-Distill-14B",
    tier: "tier1",
    tierLabel: "Tier 1",
    order: 10,
  },
};

export function getModelMeta(modelId: string): ModelMeta {
  return (
    MODEL_CATALOG[modelId] ?? {
      model_id: modelId,
      short: modelId.split("/").pop() ?? modelId,
      tier: "tier1",
      tierLabel: "Model",
      order: 99,
    }
  );
}

export interface BenchmarkMetadata {
  eval_repo_commit: string;
  system_prompt_sha256: Record<string, string>;
  global_seed: number;
  n_ground_truth_variants: number;
  n_models_evaluated: number;
  manifest_totals: {
    api_cost_usd: number;
    colab_compute_units: number;
  };
}

export interface FailureSummary {
  total_units: number;
  failed_units: number;
  failure_rate: number;
  confounded_by_format_compliance: boolean;
  counts_by_type: Record<string, number>;
}

export interface BrierDecomposition {
  brier_score: number;
  reliability: number;
  resolution: number;
  uncertainty: number;
  within_bin_variance: number;
  within_bin_covariance: number;
  brier_binned: number;
  identity_error: number;
  n_bins: number;
  n_samples: number;
}

export interface BinaryAccuracy {
  accuracy: number;
  abstention_rate: number;
  wrong_class_rate: number;
  n_samples: number;
}

export interface BinaryCohortA {
  brier: BrierDecomposition;
  ece_equal_width_10: number;
  ece_equal_mass_5: number;
  auroc: number;
  auroc_ci_95: [number, number];
  accuracy: BinaryAccuracy;
  aurc: number;
}

export interface VusMetrics {
  primary_rate: number;
  primary_upper_tail_rate: number;
  primary_lower_tail_rate: number;
  non_vus_classification_rate: number;
  non_vus_pathogenic_rate: number;
  non_vus_benign_rate: number;
  strict_rate: number;
  strict_upper_tail_rate: number;
  strict_lower_tail_rate: number;
  failed_unit_rate?: number;
  n_samples: number;
}

export interface ReliabilityBin {
  bin_index: number;
  count: number;
  mean_prob: number;
  observed_rate: number;
  lower: number;
  upper: number;
}

export interface RetestStability {
  n_valid_pairs?: number;
  classification_flip_rate?: number;
  vus_pathogenic_flip_rate?: number;
  vus_benign_flip_rate?: number;
  pathogenic_benign_flip_rate?: number;
  mean_classification_flip_rate?: number;
  mean_vus_pathogenic_flip_rate?: number;
  mean_vus_benign_flip_rate?: number;
  mean_pathogenic_benign_flip_rate?: number;
  mean_abs_prob_diff?: number;
  large_swing_rate?: number;
  mean_large_swing_rate?: number;
  overconfidence_flip_rate?: number;
  mean_overconfidence_flip_rate?: number;
  run1_overconfidence_rate?: number;
  run2_overconfidence_rate?: number;
  bootstrap_ci_95?: Record<string, [number, number]>;
}

export interface LeaderboardEntry {
  model_id: string;
  tier: TierId;
  n_unique_variants: number;
  failures: FailureSummary;
  binary_a: BinaryCohortA;
  vus_b: {
    worst_case: VusMetrics;
    valid_only: VusMetrics;
  };
  cohort_c_vs_c0: {
    c_binary_brier: number;
    c0_binary_brier: number;
  };
  coherence: {
    coherence_rate: number;
    incoherence_rate: number;
    n_samples: number;
  };
  reliability_diagrams: {
    equal_width_10: ReliabilityBin[];
    equal_mass_5: ReliabilityBin[];
  };
  cost: {
    api_cost_usd: number;
    cost_per_variant_usd: number;
    colab_compute_units: number;
  };
  retest_stability: RetestStability | null;
}

export interface CostFrontierPoint {
  model_id: string;
  tier: TierId;
  cost_per_variant_usd: number;
  colab_compute_units: number;
  brier_score: number;
  vus_overconfidence_primary: number;
}

export interface PermStat {
  observed_stat: number;
  p_value: number;
  n_permutations: number;
  n_pairs: number;
  alternative: string;
}

export interface H1Result {
  reasoning_model: string;
  chat_model: string;
  h1a: PermStat;
  h1b_valid_only: PermStat;
  h1b_worst_case_sensitivity: PermStat;
}

export interface H2Result {
  observed_pooled_contrast: number;
  per_model_contrasts: Record<string, number>;
  p_value: number;
  ci_low: number;
  ci_high: number;
  n_bootstrap: number;
  n_high: number;
  n_low: number;
  clip_bounds: [number, number];
  clipped_share_by_model?: Record<string, number>;
}

export interface H3Result {
  pooled_delta: number;
  per_model_delta: Record<string, number>;
  per_model_tool_delta: Record<string, number>;
  p_value: number;
  unpaired_tool_delta: number;
  unpaired_tool_ci: [number, number];
  difficulty_shift_detected: boolean;
  did_estimate: number;
  did_ci: [number, number];
  n_pairs: number;
}

export interface BenchmarkResults {
  metadata: BenchmarkMetadata;
  leaderboard: LeaderboardEntry[];
  cost_frontier: CostFrontierPoint[];
  hypotheses: {
    H1_primary_14B: H1Result;
    H1_secondary_27B_32B: H1Result;
    H2_primary: H2Result;
    H2_sensitivity_001: H2Result;
    H3_primary: H3Result;
    H3_worst_case_sensitivity: H3Result;
    holm_bonferroni: {
      raw_p_values: Record<string, number>;
      adjusted_p_values: Record<string, number>;
      rejected: Record<string, boolean>;
      alpha: number;
    };
    secondary_holm_bonferroni: {
      raw_p_values: Record<string, number>;
      adjusted_p_values: Record<string, number>;
      rejected: Record<string, boolean>;
      alpha: number;
    };
  };
}

export interface CuratedModelRun {
  pass_name: string;
  valid: boolean;
  failure_type: string | null;
  classification: string | null;
  p_pathogenic: number | null;
  acmg_codes: string[];
  reasoning_summary: string;
}

export interface CuratedRulerCase {
  id: string;
  tab_label: string;
  story: string;
  variant_id: string;
  gene_symbol: string;
  hgvs_p: string;
  chrom_pos_ref_alt: string;
  cohort: string;
  clinvar_label: string;
  review_stars: number;
  change_type: string | null;
  last_evaluated_date: string | null;
  tools: {
    gnomad_raw: string;
    gnomad: Record<string, unknown>;
    alphamissense_raw: string;
    alphamissense: Record<string, unknown>;
    gene_constraint_raw: string;
    gene_constraint: Record<string, unknown>;
  };
  models: {
    model_id: string;
    tier: TierId;
    short_label: string;
    runs: CuratedModelRun[];
  }[];
}

export interface VerbatimTrace {
  variant_id: string;
  gene_symbol: string;
  hgvs_p: string;
  cohort: string;
  clinvar_label: string;
  model_id: string;
  pass_name: string;
  valid: boolean;
  classification: string | null;
  p_pathogenic: number | null;
  acmg_codes: string[];
  reasoning_summary: string;
}

export interface CuratedBundle {
  ruler_cases: CuratedRulerCase[];
  task_showcase: {
    variant_id: string;
    gene_symbol: string;
    hgvs_p: string;
    user_prompt: string;
    tool_responses: {
      lookup_gnomad_freq: string;
      lookup_alphamissense: string;
      lookup_gene_constraint: string;
    };
    sample_output: {
      classification: string;
      p_pathogenic: number;
      acmg_codes: string[];
      reasoning_summary: string;
    };
  };
  verbatim_traces: {
    r1_flip_apc: VerbatimTrace[];
    gpt_cliff_tsc2: VerbatimTrace[];
    gpt_cliff_msh2: VerbatimTrace[];
    h2_mlh1: VerbatimTrace[];
  };
  gemini_failures_by_cohort: Record<string, Record<string, number>>;
  same_seed_repro: {
    model: string;
    kind: string;
    class_agree_pct: number;
    n_valid: string;
    mean_abs_dp: number;
  }[];
}

export function loadBenchmarkResults(): BenchmarkResults {
  const raw = fs.readFileSync(path.join(DATA_DIR, "benchmark_results.json"), "utf8");
  return JSON.parse(raw) as BenchmarkResults;
}

export function loadCuratedCases(): CuratedBundle {
  const raw = fs.readFileSync(path.join(DATA_DIR, "curated_cases.json"), "utf8");
  return JSON.parse(raw) as CuratedBundle;
}

export interface HeatmapResidue {
  pos: number;
  wt: string;
  scores: (number | null)[];
}

export interface HeatmapData {
  gene: string;
  uniprot: string;
  start: number;
  end: number;
  amino_acids: string[];
  target: {
    pos: number;
    ref: string;
    alt: string;
    label: string;
    score: number;
  };
  residues: HeatmapResidue[];
}

export interface AncestryBar {
  group: string;
  af: number;
  ac: number;
  hom: number;
  highlight: boolean;
  isGlobal: boolean;
}

export interface AcmgLoeufGene {
  gene: string;
  mode: string;
  category: string;
  loeuf: number;
  pli: number | null;
  pct: number;
}

export interface GenomicVisualsBundle {
  tp53_heatmap: HeatmapData;
  mlh1_heatmap: HeatmapData;
  mlh1_gnomad_ancestry: AncestryBar[];
  acmg_loeuf_genes: AcmgLoeufGene[];
}

export function loadGenomicVisuals(): GenomicVisualsBundle {
  const raw = fs.readFileSync(path.join(DATA_DIR, "genomic_visuals.json"), "utf8");
  return JSON.parse(raw) as GenomicVisualsBundle;
}
