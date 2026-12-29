import type {
  BenchmarkResults,
  CuratedBundle,
  CuratedRulerCase,
  LeaderboardEntry,
  TierId,
} from "../lib/clinical-variant-data";

const SVG_NS = "http://www.w3.org/2000/svg";

type MarkerShape = "square" | "triangle" | "circle" | "diamond";
type LabId = "anthropic" | "openai" | "google" | "deepseek" | "qwen" | "baseline";

const LAB_META: Record<LabId, { label: string; color: string }> = {
  anthropic: { label: "Anthropic (Claude)", color: "var(--lab-anthropic)" },
  openai: { label: "OpenAI (GPT)", color: "var(--lab-openai)" },
  google: { label: "Google (Gemini / Gemma)", color: "var(--lab-google)" },
  deepseek: { label: "DeepSeek", color: "var(--lab-deepseek)" },
  qwen: { label: "Alibaba (Qwen / QwQ)", color: "var(--lab-qwen)" },
  baseline: { label: "Tier 0 Baselines", color: "var(--lab-baseline)" },
};

const MODEL_LAB: Record<string, LabId> = {
  "claude-opus-5-5": "anthropic",
  "gpt-6.2-sol": "openai",
  "gemini-4-neon": "google",
  "google/gemma-3-27b-it": "google",
  "deepseek-flash": "deepseek",
  "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": "deepseek",
  "qwen/qwen3.8-flash": "qwen",
  "Qwen/QwQ-32B": "qwen",
  "Qwen/Qwen2.5-14B-Instruct": "qwen",
  tier0_logistic: "baseline",
  tier0_alphamissense: "baseline",
};

const TIER_SHAPE: Record<TierId, { label: string; shape: MarkerShape }> = {
  tier0: { label: "Tier 0 · Local baseline", shape: "square" },
  tier1: { label: "Tier 1 · Open-weights (3 seeds)", shape: "triangle" },
  tier2a: { label: "Tier 2A · Frontier API", shape: "circle" },
  tier2b: { label: "Tier 2B · Low-cost API", shape: "diamond" },
};

function modelColor(modelId: string): string {
  const lab = MODEL_LAB[modelId] ?? "baseline";
  return LAB_META[lab].color;
}

function modelShape(tier: TierId): MarkerShape {
  return TIER_SHAPE[tier]?.shape ?? "circle";
}

const MODEL_SHORT: Record<string, string> = {
  tier0_logistic: "Logistic baseline",
  tier0_alphamissense: "AlphaMissense",
  "claude-opus-5-5": "Claude Opus 5.5",
  "gpt-6.2-sol": "GPT-6.2 Sol",
  "gemini-4-neon": "Gemini 4 Neon",
  "qwen/qwen3.8-flash": "Qwen3.8 Flash",
  "deepseek-flash": "DeepSeek V4.1 Flash",
  "Qwen/QwQ-32B": "QwQ-32B",
  "google/gemma-3-27b-it": "Gemma 3 27B",
  "Qwen/Qwen2.5-14B-Instruct": "Qwen2.5-14B",
  "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": "R1-Distill-14B",
};

function shortName(id: string): string {
  return MODEL_SHORT[id] ?? id.split("/").pop() ?? id;
}

function esc(s: string): string {
  return s
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function svgEl<K extends keyof SVGElementTagNameMap>(
  tag: K,
  attrs: Record<string, string | number> = {},
): SVGElementTagNameMap[K] {
  const el = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) {
    el.setAttribute(k, String(v));
  }
  return el;
}

function svgText(
  text: string,
  attrs: Record<string, string | number>,
): SVGTextElement {
  const el = svgEl("text", attrs);
  el.textContent = text;
  return el;
}

function drawShape(
  shape: MarkerShape,
  cx: number,
  cy: number,
  r: number,
  color: string,
  hollow = false,
): SVGElement {
  const fill = hollow ? "var(--ground)" : color;
  const sw = hollow ? 1.8 : 1.1;
  if (shape === "circle") {
    return svgEl("circle", { cx, cy, r, fill, stroke: color, "stroke-width": sw });
  }
  if (shape === "square") {
    return svgEl("rect", {
      x: cx - r,
      y: cy - r,
      width: r * 2,
      height: r * 2,
      fill,
      stroke: color,
      "stroke-width": sw,
    });
  }
  if (shape === "diamond") {
    const d = r * 1.28;
    return svgEl("polygon", {
      points: `${cx},${cy - d} ${cx + d},${cy} ${cx},${cy + d} ${cx - d},${cy}`,
      fill,
      stroke: color,
      "stroke-width": sw,
    });
  }
  const h = r * 1.2;
  return svgEl("polygon", {
    points: `${cx},${cy - h} ${cx + h},${cy + h * 0.85} ${cx - h},${cy + h * 0.85}`,
    fill,
    stroke: color,
    "stroke-width": sw,
  });
}

let activeTipHide: (() => void) | null = null;
let activeTipHost: HTMLElement | null = null;

function readParam(key: string): string | null {
  try {
    return new URL(window.location.href).searchParams.get(key);
  } catch {
    return null;
  }
}

function syncParam(key: string, value: string, defaultValue: string) {
  try {
    const url = new URL(window.location.href);
    if (value === defaultValue) {
      url.searchParams.delete(key);
    } else {
      url.searchParams.set(key, value);
    }
    history.replaceState(null, "", url.pathname + url.search + url.hash);
  } catch {}
}

let tipDismissBound = false;
function ensureTipDismiss() {
  if (tipDismissBound) return;
  tipDismissBound = true;
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && activeTipHide) activeTipHide();
  });
  document.addEventListener("pointerdown", (e) => {
    if (!activeTipHide || !activeTipHost) return;
    if (!activeTipHost.contains(e.target as Node)) activeTipHide();
  });
}

function createTooltip(host: HTMLElement) {
  ensureTipDismiss();
  const tip = document.createElement("div");
  tip.className = "vcb-tip";
  tip.hidden = true;
  host.appendChild(tip);

  const hide = () => {
    tip.hidden = true;
    if (activeTipHide === hide) {
      activeTipHide = null;
      activeTipHost = null;
    }
  };

  const show = (html: string, clientX: number, clientY: number) => {
    if (activeTipHide && activeTipHide !== hide) activeTipHide();
    tip.innerHTML = html;
    tip.hidden = false;
    activeTipHide = hide;
    activeTipHost = host;
    const rect = host.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = clientX - rect.left + 12;
    let top = clientY - rect.top - th - 10;
    if (left + tw > rect.width - 8) left = clientX - rect.left - tw - 12;
    if (left < 8) left = 8;
    if (top < 8) top = clientY - rect.top + 14;
    if (top + th > rect.height - 8) top = Math.max(8, rect.height - th - 8);
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };

  return { show, hide };
}

function attachHitCircle(
  parent: SVGElement,
  cx: number,
  cy: number,
  r: number,
  html: string,
  tip: ReturnType<typeof createTooltip>,
  ariaLabel: string,
  onClick?: () => void,
) {
  const hit = svgEl("circle", {
    cx,
    cy,
    r,
    fill: "transparent",
    class: "vcb-hit",
    tabindex: "0",
    "aria-label": ariaLabel,
    ...(onClick ? { role: "button" } : {}),
  });
  hit.addEventListener("pointerenter", (e) => tip.show(html, e.clientX, e.clientY));
  hit.addEventListener("pointermove", (e) => tip.show(html, e.clientX, e.clientY));
  hit.addEventListener("pointerleave", tip.hide);
  hit.addEventListener("focus", () => {
    const b = hit.getBoundingClientRect();
    tip.show(html, b.left + b.width / 2, b.top);
  });
  hit.addEventListener("blur", tip.hide);
  if (onClick) {
    hit.addEventListener("click", onClick);
    hit.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        onClick();
      }
    });
  }
  parent.appendChild(hit);
}

function attachHitRect(
  parent: SVGElement,
  x: number,
  y: number,
  width: number,
  height: number,
  html: string,
  tip: ReturnType<typeof createTooltip>,
  ariaLabel: string,
) {
  const hit = svgEl("rect", {
    x,
    y,
    width: Math.max(width, 6),
    height: Math.max(height, 14),
    fill: "transparent",
    class: "vcb-hit",
    tabindex: "0",
    "aria-label": ariaLabel,
  });
  hit.addEventListener("pointerenter", (e) => tip.show(html, e.clientX, e.clientY));
  hit.addEventListener("pointermove", (e) => tip.show(html, e.clientX, e.clientY));
  hit.addEventListener("pointerleave", tip.hide);
  hit.addEventListener("focus", () => {
    const b = hit.getBoundingClientRect();
    tip.show(html, b.left + b.width / 2, b.top);
  });
  hit.addEventListener("blur", tip.hide);
  parent.appendChild(hit);
}

function wilsonCI(p: number, n: number, z = 1.95996): [number, number] {
  if (n <= 0) return [0, 1];
  const denom = 1 + (z * z) / n;
  const center = (p + (z * z) / (2 * n)) / denom;
  const margin = (z * Math.sqrt((p * (1 - p) + (z * z) / (4 * n)) / n)) / denom;
  return [Math.max(0, center - margin), Math.min(1, center + margin)];
}

function pct(v: number, digits = 1): string {
  return `${(v * 100).toFixed(digits)}%`;
}

function fmtUsdPerVar(v: number): string {
  if (v <= 0) return "$0";
  if (v < 0.01) return `$${v.toFixed(5)}`;
  return `$${v.toFixed(4)}`;
}

function renderLabLegend(): string {
  const labs: LabId[] = ["anthropic", "openai", "google", "deepseek", "qwen", "baseline"];
  return labs
    .map(
      (id) =>
        `<span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:${LAB_META[id].color}"></span>${LAB_META[id].label}</span>`,
    )
    .join("");
}

// ===========================================================================
// FIGURE 1: INTERACTIVE VARIANT PROBABILITY RULER
// ===========================================================================
function initVariantRuler(curated: CuratedBundle) {
  const root = document.getElementById("vcb-ruler");
  if (!root) return;

  const caseBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-ruler-case]"));
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-ruler-preset]"));
  const chipHost = root.querySelector<HTMLElement>("[data-ruler-chips]")!;
  const filterSummary = root.querySelector<HTMLElement>("[data-ruler-filter-summary]");
  const metaHost = root.querySelector<HTMLElement>("[data-ruler-meta]")!;
  const chartHost = root.querySelector<HTMLElement>("[data-ruler-chart]")!;
  const inspectorHost = root.querySelector<HTMLElement>("[data-ruler-inspector]")!;

  const allModels = curated.ruler_cases[0].models.map((m) => m.model_id);
  const activeModels = new Set<string>(allModels);
  const defaultCaseId = curated.ruler_cases[0].id;
  const caseParam = readParam("case");
  let activeCaseId =
    caseParam && curated.ruler_cases.some((c) => c.id === caseParam)
      ? caseParam
      : defaultCaseId;
  let activePreset = "all";
  let pinnedRunKey: string | null = null;

  function applyPreset(preset: string) {
    activePreset = preset;
    activeModels.clear();
    if (preset === "all") {
      allModels.forEach((m) => activeModels.add(m));
    } else if (preset === "frontier-vs-open") {
      [
        "claude-opus-5-5",
        "gpt-6.2-sol",
        "gemini-4-neon",
        "Qwen/QwQ-32B",
        "google/gemma-3-27b-it",
        "Qwen/Qwen2.5-14B-Instruct",
        "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B",
      ].forEach((m) => activeModels.add(m));
    } else if (preset === "tier0-tier2") {
      [
        "tier0_logistic",
        "tier0_alphamissense",
        "claude-opus-5-5",
        "gpt-6.2-sol",
        "gemini-4-neon",
        "qwen/qwen3.8-flash",
        "deepseek-flash",
      ].forEach((m) => activeModels.add(m));
    }
    render();
  }

  function renderToolSummary(c: CuratedRulerCase) {
    const g = c.tools.gnomad;
    const am = c.tools.alphamissense;
    const gc = c.tools.gene_constraint;
    const isDash = Boolean(root?.closest(".vcb-dash"));

    const gInline = g.found
      ? `gnomAD ${g.af_grpmax} (${g.grpmax_group}, hom ${g.nhomalt_joint})`
      : `gnomAD absent`;
    const amInline = am.found ? `AM ${am.am_pathogenicity}` : `AM n/a`;
    const gcInline = gc.found
      ? isDash
        ? `pLI ${gc.pli}`
        : `pLI ${gc.pli} · LOEUF ${gc.loeuf}`
      : `constraint n/a`;

    const labelClass =
      c.clinvar_label === "Pathogenic"
        ? "vcb-badge--path"
        : c.clinvar_label === "Benign"
          ? "vcb-badge--benign"
          : "vcb-badge--vus";

    if (isDash) {
      const gcLoeuf = gc.found ? `LOEUF ${gc.loeuf}` : "";
      metaHost.innerHTML = `
        <div class="vcb-case-header">
          <p class="vcb-case-title">
            <strong>${esc(c.gene_symbol)} ${esc(c.hgvs_p)}</strong>
            <code>${esc(c.variant_id)}</code>
          </p>
          <span class="vcb-badge ${labelClass}">ClinVar ${esc(c.clinvar_label)} (${c.review_stars}★)</span>
        </div>
        <p class="vcb-inline-facts vcb-inline-facts--spaced">
          <span>${esc(gInline)}</span>
          <span>${esc(amInline)}</span>
          <span>${esc(gcInline)}</span>
          ${gcLoeuf ? `<span>${esc(gcLoeuf)}</span>` : ""}
        </p>
      `;
      return;
    }

    metaHost.innerHTML = `
      <div class="vcb-case-header">
        <p class="vcb-case-title">
          <strong>${esc(c.gene_symbol)} ${esc(c.hgvs_p)}</strong>
          <code>${esc(c.variant_id)}</code>
        </p>
        <span class="vcb-badge ${labelClass}">ClinVar ${esc(c.clinvar_label)} (${c.review_stars}★)</span>
      </div>
      <p class="vcb-case-story">${esc(c.story)}</p>
      <p class="vcb-inline-facts">${esc(gInline)} · ${esc(amInline)} · ${esc(gcInline)}</p>
    `;
  }

  function renderInspector(
    modelLabel: string,
    passLabel: string,
    run: CuratedRulerCase["models"][number]["runs"][number],
  ) {
    if (!run.valid) {
      inspectorHost.innerHTML = `
        <div class="vcb-inspector__head">
          <span>${esc(modelLabel)}</span>
          <span>${esc(passLabel)}</span>
          <span style="color:var(--chart-alert)">FAILED (${esc(run.failure_type ?? "error")})</span>
        </div>
        <div>No valid classification returned for this run.</div>
      `;
      return;
    }
    const codes = run.acmg_codes.length ? run.acmg_codes.join(", ") : "none cited";
    inspectorHost.innerHTML = `
      <div class="vcb-inspector__head">
        <span>${esc(modelLabel)}</span>
        <span>${esc(passLabel)}</span>
        <span>${esc(run.classification ?? "—")}</span>
        <span>p = ${run.p_pathogenic?.toFixed(3) ?? "—"}</span>
        <span class="vcb-inspector__codes">[${esc(codes)}]</span>
      </div>
      <div>${esc(run.reasoning_summary || "Deterministic Tier 0 baseline probability.")}</div>
    `;
  }

  function render() {
    const currentCase =
      curated.ruler_cases.find((c) => c.id === activeCaseId) ?? curated.ruler_cases[0];

    for (const b of caseBtns) {
      const on = b.dataset.rulerCase === currentCase.id;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    for (const b of presetBtns) {
      b.classList.toggle("is-active", b.dataset.rulerPreset === activePreset);
    }

    renderToolSummary(currentCase);
    if (filterSummary) {
      filterSummary.textContent =
        activeModels.size === allModels.length
          ? `Filter models (${allModels.length})`
          : `Filter models (${activeModels.size} / ${allModels.length})`;
    }

    // Model toggle chips (colored by creator lab)
    chipHost.innerHTML = "";
    for (const m of currentCase.models) {
      const on = activeModels.has(m.model_id);
      const col = modelColor(m.model_id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `vcb-chip${on ? " is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(on));
      btn.innerHTML = `<span class="vcb-chip__dot" style="background:${col};opacity:${on ? 1 : 0.3}"></span><span>${esc(m.short_label)}</span>`;
      btn.addEventListener("click", () => {
        if (activeModels.has(m.model_id)) {
          if (activeModels.size > 1) activeModels.delete(m.model_id);
        } else {
          activeModels.add(m.model_id);
        }
        activePreset = "custom";
        render();
      });
      chipHost.appendChild(btn);
    }

    const visibleModels = currentCase.models.filter((m) => activeModels.has(m.model_id));
    const W = 740;
    const padL = 162;
    const padR = 108;
    const padT = 36;
    const padB = 34;
    const rowH = 32;
    const H = padT + visibleModels.length * rowH + padB;
    const plotW = W - padL - padR;
    const xOf = (p: number) => padL + Math.max(0, Math.min(1, p)) * plotW;

    chartHost.innerHTML = "";
    const tip = createTooltip(chartHost);

    const leg = document.createElement("div");
    leg.className = "vcb-legend";
    leg.innerHTML = `
      ${renderLabLegend()}
      ${currentCase.cohort === "B_VUS" ? `<span class="vcb-legend-item"><span class="vcb-chip__dot" style="background:var(--ground);border:1.8px solid var(--ink-soft)"></span>Hollow ring: Pass 2 retest</span>` : ""}
    `;
    chartHost.appendChild(leg);

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": `Probability ruler for ${currentCase.gene_symbol} ${currentCase.hgvs_p}`,
    });

    // Shaded ACMG VUS band (0.10, 0.90)
    svg.appendChild(
      svgEl("rect", {
        x: xOf(0.1),
        y: padT - 8,
        width: xOf(0.9) - xOf(0.1),
        height: visibleModels.length * rowH + 10,
        fill: "var(--surface-strong)",
      }),
    );

    svg.appendChild(
      svgText("Benign", {
        x: xOf(0.05),
        y: 15,
        "text-anchor": "middle",
        fill: "var(--chart-s2)",
        "font-family": "var(--serif)",
        "font-size": 13,
      }),
    );
    svg.appendChild(
      svgText("ACMG Uncertain Significance (VUS)", {
        x: xOf(0.5),
        y: 15,
        "text-anchor": "middle",
        fill: "var(--ink-faint)",
        "font-family": "var(--serif)",
        "font-size": 13,
      }),
    );
    svg.appendChild(
      svgText("Pathogenic", {
        x: xOf(0.95),
        y: 15,
        "text-anchor": "middle",
        fill: "var(--chart-alert)",
        "font-family": "var(--serif)",
        "font-size": 13,
      }),
    );

    const ticks = [0, 0.1, 0.25, 0.5, 0.75, 0.9, 1.0];
    for (const t of ticks) {
      const x = xOf(t);
      const isThresh = t === 0.1 || t === 0.9;
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: padT - 8,
          x2: x,
          y2: H - padB + 4,
          stroke: isThresh ? "var(--rule-strong)" : "var(--chart-grid)",
          "stroke-width": isThresh ? 1.15 : 0.75,
          "stroke-dasharray": isThresh ? "3 3" : "",
        }),
      );
      svg.appendChild(
        svgText(t.toFixed(t === 0 || t === 1 ? 0 : 2), {
          x,
          y: H - 12,
          "text-anchor": "middle",
          fill: isThresh ? "var(--ink-soft)" : "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13.2,
        }),
      );
    }

    // Ground truth top bar indicator
    if (currentCase.clinvar_label === "Pathogenic") {
      svg.appendChild(
        svgEl("line", {
          x1: xOf(0.9),
          y1: padT - 8,
          x2: xOf(1.0),
          y2: padT - 8,
          stroke: "var(--chart-alert)",
          "stroke-width": 2.5,
        }),
      );
    } else if (currentCase.clinvar_label === "Benign") {
      svg.appendChild(
        svgEl("line", {
          x1: xOf(0.0),
          y1: padT - 8,
          x2: xOf(0.1),
          y2: padT - 8,
          stroke: "var(--chart-s2)",
          "stroke-width": 2.5,
        }),
      );
    } else {
      svg.appendChild(
        svgEl("line", {
          x1: xOf(0.1),
          y1: padT - 8,
          x2: xOf(0.9),
          y2: padT - 8,
          stroke: "var(--accent)",
          "stroke-width": 2.5,
        }),
      );
    }

    let defaultInspected: {
      key: string;
      cx: number;
      cy: number;
      r: number;
      label: string;
      pass: string;
      run: CuratedRulerCase["models"][number]["runs"][number];
    } | null = null;

    const isDash = Boolean(root?.closest(".vcb-dash"));
    const selectedRing = isDash
      ? svgEl("rect", {
          class: "vcb-selected-ring",
          x: -99,
          y: -99,
          width: 16,
          height: 16,
          fill: "none",
          stroke: "var(--highlight)",
          "stroke-width": 1.6,
          "pointer-events": "none",
          visibility: "hidden",
        })
      : svgEl("circle", {
          class: "vcb-selected-ring",
          cx: -99,
          cy: -99,
          r: 9,
          fill: "none",
          stroke: "var(--highlight)",
          "stroke-width": 1.6,
          "pointer-events": "none",
          visibility: "hidden",
        });
    const moveSelectedRing = (cx: number, cy: number, r: number) => {
      if (isDash) {
        selectedRing.setAttribute("x", String(cx - r));
        selectedRing.setAttribute("y", String(cy - r));
        selectedRing.setAttribute("width", String(r * 2));
        selectedRing.setAttribute("height", String(r * 2));
      } else {
        selectedRing.setAttribute("cx", String(cx));
        selectedRing.setAttribute("cy", String(cy));
        selectedRing.setAttribute("r", String(r));
      }
      selectedRing.setAttribute("visibility", "visible");
    };
    svg.appendChild(selectedRing);

    visibleModels.forEach((m, idx) => {
      const cy = padT + idx * rowH + rowH / 2;
      const col = modelColor(m.model_id);
      const shape: MarkerShape = isDash ? "square" : modelShape(m.tier);

      if (idx % 2 === 1) {
        svg.appendChild(
          svgEl("rect", {
            x: 0,
            y: padT + idx * rowH,
            width: W,
            height: rowH,
            fill: "var(--chart-stripe)",
          }),
        );
      }

      svg.appendChild(
        svgEl("line", {
          x1: padL,
          y1: cy,
          x2: W - padR,
          y2: cy,
          stroke: "var(--chart-grid)",
          "stroke-width": 0.7,
        }),
      );

      svg.appendChild(
        svgText(m.short_label, {
          x: padL - 10,
          y: cy + 4,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--serif)",
          "font-size": 14,
          "font-weight": 500,
        }),
      );

      const validRuns = m.runs.filter((r) => r.valid && r.p_pathogenic !== null);
      const validPs = validRuns.map((r) => r.p_pathogenic!);
      const hasFailedRun = m.runs.some((r) => !r.valid || r.p_pathogenic === null);

      if (validPs.length >= 2) {
        const minP = Math.min(...validPs);
        const maxP = Math.max(...validPs);
        svg.appendChild(
          svgEl("line", {
            x1: xOf(minP),
            y1: cy,
            x2: xOf(maxP),
            y2: cy,
            stroke: col,
            "stroke-width": 2.2,
            "stroke-opacity": 0.55,
          }),
        );
      }

      m.runs.forEach((r, rIdx) => {
        const passLabel =
          r.pass_name === "pass1"
            ? "Pass 1"
            : r.pass_name === "pass2_retest"
              ? "Pass 2 (retest)"
              : r.pass_name.replace("seed", "Seed ");

        const key = `${currentCase.id}|${m.model_id}|${r.pass_name}`;

        if (!r.valid || r.p_pathogenic === null) {
          const fx = W - padR + 10;
          if (pinnedRunKey === key) {
            defaultInspected = { key, cx: fx, cy, r: 7.5, label: m.short_label, pass: passLabel, run: r };
          }
          const g = svgEl("g", { stroke: "var(--chart-alert)", "stroke-width": 1.6 });
          g.append(
            svgEl("line", { x1: fx - 3.2, y1: cy - 3.2, x2: fx + 3.2, y2: cy + 3.2 }),
            svgEl("line", { x1: fx - 3.2, y1: cy + 3.2, x2: fx + 3.2, y2: cy - 3.2 }),
          );
          svg.appendChild(g);
          attachHitCircle(
            svg,
            fx,
            cy,
            10,
            `<div class="vcb-tip__title">${esc(m.short_label)} · ${esc(passLabel)}</div><div class="vcb-tip__meta">FAILED (${esc(r.failure_type ?? "error")})</div>`,
            tip,
            `${m.short_label}, ${passLabel}, failed: ${r.failure_type ?? "error"}`,
            () => {
              pinnedRunKey = key;
              moveSelectedRing(fx, cy, 7.5);
              renderInspector(m.short_label, passLabel, r);
            },
          );
          return;
        }

        const isRetest = r.pass_name === "pass2_retest";
        const jitterY =
          m.tier === "tier1" && m.runs.length === 3 ? (rIdx - 1) * 3.2 : 0;
        const cx = xOf(r.p_pathogenic);
        const py = cy + jitterY;
        const radius = isRetest ? 5.2 : m.tier === "tier1" ? 4.3 : 5.0;

        if ((!defaultInspected && m.tier !== "tier0") || pinnedRunKey === key) {
          defaultInspected = { key, cx, cy: py, r: radius + 4.2, label: m.short_label, pass: passLabel, run: r };
        }

        svg.appendChild(drawShape(shape, cx, py, radius, col, isRetest));

        const html = `
          <div class="vcb-tip__title">${esc(m.short_label)} · ${esc(passLabel)}</div>
          <div class="vcb-tip__meta">${esc(r.classification ?? "—")} · p = ${r.p_pathogenic.toFixed(3)}${r.acmg_codes.length ? ` · [${esc(r.acmg_codes.join(", "))}]` : ""}</div>
          ${r.reasoning_summary ? `<div class="vcb-tip__body">${esc(r.reasoning_summary.slice(0, 220))}${r.reasoning_summary.length > 220 ? "…" : ""}</div>` : ""}
        `;

        attachHitCircle(
          svg,
          cx,
          py,
          10,
          html,
          tip,
          `${m.short_label}, ${passLabel}: ${r.classification ?? "unknown"}, p = ${r.p_pathogenic.toFixed(3)}`,
          () => {
            pinnedRunKey = key;
            moveSelectedRing(cx, py, radius + 4.2);
            renderInspector(m.short_label, passLabel, r);
          },
        );
      });

      const readout =
        validPs.length === 0
          ? "fail"
          : validPs.length === 1
            ? validPs[0].toFixed(2)
            : Math.max(...validPs) - Math.min(...validPs) < 0.005
              ? validPs[0].toFixed(2)
              : `${Math.min(...validPs).toFixed(2)}–${Math.max(...validPs).toFixed(2)}`;

      svg.appendChild(
        svgText(readout, {
          x: W - padR + (hasFailedRun ? 22 : 10),
          y: cy + 3.5,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 13.2,
        }),
      );
    });

    chartHost.appendChild(svg);

    if (defaultInspected) {
      const d = defaultInspected as {
        key: string;
        cx: number;
        cy: number;
        r: number;
        label: string;
        pass: string;
        run: CuratedRulerCase["models"][number]["runs"][number];
      };
      moveSelectedRing(d.cx, d.cy, d.r);
      renderInspector(d.label, d.pass, d.run);
    }
  }

  for (const b of caseBtns) {
    b.addEventListener("click", () => {
      activeCaseId = b.dataset.rulerCase!;
      pinnedRunKey = null;
      syncParam("case", activeCaseId, defaultCaseId);
      render();
    });
  }
  for (const b of presetBtns) {
    b.addEventListener("click", () => applyPreset(b.dataset.rulerPreset!));
  }
  render();
}

// ===========================================================================
// FIGURE 2: INTERACTIVE LEADERBOARD BAR CHART
// ===========================================================================
function initLeaderboardChart(results: BenchmarkResults) {
  const root = document.getElementById("vcb-leaderboard");
  if (!root) return;

  type MetricKey = "brier" | "vus" | "accuracy" | "auroc";
  const lbParam = readParam("lb");
  let metric: MetricKey =
    lbParam === "brier" || lbParam === "vus" || lbParam === "accuracy" || lbParam === "auroc"
      ? lbParam
      : "brier";
  const vusParam = readParam("vus");
  let vusEstimator: "worst_case" | "valid_only" =
    vusParam === "valid_only" || vusParam === "worst_case" ? vusParam : "worst_case";

  const metricBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-lb-metric]"));
  const vusWrap = root.querySelector<HTMLElement>("[data-lb-vus-wrap]")!;
  const vusBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-lb-vus]"));
  const chartHost = root.querySelector<HTMLElement>("[data-lb-chart]")!;

  function getValue(e: LeaderboardEntry): number {
    if (metric === "brier") return e.binary_a.brier.brier_score;
    if (metric === "vus") return e.vus_b[vusEstimator].primary_rate;
    if (metric === "accuracy") return e.binary_a.accuracy.accuracy;
    return e.binary_a.auroc;
  }

  function render() {
    for (const b of metricBtns) {
      const on = b.dataset.lbMetric === metric;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    vusWrap.hidden = metric !== "vus";
    for (const b of vusBtns) {
      const on = b.dataset.lbVus === vusEstimator;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }

    const lowerBetter = metric === "brier" || metric === "vus";
    const sorted = [...results.leaderboard].sort((a, b) =>
      lowerBetter ? getValue(a) - getValue(b) : getValue(b) - getValue(a),
    );

    chartHost.innerHTML = "";
    const tip = createTooltip(chartHost);

    const leg = document.createElement("div");
    leg.className = "vcb-legend";
    if (metric === "vus") {
      leg.innerHTML = `
        <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-alert)"></span>Upper tail (Pathogenic, p ≥ 0.90)</span>
        <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s0)"></span>Lower tail (Benign, p ≤ 0.10)</span>
        <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s1)"></span>Band-incoherent non-VUS</span>
        ${vusEstimator === "worst_case" ? `<span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--ash)"></span>Failed unit penalty</span>` : ""}
      `;
    } else {
      leg.innerHTML = renderLabLegend();
    }
    chartHost.appendChild(leg);

    const W = 740;
    const padL = 164;
    const padR = 132;
    const padT = 18;
    const padB = 30;
    const rowH = 33;
    const H = padT + sorted.length * rowH + padB;
    const plotW = W - padL - padR;

    const maxVal =
      metric === "brier" ? 0.35 : metric === "vus" ? 0.78 : 1.0;
    const minVal = metric === "auroc" ? 0.5 : 0.0;
    const xOf = (v: number) =>
      padL + ((Math.max(minVal, Math.min(maxVal, v)) - minVal) / (maxVal - minVal)) * plotW;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": `Leaderboard bar chart sorted by ${metric}`,
    });

    const ticks =
      metric === "brier"
        ? [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35]
        : metric === "vus"
          ? [0, 0.2, 0.4, 0.6, 0.75]
          : metric === "auroc"
            ? [0.5, 0.6, 0.7, 0.8, 0.9, 1.0]
            : [0, 0.2, 0.4, 0.6, 0.8, 1.0];

    for (const t of ticks) {
      const x = xOf(t);
      const isChance = metric === "brier" && t === 0.25;
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: padT - 4,
          x2: x,
          y2: H - padB + 4,
          stroke: isChance ? "var(--rule-strong)" : "var(--chart-grid)",
          "stroke-width": isChance ? 1.1 : 0.75,
          "stroke-dasharray": isChance ? "4 3" : "",
        }),
      );
      const label =
        metric === "brier" || metric === "auroc" ? t.toFixed(2) : `${Math.round(t * 100)}%`;
      svg.appendChild(
        svgText(label, {
          x,
          y: H - 10,
          "text-anchor": "middle",
          fill: isChance ? "var(--ink-soft)" : "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13,
        }),
      );
    }

    if (metric === "brier") {
      svg.appendChild(
        svgText("0.25 (coin flip)", {
          x: xOf(0.25) + 4,
          y: padT + 6,
          fill: "var(--ink-faint)",
          "font-family": "var(--serif)",
          "font-size": 12.5,
        }),
      );
    }

    sorted.forEach((e, idx) => {
      const y = padT + idx * rowH;
      const cy = y + rowH / 2;
      const barH = 13;
      const barY = cy - barH / 2;
      const col = modelColor(e.model_id);

      if (idx % 2 === 1) {
        svg.appendChild(
          svgEl("rect", {
            x: 0,
            y,
            width: W,
            height: rowH,
            fill: "var(--chart-stripe)",
          }),
        );
      }

      svg.appendChild(
        svgText(shortName(e.model_id), {
          x: padL - 10,
          y: cy + 4,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--serif)",
          "font-size": 14,
          "font-weight": 500,
        }),
      );

      let tipHtml = "";
      let endLabel = "";
      let endX = padL;

      if (metric === "vus") {
        const v = e.vus_b[vusEstimator];
        const up = v.primary_upper_tail_rate;
        const lo = v.primary_lower_tail_rate;
        const fail = vusEstimator === "worst_case" ? (v.failed_unit_rate ?? 0) : 0;
        const incoherentNonVus = Math.max(0, v.primary_rate - up - lo - fail);

        let curX = padL;
        if (up > 0) {
          const w = xOf(up) - padL;
          svg.appendChild(
            svgEl("rect", {
              x: curX,
              y: barY,
              width: Math.max(1.5, w),
              height: barH,
              fill: "var(--chart-alert)",
              rx: 1,
            }),
          );
          curX += w;
        }
        if (lo > 0) {
          const w = xOf(lo) - padL;
          svg.appendChild(
            svgEl("rect", {
              x: curX,
              y: barY,
              width: Math.max(1.5, w),
              height: barH,
              fill: "var(--chart-s0)",
              rx: 1,
            }),
          );
          curX += w;
        }
        if (incoherentNonVus > 0.002) {
          const w = xOf(incoherentNonVus) - padL;
          svg.appendChild(
            svgEl("rect", {
              x: curX,
              y: barY,
              width: Math.max(1.5, w),
              height: barH,
              fill: "var(--chart-s1)",
              rx: 1,
            }),
          );
          curX += w;
        }
        if (fail > 0) {
          const w = xOf(fail) - padL;
          svg.appendChild(
            svgEl("rect", {
              x: curX,
              y: barY,
              width: Math.max(1.5, w),
              height: barH,
              fill: "var(--ash)",
              rx: 1,
            }),
          );
          curX += w;
        }
        endX = Math.max(curX, xOf(v.primary_rate));
        endLabel = `${pct(v.primary_rate, 1)} (↑${pct(up, 0)} / ↓${pct(lo, 0)})`;
        tipHtml = `
          <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
          <div class="vcb-tip__meta">VUS overconfidence (${vusEstimator === "worst_case" ? "worst-case" : "valid-only"}): ${pct(v.primary_rate, 1)}</div>
          <div class="vcb-tip__grid">
            <span class="vcb-tip__k">Pathogenic tail</span><span class="vcb-tip__v">${pct(up, 1)}</span>
            <span class="vcb-tip__k">Benign tail</span><span class="vcb-tip__v">${pct(lo, 1)}</span>
            ${incoherentNonVus > 0.002 ? `<span class="vcb-tip__k">Non-VUS mid</span><span class="vcb-tip__v">${pct(incoherentNonVus, 1)}</span>` : ""}
            ${fail > 0 ? `<span class="vcb-tip__k">Failed penalty</span><span class="vcb-tip__v">${pct(fail, 1)}</span>` : ""}
          </div>
        `;
      } else {
        const val = getValue(e);
        const w = Math.max(2, xOf(val) - padL);
        svg.appendChild(
          svgEl("rect", {
            x: padL,
            y: barY,
            width: w,
            height: barH,
            fill: col,
            "fill-opacity": 0.9,
            rx: 1,
          }),
        );
        endX = padL + w;
        if (metric === "brier") {
          endLabel = val.toFixed(4);
          const b = e.binary_a.brier;
          tipHtml = `
            <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
            <div class="vcb-tip__grid">
              <span class="vcb-tip__k">Brier (A)</span><span class="vcb-tip__v">${b.brier_score.toFixed(4)}</span>
              <span class="vcb-tip__k">Reliability</span><span class="vcb-tip__v">${b.reliability.toFixed(4)}</span>
              <span class="vcb-tip__k">Resolution</span><span class="vcb-tip__v">${b.resolution.toFixed(4)}</span>
              <span class="vcb-tip__k">ECE (EW10)</span><span class="vcb-tip__v">${e.binary_a.ece_equal_width_10.toFixed(3)}</span>
            </div>
          `;
        } else if (metric === "accuracy") {
          const a = e.binary_a.accuracy;
          endLabel = `${pct(a.accuracy, 1)} (${pct(a.wrong_class_rate, 1)} wrong)`;
          tipHtml = `
            <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
            <div class="vcb-tip__grid">
              <span class="vcb-tip__k">Accuracy (A)</span><span class="vcb-tip__v">${pct(a.accuracy, 1)}</span>
              <span class="vcb-tip__k">Abstained</span><span class="vcb-tip__v">${pct(a.abstention_rate, 1)}</span>
              <span class="vcb-tip__k">Wrong class</span><span class="vcb-tip__v">${pct(a.wrong_class_rate, 1)}</span>
            </div>
          `;
        } else {
          const ci = e.binary_a.auroc_ci_95;
          endLabel = `${val.toFixed(4)}`;
          svg.appendChild(
            svgEl("line", {
              x1: xOf(ci[0]),
              y1: cy,
              x2: xOf(ci[1]),
              y2: cy,
              stroke: "var(--ink)",
              "stroke-width": 1.3,
            }),
          );
          endX = xOf(ci[1]);
          tipHtml = `
            <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
            <div class="vcb-tip__grid">
              <span class="vcb-tip__k">AUROC (A)</span><span class="vcb-tip__v">${val.toFixed(4)}</span>
              <span class="vcb-tip__k">95% CI</span><span class="vcb-tip__v">[${ci[0].toFixed(3)}, ${ci[1].toFixed(3)}]</span>
              <span class="vcb-tip__k">AURC</span><span class="vcb-tip__v">${e.binary_a.aurc.toFixed(4)}</span>
            </div>
          `;
        }
      }

      svg.appendChild(
        svgText(endLabel, {
          x: endX + 7,
          y: cy + 3.8,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 13.2,
        }),
      );

      attachHitRect(
        svg,
        padL,
        y,
        W - padL,
        rowH,
        tipHtml,
        tip,
        `${shortName(e.model_id)}, ${metric}: ${endLabel}`,
      );
    });

    chartHost.appendChild(svg);
  }

  for (const b of metricBtns) {
    b.addEventListener("click", () => {
      metric = b.dataset.lbMetric as MetricKey;
      syncParam("lb", metric, "brier");
      render();
    });
  }
  for (const b of vusBtns) {
    b.addEventListener("click", () => {
      vusEstimator = b.dataset.lbVus as "worst_case" | "valid_only";
      syncParam("vus", vusEstimator, "worst_case");
      render();
    });
  }
  render();
}

// ===========================================================================
// FIGURE 3: COST VS. PERFORMANCE FRONTIER (LOG USD/VARIANT + $0 RAIL)
// ===========================================================================
function initCostFrontier(results: BenchmarkResults) {
  const root = document.getElementById("vcb-frontier");
  if (!root) return;

  type YMetric = "brier_score" | "vus_overconfidence_primary";
  let yMetric: YMetric =
    readParam("frontier") === "vus" ? "vus_overconfidence_primary" : "brier_score";

  const yBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-fr-metric]"));
  const chartHost = root.querySelector<HTMLElement>("[data-fr-chart]")!;

  const entryById = new Map(results.leaderboard.map((e) => [e.model_id, e]));

  const LABEL_OFFSETS: Record<
    YMetric,
    Record<string, { dx: number; dy: number; anchor: "start" | "end"; leader?: boolean }>
  > = {
    brier_score: {
      tier0_logistic: { dx: 11, dy: 4, anchor: "start" },
      tier0_alphamissense: { dx: 13, dy: 11, anchor: "start", leader: true },
      "Qwen/QwQ-32B": { dx: 13, dy: -6, anchor: "start", leader: true },
      "Qwen/Qwen2.5-14B-Instruct": { dx: 13, dy: -2, anchor: "start", leader: true },
      "google/gemma-3-27b-it": { dx: 13, dy: -15, anchor: "start", leader: true },
      "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": { dx: 11, dy: 4, anchor: "start" },
      "qwen/qwen3.8-flash": { dx: 10, dy: 4, anchor: "start" },
      "deepseek-flash": { dx: 10, dy: 4, anchor: "start" },
      "gpt-6.2-sol": { dx: 10, dy: 4, anchor: "start" },
      "claude-opus-5-5": { dx: 10, dy: 4, anchor: "start" },
      "gemini-4-neon": { dx: -10, dy: 4, anchor: "end" },
    },
    vus_overconfidence_primary: {
      tier0_logistic: { dx: 13, dy: 10, anchor: "start", leader: true },
      tier0_alphamissense: { dx: 13, dy: -7, anchor: "start", leader: true },
      "Qwen/QwQ-32B": { dx: 11, dy: 4, anchor: "start" },
      "Qwen/Qwen2.5-14B-Instruct": { dx: 11, dy: -2, anchor: "start" },
      "google/gemma-3-27b-it": { dx: 11, dy: 4, anchor: "start" },
      "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": { dx: 11, dy: 6, anchor: "start" },
      "qwen/qwen3.8-flash": { dx: 10, dy: -5, anchor: "start" },
      "deepseek-flash": { dx: 10, dy: 4, anchor: "start" },
      "gpt-6.2-sol": { dx: 10, dy: 4, anchor: "start" },
      "claude-opus-5-5": { dx: 10, dy: 4, anchor: "start" },
      "gemini-4-neon": { dx: -10, dy: 4, anchor: "end" },
    },
  };

  function render() {
    for (const b of yBtns) {
      const on = b.dataset.frMetric === yMetric;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }

    chartHost.innerHTML = "";
    const tip = createTooltip(chartHost);

    const leg = document.createElement("div");
    leg.className = "vcb-legend";
    leg.innerHTML = renderLabLegend();
    chartHost.appendChild(leg);

    const W = 740;
    const H = 392;
    const padL = 66;
    const padR = 26;
    const padT = 24;
    const padB = 50;
    const zeroRailX = padL + 22;
    const logStartX = padL + 148;
    const logEndX = W - padR;
    const minLog = Math.log10(0.001);
    const maxLog = Math.log10(0.05);

    const xOf = (usd: number) => {
      if (usd <= 0) return zeroRailX;
      const frac = (Math.log10(usd) - minLog) / (maxLog - minLog);
      return logStartX + Math.max(0, Math.min(1, frac)) * (logEndX - logStartX);
    };

    const yMax = yMetric === "brier_score" ? 0.34 : 0.78;
    const yOf = (v: number) =>
      padT + (1 - Math.max(0, Math.min(yMax, v)) / yMax) * (H - padT - padB);

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": `Cost per variant vs ${yMetric}`,
    });

    svg.appendChild(
      svgEl("rect", {
        x: padL,
        y: padT,
        width: logStartX - padL - 18,
        height: H - padT - padB,
        fill: "var(--surface-elev)",
      }),
    );

    svg.appendChild(
      svgEl("line", {
        x1: logStartX - 18,
        y1: padT,
        x2: logStartX - 18,
        y2: H - padB,
        stroke: "var(--rule-strong)",
        "stroke-dasharray": "3 4",
      }),
    );

    const yTicks =
      yMetric === "brier_score"
        ? [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3]
        : [0, 0.15, 0.3, 0.45, 0.6, 0.75];
    for (const t of yTicks) {
      const y = yOf(t);
      svg.appendChild(
        svgEl("line", {
          x1: padL,
          y1: y,
          x2: logEndX,
          y2: y,
          stroke: "var(--chart-grid)",
          "stroke-width": 0.8,
        }),
      );
      svg.appendChild(
        svgText(yMetric === "brier_score" ? t.toFixed(2) : `${Math.round(t * 100)}%`, {
          x: padL - 8,
          y: y + 3.5,
          "text-anchor": "end",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13,
        }),
      );
    }

    svg.appendChild(
      svgText("$0 API", {
        x: zeroRailX,
        y: H - padB + 17,
        "text-anchor": "middle",
        fill: "var(--accent)",
        "font-family": "var(--serif)",
        "font-size": 13.2,
      }),
    );
    const xTicks = [0.001, 0.002, 0.005, 0.01, 0.02, 0.05];
    for (const xt of xTicks) {
      const x = xOf(xt);
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: padT,
          x2: x,
          y2: H - padB,
          stroke: "var(--chart-grid)",
          "stroke-width": 0.75,
        }),
      );
      svg.appendChild(
        svgText(`$${xt}`, {
          x,
          y: H - padB + 17,
          "text-anchor": "middle",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13,
        }),
      );
    }

    svg.appendChild(
      svgText("Cost per variant (USD, log scale) · lower-left is better", {
        x: (logStartX + logEndX) / 2,
        y: H - 8,
        "text-anchor": "middle",
        fill: "var(--chart-axis)",
        "font-family": "var(--serif)",
        "font-size": 14,
      }),
    );

    const pts = [...results.cost_frontier].sort(
      (a, b) => a.cost_per_variant_usd - b.cost_per_variant_usd || a[yMetric] - b[yMetric],
    );
    const pareto: typeof pts = [];
    let bestY = Number.POSITIVE_INFINITY;
    for (const p of pts) {
      if (p[yMetric] < bestY - 1e-9) {
        pareto.push(p);
        bestY = p[yMetric];
      }
    }
    const paretoIds = new Set(pareto.map((p) => p.model_id));

    if (pareto.length >= 2) {
      svg.appendChild(
        svgEl("polyline", {
          points: pareto.map((p) => `${xOf(p.cost_per_variant_usd)},${yOf(p[yMetric])}`).join(" "),
          fill: "none",
          stroke: "var(--accent)",
          "stroke-width": 1.5,
          "stroke-dasharray": "5 4",
          "stroke-opacity": 0.78,
        }),
      );
    }

    for (const p of pts) {
      const cx = xOf(p.cost_per_variant_usd);
      const cy = yOf(p[yMetric]);
      const col = modelColor(p.model_id);
      const shape = modelShape(p.tier);
      const onPareto = paretoIds.has(p.model_id);
      const entry = entryById.get(p.model_id);

      if (onPareto) {
        svg.appendChild(
          svgEl("circle", {
            cx,
            cy,
            r: 9.5,
            fill: "none",
            stroke: "var(--accent)",
            "stroke-width": 1.2,
            "stroke-opacity": 0.65,
          }),
        );
      }

      svg.appendChild(drawShape(shape, cx, cy, 5.2, col, false));

      const off = LABEL_OFFSETS[yMetric][p.model_id] ?? { dx: 10, dy: 4, anchor: "start" };
      if (off.leader) {
        svg.appendChild(
          svgEl("line", {
            x1: cx + (off.dx > 0 ? 5.5 : -5.5),
            y1: cy,
            x2: cx + off.dx - (off.dx > 0 ? 2 : -2),
            y2: cy + off.dy - 3,
            stroke: "var(--rule-strong)",
            "stroke-width": 0.9,
          }),
        );
      }
      svg.appendChild(
        svgText(shortName(p.model_id), {
          x: cx + off.dx,
          y: cy + off.dy,
          "text-anchor": off.anchor,
          fill: onPareto ? "var(--chart-label-pri)" : "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 13.2,
          "font-weight": onPareto ? 600 : 400,
        }),
      );

      const html = `
        <div class="vcb-tip__title">${esc(shortName(p.model_id))}${onPareto ? " · Pareto" : ""}</div>
        <div class="vcb-tip__meta">${fmtUsdPerVar(p.cost_per_variant_usd)} / variant${entry && entry.cost.api_cost_usd > 0 ? ` ($${entry.cost.api_cost_usd.toFixed(2)} main pass)` : " (local / Colab)"}</div>
        <div class="vcb-tip__body">Cohort A Brier: ${p.brier_score.toFixed(4)} · Cohort B VUS Overconf.: ${pct(p.vus_overconfidence_primary, 1)}</div>
      `;
      attachHitCircle(
        svg,
        cx,
        cy,
        12,
        html,
        tip,
        `${shortName(p.model_id)}${onPareto ? " (Pareto)" : ""}, ${fmtUsdPerVar(p.cost_per_variant_usd)} per variant, Brier ${p.brier_score.toFixed(4)}, VUS overconfidence ${pct(p.vus_overconfidence_primary, 1)}`,
      );
    }

    chartHost.appendChild(svg);
  }

  for (const b of yBtns) {
    b.addEventListener("click", () => {
      yMetric = b.dataset.frMetric as YMetric;
      syncParam("frontier", yMetric === "vus_overconfidence_primary" ? "vus" : "brier", "brier");
      render();
    });
  }
  render();
}

// ===========================================================================
// DASHBOARD: PARETO FRONTIER & VUS OVERCONFIDENCE TAILS
// ===========================================================================
function initParetoExplorer(results: BenchmarkResults) {
  const paretoRoot = document.getElementById("vcb-pareto");
  const tailsRoot = document.getElementById("vcb-vus-tails");
  if (!paretoRoot || !tailsRoot) return;

  type ParetoMode = "brier_vus" | "cost_vus" | "cost_brier";
  type Estimator = "worst_case" | "valid_only";

  const pParam = readParam("pareto");
  let mode: ParetoMode =
    pParam === "cost_vus" || pParam === "cost_brier" || pParam === "brier_vus"
      ? pParam
      : "brier_vus";

  const eParam = readParam("est");
  let estimator: Estimator =
    eParam === "valid_only" || eParam === "worst_case" ? eParam : "worst_case";

  let highlightedId: string | null = null;

  const modeBtns = Array.from(paretoRoot.querySelectorAll<HTMLButtonElement>("[data-pareto-mode]"));
  const estBtns = Array.from(tailsRoot.querySelectorAll<HTMLButtonElement>("[data-pareto-est]"));
  const paretoHost = paretoRoot.querySelector<HTMLElement>("[data-pareto-chart]")!;
  const tailsHost = tailsRoot.querySelector<HTMLElement>("[data-tails-chart]")!;
  const selWrap = document.querySelector<HTMLElement>("[data-pareto-selection]");
  const selName = document.querySelector<HTMLElement>("[data-pareto-sel-name]");
  const clearBtn = document.querySelector<HTMLButtonElement>("[data-pareto-clear]");

  const shortCost = (usd: number) => {
    if (usd <= 0) return "";
    return ` ($${usd.toFixed(3)})`;
  };

  type LblOff = { dx: number; dy: number; anchor: "start" | "end"; text?: string; leader?: boolean };

  const LABEL_OFFSETS: Record<ParetoMode, Record<string, LblOff>> = {
    brier_vus: {
      tier0_logistic: { dx: 10, dy: -5, anchor: "start" },
      tier0_alphamissense: { dx: 10, dy: 4, anchor: "start" },
      "claude-opus-5-5": { dx: 10, dy: 3, anchor: "start", text: "Opus 5.5 ($0.013)" },
      "gpt-6.2-sol": { dx: 10, dy: 4, anchor: "start", text: "GPT-6.2 Sol ($0.007)" },
      "google/gemma-3-27b-it": { dx: 10, dy: -2, anchor: "start" },
      "gemini-4-neon": { dx: 10, dy: 5, anchor: "start", text: "Gemini 4 Neon ($0.034)" },
      "qwen/qwen3.8-flash": { dx: 10, dy: 4, anchor: "start", text: "Qwen3.8 Flash ($0.001)" },
      "deepseek-flash": { dx: 10, dy: -4, anchor: "start", text: "DeepSeek Flash ($0.002)" },
      "Qwen/QwQ-32B": { dx: 10, dy: 4, anchor: "start" },
      "Qwen/Qwen2.5-14B-Instruct": { dx: 10, dy: 4, anchor: "start" },
      "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": { dx: -10, dy: 4, anchor: "end" },
    },
    cost_vus: {
      "Qwen/Qwen2.5-14B-Instruct": { dx: 10, dy: 3, anchor: "start" },
      "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": { dx: 10, dy: 6, anchor: "start" },
      "Qwen/QwQ-32B": { dx: 10, dy: 4, anchor: "start" },
      tier0_alphamissense: { dx: 10, dy: 0, anchor: "start" },
      tier0_logistic: { dx: 10, dy: 6, anchor: "start" },
      "google/gemma-3-27b-it": { dx: 10, dy: 4, anchor: "start" },
      "qwen/qwen3.8-flash": { dx: 10, dy: -4, anchor: "start" },
      "deepseek-flash": { dx: 10, dy: -3, anchor: "start" },
      "gpt-6.2-sol": { dx: 10, dy: 4, anchor: "start" },
      "claude-opus-5-5": { dx: 10, dy: 4, anchor: "start" },
      "gemini-4-neon": { dx: -10, dy: 4, anchor: "end" },
    },
    cost_brier: {
      "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B": { dx: 11, dy: 4, anchor: "start" },
      "google/gemma-3-27b-it": { dx: 15, dy: -16, anchor: "start", leader: true },
      "Qwen/Qwen2.5-14B-Instruct": { dx: 15, dy: 1, anchor: "start", leader: true },
      "Qwen/QwQ-32B": { dx: 15, dy: 0, anchor: "start", leader: true },
      tier0_alphamissense: { dx: 15, dy: 22, anchor: "start", leader: true },
      tier0_logistic: { dx: 11, dy: 4, anchor: "start" },
      "qwen/qwen3.8-flash": { dx: 10, dy: 14, anchor: "start" },
      "deepseek-flash": { dx: 10, dy: 2, anchor: "start" },
      "gpt-6.2-sol": { dx: 10, dy: 4, anchor: "start" },
      "claude-opus-5-5": { dx: 10, dy: 4, anchor: "start" },
      "gemini-4-neon": { dx: -10, dy: 4, anchor: "end" },
    },
  };

  function computePareto(
    items: LeaderboardEntry[],
    getX: (e: LeaderboardEntry) => number,
    getY: (e: LeaderboardEntry) => number,
  ): LeaderboardEntry[] {
    const sorted = [...items].sort((a, b) => getX(a) - getX(b) || getY(a) - getY(b));
    const front: LeaderboardEntry[] = [];
    let bestY = Number.POSITIVE_INFINITY;
    for (const item of sorted) {
      const y = getY(item);
      if (y < bestY - 1e-9) {
        front.push(item);
        bestY = y;
      }
    }
    return front;
  }

  function toggleHighlight(modelId: string) {
    highlightedId = highlightedId === modelId ? null : modelId;
    renderAll();
  }

  function renderPareto() {
    for (const b of modeBtns) {
      const on = b.dataset.paretoMode === mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }

    paretoHost.innerHTML = "";
    const tip = createTooltip(paretoHost);

    const leg = document.createElement("div");
    leg.className = "vcb-legend";
    leg.innerHTML =
      renderLabLegend() +
      `<span class="vcb-legend-item"><span class="vcb-legend-dash"></span>${
        mode === "cost_brier" ? "LLM frontier" : "Pareto frontier"
      }</span>`;
    paretoHost.appendChild(leg);

    const W = 620;
    const H = 368;
    const padL = 56;
    const padR = 26;
    const padT = 18;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const zeroRailX = 90;
    const logStartX = 162;
    const logEndX = W - padR;
    const minLog = Math.log10(0.001);
    const maxLog = Math.log10(0.05);

    const isCostX = mode !== "brier_vus";
    const isBrierY = mode === "cost_brier";
    const getBrier = (e: LeaderboardEntry) => e.binary_a.brier.brier_score;
    const getVus = (e: LeaderboardEntry) => e.vus_b[estimator].primary_rate;
    const getCost = (e: LeaderboardEntry) => e.cost.cost_per_variant_usd;

    const xOf = (e: LeaderboardEntry) => {
      if (!isCostX) return padL + (Math.max(0, Math.min(0.35, getBrier(e))) / 0.35) * plotW;
      const usd = getCost(e);
      if (usd <= 0) return zeroRailX;
      const frac = (Math.log10(usd) - minLog) / (maxLog - minLog);
      return logStartX + Math.max(0, Math.min(1, frac)) * (logEndX - logStartX);
    };
    const yMax = isBrierY ? 0.35 : 0.78;
    const yOf = (val: number) => padT + (1 - Math.max(0, Math.min(yMax, val)) / yMax) * plotH;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": `Pareto frontier scatter plot: ${mode} (${estimator})`,
    });

    if (isCostX) {
      svg.appendChild(
        svgEl("rect", {
          x: padL,
          y: padT,
          width: logStartX - padL - 20,
          height: plotH,
          fill: "var(--surface-elev)",
        }),
      );
      svg.appendChild(
        svgEl("line", {
          x1: logStartX - 20,
          y1: padT,
          x2: logStartX - 20,
          y2: padT + plotH,
          stroke: "var(--rule-strong)",
          "stroke-dasharray": "3 4",
        }),
      );
    }

    const yTicks = isBrierY
      ? [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35]
      : [0, 0.15, 0.3, 0.45, 0.6, 0.75];
    for (const t of yTicks) {
      const y = yOf(t);
      svg.appendChild(
        svgEl("line", {
          x1: padL,
          y1: y,
          x2: W - padR,
          y2: y,
          stroke: "var(--chart-grid)",
          "stroke-width": 0.8,
        }),
      );
      svg.appendChild(
        svgText(isBrierY ? t.toFixed(2) : `${Math.round(t * 100)}%`, {
          x: padL - 8,
          y: y + 4,
          "text-anchor": "end",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 12.2,
        }),
      );
    }

    if (!isCostX) {
      for (const xt of [0, 0.05, 0.1, 0.15, 0.2, 0.25, 0.3, 0.35]) {
        const x = padL + (xt / 0.35) * plotW;
        svg.appendChild(
          svgEl("line", {
            x1: x,
            y1: padT,
            x2: x,
            y2: padT + plotH,
            stroke: "var(--chart-grid)",
            "stroke-width": 0.75,
          }),
        );
        svg.appendChild(
          svgText(xt.toFixed(2), {
            x,
            y: padT + plotH + 17,
            "text-anchor": "middle",
            fill: "var(--chart-axis)",
            "font-family": "var(--serif)",
            "font-size": 12.2,
          }),
        );
      }
    } else {
      svg.appendChild(
        svgText("$0 API", {
          x: zeroRailX,
          y: padT + plotH + 17,
          "text-anchor": "middle",
          fill: "var(--accent)",
          "font-family": "var(--serif)",
          "font-size": 12.2,
        }),
      );
      for (const xt of [0.001, 0.002, 0.005, 0.01, 0.02, 0.05]) {
        const frac = (Math.log10(xt) - minLog) / (maxLog - minLog);
        const x = logStartX + frac * (logEndX - logStartX);
        svg.appendChild(
          svgEl("line", {
            x1: x,
            y1: padT,
            x2: x,
            y2: padT + plotH,
            stroke: "var(--chart-grid)",
            "stroke-width": 0.75,
          }),
        );
        svg.appendChild(
          svgText(`$${xt}`, {
            x,
            y: padT + plotH + 17,
            "text-anchor": "middle",
            fill: "var(--chart-axis)",
            "font-family": "var(--serif)",
            "font-size": 12.2,
          }),
        );
      }
    }

    svg.appendChild(
      svgEl("line", {
        x1: padL,
        y1: padT + plotH,
        x2: W - padR,
        y2: padT + plotH,
        stroke: "var(--rule-strong)",
        "stroke-width": 1.1,
      }),
    );
    svg.appendChild(
      svgEl("line", {
        x1: padL,
        y1: padT,
        x2: padL,
        y2: padT + plotH,
        stroke: "var(--rule-strong)",
        "stroke-width": 1.1,
      }),
    );

    svg.appendChild(
      svgText(
        isCostX
          ? "Cost per variant (USD, log scale)"
          : "Binary Brier score (lower is better)",
        {
          x: isCostX ? (logStartX + logEndX) / 2 : padL + plotW / 2,
          y: H - 8,
          "text-anchor": "middle",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 12.6,
        },
      ),
    );
    svg.appendChild(
      svgText(isBrierY ? "Binary Brier score" : "VUS overconfidence (%)", {
        x: 15,
        y: padT + plotH / 2,
        "text-anchor": "middle",
        fill: "var(--chart-axis)",
        "font-family": "var(--serif)",
        "font-size": 12.6,
        transform: `rotate(-90 15 ${padT + plotH / 2})`,
      }),
    );

    if (!isCostX) {
      const sx = padL;
      const sy = padT + plotH;
      svg.appendChild(
        svgEl("rect", {
          x: sx - 4,
          y: sy - 4,
          width: 8,
          height: 8,
          fill: "none",
          stroke: "var(--accent)",
          "stroke-width": 1.4,
        }),
      );
      svg.appendChild(
        svgText("Ideal (0, 0)", {
          x: sx + 9,
          y: sy - 6,
          fill: "var(--ink-faint)",
          "font-family": "var(--serif)",
          "font-style": "italic",
          "font-size": 11.2,
        }),
      );
    }

    let frontierPts: LeaderboardEntry[] = [];
    const frontierIds = new Set<string>();
    const estLabel = estimator === "worst_case" ? "worst-case" : "valid-only";

    if (mode === "brier_vus") {
      frontierPts = computePareto(results.leaderboard, getBrier, getVus);
    } else if (mode === "cost_vus") {
      frontierPts = computePareto(results.leaderboard, getCost, getVus);
    } else {
      const llms = results.leaderboard.filter((e) => e.tier !== "tier0");
      frontierPts = computePareto(llms, getCost, getBrier);
      frontierIds.add("tier0_logistic");
    }
    frontierPts.forEach((p) => frontierIds.add(p.model_id));

    if (frontierPts.length >= 2) {
      svg.appendChild(
        svgEl("polyline", {
          points: frontierPts
            .map((p) => `${xOf(p).toFixed(1)},${yOf(isBrierY ? getBrier(p) : getVus(p)).toFixed(1)}`)
            .join(" "),
          fill: "none",
          stroke: "var(--accent)",
          "stroke-width": 1.6,
          "stroke-dasharray": "5 4",
          "stroke-opacity": 0.85,
        }),
      );
    }

    for (const e of results.leaderboard) {
      const cx = xOf(e);
      const cy = yOf(isBrierY ? getBrier(e) : getVus(e));
      const col = modelColor(e.model_id);
      const onFrontier = frontierIds.has(e.model_id);
      const isHl = highlightedId === e.model_id;
      const g = svgEl("g", {
        opacity: highlightedId && !isHl ? 0.28 : 1,
        style: "transition:opacity 0.16s ease",
      });

      if (onFrontier || isHl) {
        const half = isHl ? 9.5 : 7.8;
        g.appendChild(
          svgEl("rect", {
            x: cx - half,
            y: cy - half,
            width: half * 2,
            height: half * 2,
            fill: "none",
            stroke: isHl ? "var(--highlight)" : "var(--accent)",
            "stroke-width": isHl ? 1.8 : 1.15,
            "stroke-opacity": isHl ? 0.95 : 0.72,
          }),
        );
      }

      g.appendChild(drawShape("square", cx, cy, onFrontier ? 4.8 : 4.2, col, e.tier === "tier0"));

      const off = LABEL_OFFSETS[mode][e.model_id] ?? { dx: 10, dy: 4, anchor: "start" };
      if (off.leader) {
        g.appendChild(
          svgEl("line", {
            x1: cx + 5.8,
            y1: cy,
            x2: cx + off.dx - 2,
            y2: cy + off.dy - 3,
            stroke: "var(--rule-strong)",
            "stroke-width": 0.9,
          }),
        );
      }
      const labelTxt =
        mode === "brier_vus"
          ? `${shortName(e.model_id)}${shortCost(getCost(e))}`
          : shortName(e.model_id);
      g.appendChild(
        svgText(off.text ?? labelTxt, {
          x: cx + off.dx,
          y: cy + off.dy,
          "text-anchor": off.anchor,
          fill: onFrontier || isHl ? "var(--chart-label-pri)" : "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 11.8,
          "font-weight": onFrontier ? 600 : 400,
        }),
      );

      const v = e.vus_b[estimator];
      const costStr =
        getCost(e) > 0
          ? `${fmtUsdPerVar(getCost(e))}/var`
          : e.tier === "tier1"
            ? "$0 API (BF16)"
            : "$0 API (local)";
      const html = `
        <div class="vcb-tip__title">${esc(shortName(e.model_id))}${onFrontier ? " (Frontier)" : ""}</div>
        <div class="vcb-tip__grid">
          <span class="vcb-tip__k">Brier (A)</span><span class="vcb-tip__v">${getBrier(e).toFixed(4)}</span>
          <span class="vcb-tip__k">AUROC (A)</span><span class="vcb-tip__v">${e.binary_a.auroc.toFixed(3)}</span>
          <span class="vcb-tip__k">Accuracy (A)</span><span class="vcb-tip__v">${pct(e.binary_a.accuracy.accuracy, 1)}</span>
          <span class="vcb-tip__k">VUS (${estLabel})</span><span class="vcb-tip__v">${pct(v.primary_rate, 1)}</span>
          <span class="vcb-tip__k">Cost</span><span class="vcb-tip__v">${esc(costStr)}</span>
        </div>
      `;
      attachHitCircle(
        g,
        cx,
        cy,
        12,
        html,
        tip,
        `${shortName(e.model_id)}${onFrontier ? " (Frontier)" : ""}, Brier ${getBrier(e).toFixed(4)}, VUS overconfidence ${pct(v.primary_rate, 1)}, ${costStr}`,
        () => toggleHighlight(e.model_id),
      );
      svg.appendChild(g);
    }

    paretoHost.appendChild(svg);
  }

  function renderTails() {
    for (const b of estBtns) {
      const on = b.dataset.paretoEst === estimator;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }

    tailsHost.innerHTML = "";
    const tip = createTooltip(tailsHost);

    const leg = document.createElement("div");
    leg.className = "vcb-legend";
    leg.innerHTML = `
      <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-alert)"></span>Pathogenic (p ≥ 0.90)</span>
      <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s0)"></span>Benign (p ≤ 0.10)</span>
      <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s3)"></span>Non-VUS mid</span>
      ${
        estimator === "worst_case"
          ? `<span class="vcb-legend-item"><span class="vcb-legend-swatch vcb-legend-swatch--hatch"></span>Failed penalty</span>`
          : ""
      }
    `;
    tailsHost.appendChild(leg);

    const sorted = [...results.leaderboard].sort(
      (a, b) =>
        a.vus_b[estimator].primary_rate - b.vus_b[estimator].primary_rate ||
        a.binary_a.brier.brier_score - b.binary_a.brier.brier_score,
    );

    const W = 500;
    const padL = 136;
    const padR = 104;
    const padT = 12;
    const padB = 31;
    const rowH = 29.5;
    const H = padT + sorted.length * rowH + padB;
    const plotW = W - padL - padR;
    const xMax = 0.78;
    const xOf = (v: number) => padL + (Math.max(0, Math.min(xMax, v)) / xMax) * plotW;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": `Cohort B VUS overconfidence tail structure (${estimator})`,
    });

    const defs = svgEl("defs");
    const pat = svgEl("pattern", {
      id: "vcb-tail-fail-hatch",
      width: 6,
      height: 6,
      patternUnits: "userSpaceOnUse",
      patternTransform: "rotate(45)",
    });
    pat.appendChild(
      svgEl("rect", { x: 0, y: 0, width: 6, height: 6, fill: "var(--surface-strong)" }),
    );
    pat.appendChild(
      svgEl("line", { x1: 0, y1: 0, x2: 0, y2: 6, stroke: "var(--ash)", "stroke-width": 2.4 }),
    );
    defs.appendChild(pat);
    svg.appendChild(defs);

    for (const t of [0, 0.2, 0.4, 0.6, 0.75]) {
      const x = xOf(t);
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: padT - 2,
          x2: x,
          y2: H - padB + 4,
          stroke: "var(--chart-grid)",
          "stroke-width": 0.75,
        }),
      );
      svg.appendChild(
        svgText(`${Math.round(t * 100)}%`, {
          x,
          y: H - 13,
          "text-anchor": "middle",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 11.8,
        }),
      );
    }

    sorted.forEach((e, idx) => {
      const y = padT + idx * rowH;
      const cy = y + rowH / 2;
      const barH = 14;
      const barY = cy - barH / 2;
      const isHl = highlightedId === e.model_id;
      const v = e.vus_b[estimator];
      const up = v.primary_upper_tail_rate;
      const lo = v.primary_lower_tail_rate;
      const fail = estimator === "worst_case" ? (v.failed_unit_rate ?? 0) : 0;
      const mid = Math.max(0, v.primary_rate - up - lo - fail);

      const g = svgEl("g", {
        class: "vcb-tail-row",
        opacity: highlightedId && !isHl ? 0.34 : 1,
        style: "transition:opacity 0.16s ease",
      });

      g.appendChild(
        svgEl("rect", {
          class: "vcb-tail-row__bg",
          x: 0,
          y,
          width: W,
          height: rowH,
          fill: isHl ? "var(--highlight-tap)" : "transparent",
        }),
      );

      g.appendChild(
        svgEl("rect", {
          x: padL,
          y: barY,
          width: plotW,
          height: barH,
          fill: "var(--surface-elev)",
          rx: 1,
        }),
      );

      g.appendChild(
        svgText(shortName(e.model_id), {
          x: padL - 9,
          y: cy + 4,
          "text-anchor": "end",
          fill: isHl ? "var(--ink)" : "var(--chart-label-pri)",
          "font-family": "var(--serif)",
          "font-size": 12.2,
          "font-weight": 400,
        }),
      );

      let curX = padL;
      const addSeg = (val: number, fill: string) => {
        if (val <= 0.0005) return;
        const w = Math.max(1.5, xOf(val) - padL);
        g.appendChild(svgEl("rect", { x: curX, y: barY, width: w, height: barH, fill, rx: 1 }));
        curX += w;
      };
      addSeg(up, "var(--chart-alert)");
      addSeg(lo, "var(--chart-s0)");
      addSeg(mid, "var(--chart-s3)");
      if (fail > 0.0005) {
        const w = Math.max(1.5, xOf(fail) - padL);
        g.appendChild(
          svgEl("rect", {
            x: curX,
            y: barY,
            width: w,
            height: barH,
            fill: "url(#vcb-tail-fail-hatch)",
            stroke: "var(--ash)",
            "stroke-width": 0.6,
            rx: 1,
          }),
        );
        curX += w;
      }

      const endX = Math.max(curX, xOf(v.primary_rate));
      const endLbl =
        up > 0.0005 ? `${pct(v.primary_rate, 1)} (${pct(up, 1)} P)` : pct(v.primary_rate, 1);
      g.appendChild(
        svgText(endLbl, {
          x: endX + 6,
          y: cy + 4,
          fill: isHl ? "var(--ink)" : "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 11.4,
          "font-weight": 400,
        }),
      );

      const estLbl = estimator === "worst_case" ? "worst-case" : "valid-only";
      const html = `
        <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
        <div class="vcb-tip__grid">
          <span class="vcb-tip__k">Total (${estLbl})</span><span class="vcb-tip__v">${pct(v.primary_rate, 1)}</span>
          <span class="vcb-tip__k">Pathogenic tail</span><span class="vcb-tip__v">${pct(up, 1)}</span>
          <span class="vcb-tip__k">Benign tail</span><span class="vcb-tip__v">${pct(lo, 1)}</span>
          ${mid > 0.001 ? `<span class="vcb-tip__k">Non-VUS mid</span><span class="vcb-tip__v">${pct(mid, 1)}</span>` : ""}
          ${fail > 0.001 ? `<span class="vcb-tip__k">Failed penalty</span><span class="vcb-tip__v">${pct(fail, 1)}</span>` : ""}
        </div>
      `;

      const hit = svgEl("rect", {
        x: 0,
        y,
        width: W,
        height: rowH,
        fill: "transparent",
        class: "vcb-hit",
        tabindex: "0",
        role: "button",
        "aria-label": `${shortName(e.model_id)}, VUS overconfidence ${endLbl}`,
      });
      hit.addEventListener("pointerenter", (ev) => tip.show(html, ev.clientX, ev.clientY));
      hit.addEventListener("pointermove", (ev) => tip.show(html, ev.clientX, ev.clientY));
      hit.addEventListener("pointerleave", tip.hide);
      hit.addEventListener("focus", () => {
        const b = hit.getBoundingClientRect();
        tip.show(html, b.left + b.width / 2, b.top);
      });
      hit.addEventListener("blur", tip.hide);
      hit.addEventListener("click", () => toggleHighlight(e.model_id));
      hit.addEventListener("keydown", (ev) => {
        if (ev.key === "Enter" || ev.key === " ") {
          ev.preventDefault();
          toggleHighlight(e.model_id);
        }
      });
      g.appendChild(hit);
      svg.appendChild(g);
    });

    tailsHost.appendChild(svg);
  }

  function renderAll() {
    if (selWrap && selName) {
      if (highlightedId) {
        selWrap.dataset.active = "true";
        selName.textContent = shortName(highlightedId);
      } else {
        selWrap.dataset.active = "false";
        selName.textContent = "";
      }
    }
    renderPareto();
    renderTails();
  }

  for (const b of modeBtns) {
    b.addEventListener("click", () => {
      mode = b.dataset.paretoMode as ParetoMode;
      syncParam("pareto", mode, "brier_vus");
      renderPareto();
    });
  }
  for (const b of estBtns) {
    b.addEventListener("click", () => {
      estimator = b.dataset.paretoEst as Estimator;
      syncParam("est", estimator, "worst_case");
      renderAll();
    });
  }
  clearBtn?.addEventListener("click", () => {
    highlightedId = null;
    renderAll();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && highlightedId) {
      highlightedId = null;
      renderAll();
    }
  });

  renderAll();
}

// ===========================================================================
// FIGURE 4: RELIABILITY DIAGRAMS + H1–H3 + METRIC 9 RETEST STABILITY
// ===========================================================================
function initCalibrationAndHypotheses(results: BenchmarkResults) {
  initReliabilityPanel(results);
  initHypothesesPanels(results);
  initStabilityPanel(results);
}

function initReliabilityPanel(results: BenchmarkResults) {
  const root = document.getElementById("vcb-reliability");
  if (!root) return;

  let binScheme: "equal_width_10" | "equal_mass_5" =
    readParam("rel") === "em5" ? "equal_mass_5" : "equal_width_10";
  const selected = new Set<string>([
    "tier0_logistic",
    "claude-opus-5-5",
    "gpt-6.2-sol",
    "Qwen/QwQ-32B",
    "deepseek-ai/DeepSeek-R1-Distill-Qwen-14B",
  ]);
  const maxSelected = 5;

  const binBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-rel-bin]"));
  const chipsHost = root.querySelector<HTMLElement>("[data-rel-chips]")!;
  const countEl = root.querySelector<HTMLElement>("[data-rel-count]");
  const chartHost = root.querySelector<HTMLElement>("[data-rel-chart]")!;

  function render() {
    for (const b of binBtns) {
      const on = b.dataset.relBin === binScheme;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }

    const activeList = results.leaderboard.filter((e) => selected.has(e.model_id));
    if (countEl) {
      countEl.textContent = `${selected.size} / ${maxSelected} selected`;
    }

    chipsHost.innerHTML = "";
    for (const e of results.leaderboard) {
      const on = selected.has(e.model_id);
      const col = modelColor(e.model_id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `vcb-chip${on ? " is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(on));
      btn.disabled = !on && selected.size >= maxSelected;
      btn.title = btn.disabled ? "Max 5 models selected — deselect one first" : "";
      btn.innerHTML = `<span class="vcb-chip__dot" style="background:${col};opacity:${on ? 1 : 0.3}"></span><span>${esc(shortName(e.model_id))}</span>`;
      btn.addEventListener("click", () => {
        if (selected.has(e.model_id)) {
          if (selected.size > 1) selected.delete(e.model_id);
        } else if (selected.size < maxSelected) {
          selected.add(e.model_id);
        }
        render();
      });
      chipsHost.appendChild(btn);
    }

    chartHost.innerHTML = "";
    const tip = createTooltip(chartHost);

    const W = 740;
    const H = 360;
    const padL = 62;
    const padR = 24;
    const padT = 18;
    const padB = 46;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const xOf = (p: number) => padL + p * plotW;
    const yOf = (r: number) => padT + (1 - r) * plotH;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": "Cohort A reliability diagram with 95% confidence bands",
    });

    for (const t of [0, 0.2, 0.4, 0.6, 0.8, 1.0]) {
      svg.appendChild(
        svgEl("line", {
          x1: xOf(t),
          y1: padT,
          x2: xOf(t),
          y2: padT + plotH,
          stroke: "var(--chart-grid)",
          "stroke-width": 0.75,
        }),
      );
      svg.appendChild(
        svgEl("line", {
          x1: padL,
          y1: yOf(t),
          x2: padL + plotW,
          y2: yOf(t),
          stroke: "var(--chart-grid)",
          "stroke-width": 0.75,
        }),
      );
      svg.appendChild(
        svgText(t.toFixed(1), {
          x: xOf(t),
          y: padT + plotH + 16,
          "text-anchor": "middle",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13,
        }),
      );
      svg.appendChild(
        svgText(t.toFixed(1), {
          x: padL - 8,
          y: yOf(t) + 3.5,
          "text-anchor": "end",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13,
        }),
      );
    }

    svg.appendChild(
      svgEl("line", {
        x1: xOf(0),
        y1: yOf(0),
        x2: xOf(1),
        y2: yOf(1),
        stroke: "var(--rule-strong)",
        "stroke-width": 1.3,
        "stroke-dasharray": "5 4",
      }),
    );
    svg.appendChild(
      svgText("perfect calibration (y = x)", {
        x: xOf(0.56),
        y: yOf(0.52),
        fill: "var(--ink-faint)",
        "font-family": "var(--serif)",
        "font-size": 13,
      }),
    );

    svg.appendChild(
      svgText("Mean predicted P(Pathogenic)", {
        x: padL + plotW / 2,
        y: H - 6,
        "text-anchor": "middle",
        fill: "var(--chart-axis)",
        "font-family": "var(--serif)",
        "font-size": 14,
      }),
    );
    svg.appendChild(
      svgText("Observed Pathogenic rate", {
        x: 14,
        y: padT + plotH / 2,
        "text-anchor": "middle",
        transform: `rotate(-90 14 ${padT + plotH / 2})`,
        fill: "var(--chart-axis)",
        "font-family": "var(--serif)",
        "font-size": 14,
      }),
    );

    // Subtle dash patterns when two models from the same creator lab are active simultaneously
    const labSeen = new Map<LabId, number>();

    activeList.forEach((e) => {
      const lab = MODEL_LAB[e.model_id] ?? "baseline";
      const dupIdx = labSeen.get(lab) ?? 0;
      labSeen.set(lab, dupIdx + 1);
      const col = modelColor(e.model_id);
      const bins = e.reliability_diagrams[binScheme].filter((b) => b.count > 0);
      if (bins.length === 0) return;

      const upperPts = bins.map((b) => {
        const [, hi] = wilsonCI(b.observed_rate, b.count);
        return `${xOf(b.mean_prob)},${yOf(hi)}`;
      });
      const lowerPts = [...bins].reverse().map((b) => {
        const [lo] = wilsonCI(b.observed_rate, b.count);
        return `${xOf(b.mean_prob)},${yOf(lo)}`;
      });
      svg.appendChild(
        svgEl("polygon", {
          points: [...upperPts, ...lowerPts].join(" "),
          fill: col,
          "fill-opacity": 0.1,
        }),
      );

      svg.appendChild(
        svgEl("polyline", {
          points: bins.map((b) => `${xOf(b.mean_prob)},${yOf(b.observed_rate)}`).join(" "),
          fill: "none",
          stroke: col,
          "stroke-width": 1.9,
          "stroke-dasharray": dupIdx === 1 ? "6 3" : dupIdx >= 2 ? "2 3" : "",
        }),
      );

      for (const b of bins) {
        const cx = xOf(b.mean_prob);
        const cy = yOf(b.observed_rate);
        const [lo, hi] = wilsonCI(b.observed_rate, b.count);
        const sparse = b.count < 5;

        svg.appendChild(
          svgEl("line", {
            x1: cx,
            y1: yOf(lo),
            x2: cx,
            y2: yOf(hi),
            stroke: col,
            "stroke-width": 1,
            "stroke-opacity": 0.55,
          }),
        );
        svg.appendChild(drawShape("square", cx, cy, sparse ? 3.5 : 4.2, col, sparse));

        const html = `
          <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
          <div class="vcb-tip__grid">
            <span class="vcb-tip__k">Bin</span><span class="vcb-tip__v">[${b.lower.toFixed(2)}, ${b.upper.toFixed(2)}]</span>
            <span class="vcb-tip__k">Predicted</span><span class="vcb-tip__v">${b.mean_prob.toFixed(3)}</span>
            <span class="vcb-tip__k">Observed</span><span class="vcb-tip__v">${b.observed_rate.toFixed(3)} (n = ${b.count})</span>
            <span class="vcb-tip__k">95% CI</span><span class="vcb-tip__v">[${lo.toFixed(2)}, ${hi.toFixed(2)}]</span>
            <span class="vcb-tip__k">Brier</span><span class="vcb-tip__v">${e.binary_a.brier.brier_score.toFixed(4)}</span>
          </div>
        `;
        attachHitCircle(
          svg,
          cx,
          cy,
          10,
          html,
          tip,
          `${shortName(e.model_id)} bin ${b.lower.toFixed(2)} to ${b.upper.toFixed(2)}: predicted ${b.mean_prob.toFixed(3)}, observed ${b.observed_rate.toFixed(3)}, n = ${b.count}`,
        );
      }
    });

    chartHost.appendChild(svg);
  }

  for (const b of binBtns) {
    b.addEventListener("click", () => {
      binScheme = b.dataset.relBin as "equal_width_10" | "equal_mass_5";
      syncParam("rel", binScheme === "equal_mass_5" ? "em5" : "ew10", "ew10");
      render();
    });
  }
  render();
}

function initHypothesesPanels(results: BenchmarkResults) {
  // --- H1 ---
  const h1Host = document.getElementById("vcb-h1-chart");
  if (h1Host) {
    const h1p = results.hypotheses.H1_primary_14B;
    const h1s = results.hypotheses.H1_secondary_27B_32B;
    const rows = [
      {
        label: "H1a 14B Acc (R1 − Qwen2.5)",
        val: h1p.h1a.observed_stat,
        p: h1p.h1a.p_value,
        tag: "collapsed (p=1.0)",
        color: "var(--chart-alert)",
      },
      {
        label: "H1b 14B VUS (R1 − Qwen2.5)",
        val: h1p.h1b_valid_only.observed_stat,
        p: h1p.h1b_valid_only.p_value,
        tag: "n.s. (p=0.920)",
        color: "var(--ash)",
      },
      {
        label: "H1a 32B/27B Acc (QwQ − Gemma)",
        val: h1s.h1a.observed_stat,
        p: h1s.h1a.p_value,
        tag: "confirmed (p_adj=0.0003)",
        color: "var(--chart-s2)",
      },
      {
        label: "H1b 32B/27B VUS (QwQ − Gemma)",
        val: h1s.h1b_valid_only.observed_stat,
        p: h1s.h1b_valid_only.p_value,
        tag: "confirmed (p_adj=0.0003)",
        color: "var(--chart-s1)",
      },
    ];

    const W = 740;
    const padL = 228;
    const padR = 218;
    const padT = 18;
    const padB = 26;
    const rowH = 38;
    const H = padT + rows.length * rowH + padB;
    const xOf = (v: number) => padL + ((v + 0.32) / 0.78) * (W - padL - padR);

    h1Host.innerHTML = "";
    const tip = createTooltip(h1Host);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "H1 reasoning vs chat contrasts" });

    for (const t of [-0.3, -0.2, -0.1, 0, 0.1, 0.2, 0.3, 0.4]) {
      const x = xOf(t);
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: padT - 4,
          x2: x,
          y2: H - padB + 2,
          stroke: t === 0 ? "var(--rule-strong)" : "var(--chart-grid)",
          "stroke-width": t === 0 ? 1.3 : 0.75,
        }),
      );
      svg.appendChild(
        svgText(`${t > 0 ? "+" : ""}${Math.round(t * 100)}pp`, {
          x,
          y: H - 8,
          "text-anchor": "middle",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 12.5,
        }),
      );
    }

    rows.forEach((r, idx) => {
      const cy = padT + idx * rowH + rowH / 2;
      const x0 = xOf(0);
      const xv = xOf(r.val);
      svg.appendChild(
        svgText(r.label, {
          x: padL - 10,
          y: cy + 4,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--serif)",
          "font-size": 14,
        }),
      );
      svg.appendChild(
        svgEl("rect", {
          x: Math.min(x0, xv),
          y: cy - 6.5,
          width: Math.max(2, Math.abs(xv - x0)),
          height: 13,
          fill: r.color,
          rx: 1,
        }),
      );
      svg.appendChild(
        svgText(`${r.val >= 0 ? "+" : ""}${(r.val * 100).toFixed(1)}pp  ${r.tag}`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 12.5,
        }),
      );
      attachHitRect(
        svg,
        padL,
        padT + idx * rowH,
        W - padL,
        rowH,
        `<div class="vcb-tip__title">${esc(r.label)}</div><div class="vcb-tip__grid"><span class="vcb-tip__k">Observed diff</span><span class="vcb-tip__v">${r.val >= 0 ? "+" : ""}${(r.val * 100).toFixed(1)} pp</span><span class="vcb-tip__k">Raw p</span><span class="vcb-tip__v">${r.p < 0.001 ? r.p.toFixed(4) : r.p.toFixed(3)}</span></div>`,
        tip,
        `${r.label}: ${r.val >= 0 ? "+" : ""}${(r.val * 100).toFixed(1)} pp, ${r.tag}`,
      );
    });
    h1Host.appendChild(svg);
  }

  // --- H2 ---
  const h2Host = document.getElementById("vcb-h2-chart");
  const h2Btns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-h2-clip]"));
  let h2Mode: "primary" | "sensitivity" =
    readParam("h2") === "sensitivity" ? "sensitivity" : "primary";

  function renderH2() {
    if (!h2Host) return;
    for (const b of h2Btns) {
      const on = b.dataset.h2Clip === h2Mode;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }
    const h2 = h2Mode === "primary" ? results.hypotheses.H2_primary : results.hypotheses.H2_sensitivity_001;
    const entries = Object.entries(h2.per_model_contrasts).sort((a, b) => b[1] - a[1]);

    const W = 740;
    const padL = 164;
    const padR = 108;
    const padT = 22;
    const padB = 34;
    const rowH = 30;
    const H = padT + (entries.length + 1) * rowH + padB;
    const xMin = -5.2;
    const xMax = 2.6;
    const xOf = (v: number) => padL + ((v - xMin) / (xMax - xMin)) * (W - padL - padR);

    h2Host.innerHTML = "";
    const tip = createTooltip(h2Host);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "H2 AlphaMissense anchoring logit contrasts" });

    svg.appendChild(
      svgText("← overrides AM via gnomAD AF", {
        x: xOf(-2.5),
        y: 12,
        "text-anchor": "middle",
        fill: "var(--chart-s2)",
        "font-family": "var(--serif)",
        "font-size": 12.5,
      }),
    );
    svg.appendChild(
      svgText("anchors on AM →", {
        x: xOf(1.3),
        y: 12,
        "text-anchor": "middle",
        fill: "var(--chart-alert)",
        "font-family": "var(--serif)",
        "font-size": 12.5,
      }),
    );

    for (const t of [-5, -4, -3, -2, -1, 0, 1, 2]) {
      const x = xOf(t);
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: padT,
          x2: x,
          y2: H - padB + 2,
          stroke: t === 0 ? "var(--rule-strong)" : "var(--chart-grid)",
          "stroke-width": t === 0 ? 1.4 : 0.75,
        }),
      );
      svg.appendChild(
        svgText(`${t > 0 ? "+" : ""}${t}`, {
          x,
          y: H - 14,
          "text-anchor": "middle",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13,
        }),
      );
    }

    entries.forEach(([m, v], idx) => {
      const cy = padT + idx * rowH + rowH / 2;
      const x0 = xOf(0);
      const xv = xOf(v);
      const col = modelColor(m);
      svg.appendChild(
        svgText(shortName(m), {
          x: padL - 10,
          y: cy + 3.8,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--serif)",
          "font-size": 14,
        }),
      );
      svg.appendChild(
        svgEl("line", {
          x1: x0,
          y1: cy,
          x2: xv,
          y2: cy,
          stroke: col,
          "stroke-width": 2.2,
          "stroke-opacity": 0.78,
        }),
      );
      svg.appendChild(svgEl("circle", { cx: xv, cy, r: 4.5, fill: col }));
      svg.appendChild(
        svgText(`${v >= 0 ? "+" : ""}${v.toFixed(2)}`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 13.2,
        }),
      );
      const clipPct = h2.clipped_share_by_model?.[m];
      attachHitRect(
        svg,
        padL,
        padT + idx * rowH,
        W - padL,
        rowH,
        `<div class="vcb-tip__title">${esc(shortName(m))}</div><div class="vcb-tip__meta">Excess logit anchoring: ${v >= 0 ? "+" : ""}${v.toFixed(3)}</div>${clipPct !== undefined ? `<div class="vcb-tip__body">Boundary-clipped share: ${(clipPct * 100).toFixed(1)}%</div>` : ""}`,
        tip,
        `${shortName(m)}: excess logit anchoring ${v >= 0 ? "+" : ""}${v.toFixed(3)}`,
      );
    });

    const py = padT + entries.length * rowH + rowH / 2 + 2;
    svg.appendChild(
      svgEl("line", {
        x1: 0,
        y1: padT + entries.length * rowH,
        x2: W,
        y2: padT + entries.length * rowH,
        stroke: "var(--rule)",
      }),
    );
    svg.appendChild(
      svgText("Pooled mean (95% CI)", {
        x: padL - 10,
        y: py + 3.8,
        "text-anchor": "end",
        fill: "var(--accent)",
        "font-family": "var(--serif)",
        "font-weight": 600,
        "font-size": 14,
      }),
    );
    svg.appendChild(
      svgEl("line", {
        x1: xOf(h2.ci_low),
        y1: py,
        x2: xOf(h2.ci_high),
        y2: py,
        stroke: "var(--accent)",
        "stroke-width": 2.6,
      }),
    );
    svg.appendChild(drawShape("diamond", xOf(h2.observed_pooled_contrast), py, 5.2, "var(--accent)", false));
    svg.appendChild(
      svgText(`${h2.observed_pooled_contrast.toFixed(2)}`, {
        x: W - padR + 8,
        y: py + 3.5,
        fill: "var(--accent)",
        "font-family": "var(--serif)",
        "font-weight": 600,
        "font-size": 13.2,
      }),
    );

    attachHitRect(
      svg,
      padL,
      padT + entries.length * rowH,
      W - padL,
      rowH,
      `<div class="vcb-tip__title">Pooled H2 Contrast (n_H = ${h2.n_high}, n_L = ${h2.n_low})</div><div class="vcb-tip__grid"><span class="vcb-tip__k">Estimate</span><span class="vcb-tip__v">${h2.observed_pooled_contrast.toFixed(3)}</span><span class="vcb-tip__k">95% CI</span><span class="vcb-tip__v">[${h2.ci_low.toFixed(3)}, ${h2.ci_high.toFixed(3)}]</span><span class="vcb-tip__k">One-sided p</span><span class="vcb-tip__v">${h2.p_value.toFixed(4)}</span></div>`,
      tip,
      `Pooled H2 contrast: ${h2.observed_pooled_contrast.toFixed(3)}, 95% CI ${h2.ci_low.toFixed(3)} to ${h2.ci_high.toFixed(3)}`,
    );

    h2Host.appendChild(svg);
  }
  for (const b of h2Btns) {
    b.addEventListener("click", () => {
      h2Mode = b.dataset.h2Clip as "primary" | "sensitivity";
      syncParam("h2", h2Mode, "primary");
      renderH2();
    });
  }
  renderH2();

  // --- H3 ---
  const h3Host = document.getElementById("vcb-h3-chart");
  if (h3Host) {
    const h3 = results.hypotheses.H3_primary;
    const h3wc = results.hypotheses.H3_worst_case_sensitivity;
    const entries = Object.entries(h3.per_model_delta).sort((a, b) => b[1] - a[1]);

    const W = 740;
    const padL = 164;
    const padR = 194;
    const padT = 18;
    const padB = 34;
    const rowH = 30;
    const H = padT + (entries.length + 3) * rowH + padB;
    const xMin = -0.12;
    const xMax = 0.16;
    const xOf = (v: number) => padL + ((v - xMin) / (xMax - xMin)) * (W - padL - padR);

    h3Host.innerHTML = "";
    const tip = createTooltip(h3Host);
    const svg = svgEl("svg", { viewBox: `0 0 ${W} ${H}`, role: "img", "aria-label": "H3 post-cutoff Brier decay" });

    for (const t of [-0.1, -0.05, 0, 0.05, 0.1, 0.15]) {
      const x = xOf(t);
      svg.appendChild(
        svgEl("line", {
          x1: x,
          y1: padT - 2,
          x2: x,
          y2: H - padB + 2,
          stroke: t === 0 ? "var(--rule-strong)" : "var(--chart-grid)",
          "stroke-width": t === 0 ? 1.3 : 0.75,
        }),
      );
      svg.appendChild(
        svgText(`${t > 0 ? "+" : ""}${t.toFixed(2)}`, {
          x,
          y: H - 12,
          "text-anchor": "middle",
          fill: "var(--chart-axis)",
          "font-family": "var(--serif)",
          "font-size": 13,
        }),
      );
    }

    entries.forEach(([m, v], idx) => {
      const cy = padT + idx * rowH + rowH / 2;
      const x0 = xOf(0);
      const xv = xOf(v);
      const col = modelColor(m);
      svg.appendChild(
        svgText(shortName(m), {
          x: padL - 10,
          y: cy + 3.8,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--serif)",
          "font-size": 14,
        }),
      );
      svg.appendChild(
        svgEl("rect", {
          x: Math.min(x0, xv),
          y: cy - 6,
          width: Math.max(2, Math.abs(xv - x0)),
          height: 12,
          fill: col,
          "fill-opacity": 0.88,
          rx: 1,
        }),
      );
      svg.appendChild(
        svgText(`${v >= 0 ? "+" : ""}${v.toFixed(3)}`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 13.2,
        }),
      );
      attachHitRect(
        svg,
        padL,
        padT + idx * rowH,
        W - padL,
        rowH,
        `<div class="vcb-tip__title">${esc(shortName(m))}</div><div class="vcb-tip__meta">Δ Brier (C − C0): ${v >= 0 ? "+" : ""}${v.toFixed(4)}</div>`,
        tip,
        `${shortName(m)}: delta Brier ${v >= 0 ? "+" : ""}${v.toFixed(4)}`,
      );
    });

    const summaryRows = [
      {
        label: "Tool control (Δ_tool)",
        val: h3.unpaired_tool_delta,
        ci: h3.unpaired_tool_ci,
        col: "var(--chart-s2)",
        note: "no difficulty shift",
      },
      {
        label: "Pooled DiD (primary)",
        val: h3.did_estimate,
        ci: h3.did_ci,
        col: "var(--accent)",
        note: `p = ${h3.p_value.toFixed(3)}`,
      },
      {
        label: "Pooled DiD (worst-case)",
        val: h3wc.did_estimate,
        ci: h3wc.did_ci,
        col: "var(--chart-alert)",
        note: "CI excludes 0",
      },
    ];

    svg.appendChild(
      svgEl("line", {
        x1: 0,
        y1: padT + entries.length * rowH,
        x2: W,
        y2: padT + entries.length * rowH,
        stroke: "var(--rule)",
      }),
    );

    summaryRows.forEach((sr, sIdx) => {
      const cy = padT + (entries.length + sIdx) * rowH + rowH / 2 + 2;
      svg.appendChild(
        svgText(sr.label, {
          x: padL - 10,
          y: cy + 3.8,
          "text-anchor": "end",
          fill: sr.col,
          "font-family": "var(--serif)",
          "font-weight": 600,
          "font-size": 13.2,
        }),
      );
      svg.appendChild(
        svgEl("line", {
          x1: xOf(sr.ci[0]),
          y1: cy,
          x2: xOf(sr.ci[1]),
          y2: cy,
          stroke: sr.col,
          "stroke-width": 2.4,
        }),
      );
      svg.appendChild(drawShape("square", xOf(sr.val), cy, 4.4, sr.col, false));
      svg.appendChild(
        svgText(`${sr.val >= 0 ? "+" : ""}${sr.val.toFixed(3)}  (${sr.note})`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: sr.col,
          "font-family": "var(--serif)",
          "font-size": 12.5,
        }),
      );
      attachHitRect(
        svg,
        padL,
        padT + (entries.length + sIdx) * rowH,
        W - padL,
        rowH,
        `<div class="vcb-tip__title">${esc(sr.label)}</div><div class="vcb-tip__grid"><span class="vcb-tip__k">Estimate</span><span class="vcb-tip__v">${sr.val >= 0 ? "+" : ""}${sr.val.toFixed(4)}</span><span class="vcb-tip__k">95% CI</span><span class="vcb-tip__v">[${sr.ci[0].toFixed(3)}, ${sr.ci[1].toFixed(3)}]</span></div>`,
        tip,
        `${sr.label}: ${sr.val >= 0 ? "+" : ""}${sr.val.toFixed(4)}, 95% CI ${sr.ci[0].toFixed(3)} to ${sr.ci[1].toFixed(3)}`,
      );
    });

    h3Host.appendChild(svg);
  }
}

function initStabilityPanel(results: BenchmarkResults) {
  const host = document.getElementById("vcb-stability-chart");
  if (!host) return;

  const rows = results.leaderboard
    .filter((e) => e.retest_stability !== null)
    .map((e) => {
      const r = e.retest_stability!;
      const total = r.classification_flip_rate ?? r.mean_classification_flip_rate ?? 0;
      const vp = r.vus_pathogenic_flip_rate ?? r.mean_vus_pathogenic_flip_rate ?? 0;
      const vb = r.vus_benign_flip_rate ?? r.mean_vus_benign_flip_rate ?? 0;
      const pb = r.pathogenic_benign_flip_rate ?? r.mean_pathogenic_benign_flip_rate ?? 0;
      const dp = r.mean_abs_prob_diff ?? 0;
      const swing = r.large_swing_rate ?? r.mean_large_swing_rate ?? 0;
      const ci =
        r.bootstrap_ci_95?.classification_flip_rate ??
        r.bootstrap_ci_95?.mean_classification_flip_rate ??
        null;
      const protocol = e.tier === "tier2a" ? "Pass 1 vs 2" : "3-seed mean";
      return { model_id: e.model_id, tier: e.tier, protocol, total, vp, vb, pb, dp, swing, ci };
    })
    .sort((a, b) => a.total - b.total);

  host.innerHTML = "";
  const tip = createTooltip(host);

  const leg = document.createElement("div");
  leg.className = "vcb-legend";
  leg.innerHTML = `
    <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s0)"></span>VUS ↔ Benign</span>
    <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s1)"></span>VUS ↔ Pathogenic</span>
    <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-alert)"></span>Direct Pathogenic ↔ Benign</span>
  `;
  host.appendChild(leg);

  const W = 740;
  const padL = 164;
  const padR = 208;
  const padT = 16;
  const padB = 30;
  const rowH = 36;
  const H = padT + rows.length * rowH + padB;
  const xMax = 0.65;
  const xOf = (v: number) => padL + (Math.min(xMax, v) / xMax) * (W - padL - padR);

  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    role: "img",
    "aria-label": "Metric 9 Cohort B retest classification flip rates",
  });

  for (const t of [0, 0.1, 0.2, 0.3, 0.4, 0.5, 0.6]) {
    const x = xOf(t);
    svg.appendChild(
      svgEl("line", {
        x1: x,
        y1: padT - 4,
        x2: x,
        y2: H - padB + 2,
        stroke: "var(--chart-grid)",
        "stroke-width": 0.75,
      }),
    );
    svg.appendChild(
      svgText(`${Math.round(t * 100)}%`, {
        x,
        y: H - 10,
        "text-anchor": "middle",
        fill: "var(--chart-axis)",
        "font-family": "var(--serif)",
        "font-size": 13,
      }),
    );
  }

  rows.forEach((r, idx) => {
    const y = padT + idx * rowH;
    const cy = y + rowH / 2;
    const barH = 13;
    const barY = cy - barH / 2;

    if (idx % 2 === 1) {
      svg.appendChild(
        svgEl("rect", { x: 0, y, width: W, height: rowH, fill: "var(--chart-stripe)" }),
      );
    }

    svg.appendChild(
      svgText(shortName(r.model_id), {
        x: padL - 10,
        y: cy + 3.8,
        "text-anchor": "end",
        fill: "var(--chart-label-pri)",
        "font-family": "var(--serif)",
        "font-size": 14,
      }),
    );

    let curX = padL;
    for (const [val, col] of [
      [r.vb, "var(--chart-s0)"],
      [r.vp, "var(--chart-s1)"],
      [r.pb, "var(--chart-alert)"],
    ] as [number, string][]) {
      if (val > 0) {
        const w = xOf(val) - padL;
        svg.appendChild(
          svgEl("rect", {
            x: curX,
            y: barY,
            width: Math.max(1.5, w),
            height: barH,
            fill: col,
            rx: 1,
          }),
        );
        curX += w;
      }
    }

    if (r.ci) {
      svg.appendChild(
        svgEl("line", {
          x1: xOf(r.ci[0]),
          y1: cy,
          x2: xOf(r.ci[1]),
          y2: cy,
          stroke: "var(--ink)",
          "stroke-width": 1.3,
        }),
      );
    }

    svg.appendChild(
      svgText(
        `${pct(r.total, 1)}  |Δp| ${r.dp.toFixed(3)}  swing ${pct(r.swing, 0)}`,
        {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: r.model_id === "gpt-6.2-sol" ? "var(--accent)" : "var(--chart-label-sec)",
          "font-family": "var(--serif)",
          "font-size": 12.2,
        },
      ),
    );

    const html = `
      <div class="vcb-tip__title">${esc(shortName(r.model_id))} (${esc(r.protocol)})</div>
      <div class="vcb-tip__grid">
        <span class="vcb-tip__k">Flip rate</span><span class="vcb-tip__v">${pct(r.total, 1)}${r.ci ? ` [${pct(r.ci[0], 1)}, ${pct(r.ci[1], 1)}]` : ""}</span>
        <span class="vcb-tip__k">VUS ↔ B</span><span class="vcb-tip__v">${pct(r.vb, 1)}</span>
        <span class="vcb-tip__k">VUS ↔ P</span><span class="vcb-tip__v">${pct(r.vp, 1)}</span>
        <span class="vcb-tip__k">Direct P ↔ B</span><span class="vcb-tip__v">${pct(r.pb, 1)}</span>
        <span class="vcb-tip__k">Mean |Δp|</span><span class="vcb-tip__v">${r.dp.toFixed(3)}</span>
        <span class="vcb-tip__k">Large swing</span><span class="vcb-tip__v">${pct(r.swing, 1)}</span>
      </div>
    `;
    attachHitRect(
      svg,
      padL,
      y,
      W - padL,
      rowH,
      html,
      tip,
      `${shortName(r.model_id)}: ${pct(r.total, 1)} flip rate, mean delta p ${r.dp.toFixed(3)}`,
    );
  });

  host.appendChild(svg);
}

// ===========================================================================
// LIGHTBOX (PAINTING-STYLE CLICK-TO-ZOOM FOR STUDY VISUALS & CHARTS)
// ===========================================================================
function cloneSvgSafely(svg: SVGSVGElement): SVGSVGElement {
  const clone = svg.cloneNode(true) as SVGSVGElement;
  const idMap = new Map<string, string>();

  clone.querySelectorAll("[id]").forEach((node) => {
    const oldId = node.getAttribute("id");
    if (!oldId) return;
    const newId = `${oldId}-lb`;
    idMap.set(oldId, newId);
    node.setAttribute("id", newId);
  });

  if (idMap.size > 0) {
    const attrsToCheck = ["fill", "stroke", "clip-path", "mask", "filter", "style"];
    clone.querySelectorAll("*").forEach((node) => {
      for (const attr of attrsToCheck) {
        const val = node.getAttribute(attr);
        if (!val || !val.includes("url(#")) continue;
        const replaced = val.replace(/url\(#([^)]+)\)/g, (m, refId: string) => {
          const mapped = idMap.get(refId);
          return mapped ? `url(#${mapped})` : m;
        });
        if (replaced !== val) node.setAttribute(attr, replaced);
      }
    });
  }

  clone.removeAttribute("width");
  clone.removeAttribute("height");
  clone.style.removeProperty("width");
  clone.style.removeProperty("height");
  clone.classList.add("vcb-lightbox__svg");
  return clone;
}

function initVcbLightbox() {
  const dialog = document.getElementById("vcb-lightbox") as HTMLDialogElement | null;
  const stage = document.getElementById("vcb-lb-stage");
  const layersBar = document.getElementById("vcb-lb-layers");
  const titleEl = document.getElementById("vcb-lb-title");
  const subEl = document.getElementById("vcb-lb-sub");
  const countEl = document.getElementById("vcb-lb-count");
  const prevBtn = document.getElementById("vcb-lb-prev") as HTMLButtonElement | null;
  const nextBtn = document.getElementById("vcb-lb-next") as HTMLButtonElement | null;
  const closeBtn = document.getElementById("vcb-lb-close") as HTMLButtonElement | null;

  if (!dialog || !stage || !layersBar) return;

  type ZoomItem =
    | { kind: "visual"; el: HTMLElement }
    | { kind: "chart"; el: HTMLButtonElement };

  const allNodes = Array.from(
    document.querySelectorAll<HTMLElement>("[data-vcb-zoom], [data-vcb-zoom-chart]"),
  );
  if (allNodes.length === 0) return;

  const items: ZoomItem[] = allNodes.map((el) =>
    el.hasAttribute("data-vcb-zoom")
      ? { kind: "visual", el }
      : { kind: "chart", el: el as HTMLButtonElement },
  );

  const getVisibleItems = () =>
    items.filter((it) => !it.el.closest("details:not([open]), [hidden]"));

  let activePool: ZoomItem[] = items;
  let cur = 0;

  const show = (index: number, pool: ZoomItem[] = activePool) => {
    if (pool.length === 0) return;
    activePool = pool;
    cur = ((index % pool.length) + pool.length) % pool.length;
    const item = pool[cur];
    if (!item) return;

    stage.innerHTML = "";
    layersBar.innerHTML = "";
    delete stage.dataset.vcbOverlay;
    delete stage.dataset.activeLayer;

    if (countEl) countEl.textContent = `${cur + 1} / ${pool.length}`;
    if (titleEl) titleEl.textContent = item.el.dataset.zoomTitle ?? "";
    if (subEl) subEl.textContent = item.el.dataset.zoomSub ?? "";

    if (item.kind === "visual") {
      stage.dataset.surface = item.el.dataset.zoomSurface || "theme";

      const overlayWrap = item.el.closest<HTMLElement>("[data-vcb-overlay]");
      if (overlayWrap && overlayWrap.dataset.vcbOverlay) {
        const overlayId = overlayWrap.dataset.vcbOverlay;
        const activeLayer = overlayWrap.dataset.activeLayer || "all";
        stage.dataset.vcbOverlay = overlayId;
        stage.dataset.activeLayer = activeLayer;

        const srcBtns = Array.from(
          overlayWrap.querySelectorAll<HTMLButtonElement>("[data-vcb-layer-btn]"),
        );
        if (srcBtns.length > 0) {
          layersBar.hidden = false;
          const mirrorWrap = document.createElement("div");
          mirrorWrap.className = "vcb-lightbox__layer-group";
          mirrorWrap.setAttribute("role", "group");
          mirrorWrap.setAttribute("aria-label", "Overlay layers");

          const mirrorBtns: HTMLButtonElement[] = [];
          srcBtns.forEach((srcBtn) => {
            const layer = srcBtn.dataset.vcbLayerBtn;
            if (!layer) return;
            const mb = document.createElement("button");
            mb.type = "button";
            mb.textContent = srcBtn.textContent?.trim() ?? layer;
            mb.dataset.lbLayer = layer;
            const isActive = layer === activeLayer;
            mb.classList.toggle("is-active", isActive);
            mb.setAttribute("aria-pressed", String(isActive));
            mb.addEventListener("click", () => {
              stage.dataset.activeLayer = layer;
              mirrorBtns.forEach((b) => {
                const on = b === mb;
                b.classList.toggle("is-active", on);
                b.setAttribute("aria-pressed", String(on));
              });
            });
            mirrorBtns.push(mb);
            mirrorWrap.appendChild(mb);
          });
          layersBar.appendChild(mirrorWrap);
        } else {
          layersBar.hidden = true;
        }
      } else {
        layersBar.hidden = true;
      }

      const svg = item.el.querySelector("svg");
      const img = item.el.querySelector("img");
      if (svg) {
        stage.appendChild(cloneSvgSafely(svg));
      } else if (img) {
        const hi = document.createElement("img");
        hi.className = "vcb-lightbox__img";
        hi.src = item.el.dataset.zoomSrc || img.currentSrc || img.src;
        hi.alt = img.alt;
        stage.appendChild(hi);
      }
    } else {
      stage.dataset.surface = "theme";
      layersBar.hidden = true;
      const selector = item.el.dataset.vcbZoomChart;
      const host = selector ? document.querySelector<HTMLElement>(selector) : null;
      if (host) {
        const legend = host.querySelector(".vcb-legend");
        if (legend) {
          const legClone = legend.cloneNode(true) as HTMLElement;
          legClone.classList.add("vcb-lightbox__legend");
          stage.appendChild(legClone);
        }
        const svg = host.querySelector("svg");
        if (svg) {
          stage.appendChild(cloneSvgSafely(svg));
        }
      }
    }
  };

  items.forEach((item) => {
    const open = () => {
      const visible = getVisibleItems();
      const idx = visible.indexOf(item);
      if (idx >= 0) {
        show(idx, visible);
      } else {
        show(items.indexOf(item), items);
      }
      if (!dialog.open) dialog.showModal();
    };
    item.el.addEventListener("click", open);
  });

  prevBtn?.addEventListener("click", () => show(cur - 1));
  nextBtn?.addEventListener("click", () => show(cur + 1));
  closeBtn?.addEventListener("click", () => dialog.close());
  dialog.addEventListener("click", (e) => {
    if (e.target === dialog) dialog.close();
  });
  dialog.addEventListener("keydown", (e) => {
    if (e.key === "ArrowLeft") {
      e.preventDefault();
      show(cur - 1);
    } else if (e.key === "ArrowRight") {
      e.preventDefault();
      show(cur + 1);
    }
  });
}

// ===========================================================================
// BOOTSTRAP
// ===========================================================================
function initAll() {
  const resEl = document.getElementById("vcb-benchmark-data");
  const curEl = document.getElementById("vcb-curated-data");
  if (!resEl?.textContent || !curEl?.textContent) return;

  const results = JSON.parse(resEl.textContent) as BenchmarkResults;
  const curated = JSON.parse(curEl.textContent) as CuratedBundle;

  initParetoExplorer(results);
  initVariantRuler(curated);
  initLeaderboardChart(results);
  initCostFrontier(results);
  initCalibrationAndHypotheses(results);
  initVcbLightbox();
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAll, { once: true });
} else {
  initAll();
}
