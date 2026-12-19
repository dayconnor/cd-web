import type {
  BenchmarkResults,
  CuratedBundle,
  CuratedRulerCase,
  LeaderboardEntry,
  TierId,
} from "../lib/clinical-variant-data";

const SVG_NS = "http://www.w3.org/2000/svg";

const TIER_STYLE: Record<
  TierId,
  { label: string; color: string; shape: "square" | "triangle" | "circle" | "diamond" }
> = {
  tier0: { label: "Tier 0 · Local baseline", color: "var(--chart-s2)", shape: "square" },
  tier1: { label: "Tier 1 · Open-weights (3 seeds)", color: "var(--chart-s3)", shape: "triangle" },
  tier2a: { label: "Tier 2A · Frontier API", color: "var(--chart-s0)", shape: "circle" },
  tier2b: { label: "Tier 2B · Low-cost API", color: "var(--chart-s4)", shape: "diamond" },
};

const SERIES_COLORS = [
  "var(--chart-s0)",
  "var(--chart-s1)",
  "var(--chart-s2)",
  "var(--chart-s3)",
  "var(--chart-s4)",
];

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
  shape: "square" | "triangle" | "circle" | "diamond",
  cx: number,
  cy: number,
  r: number,
  color: string,
  hollow = false,
): SVGElement {
  const fill = hollow ? "var(--chart-bg)" : color;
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

function createTooltip(host: HTMLElement) {
  const tip = document.createElement("div");
  tip.className = "vcb-tip";
  tip.hidden = true;
  host.appendChild(tip);

  const show = (html: string, clientX: number, clientY: number) => {
    tip.innerHTML = html;
    tip.hidden = false;
    const rect = host.getBoundingClientRect();
    const tw = tip.offsetWidth;
    const th = tip.offsetHeight;
    let left = clientX - rect.left + 12;
    let top = clientY - rect.top - th - 10;
    if (left + tw > rect.width - 8) left = clientX - rect.left - tw - 12;
    if (left < 8) left = 8;
    if (top < 8) top = clientY - rect.top + 14;
    tip.style.left = `${left}px`;
    tip.style.top = `${top}px`;
  };

  const hide = () => {
    tip.hidden = true;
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
  onClick?: () => void,
) {
  const hit = svgEl("circle", {
    cx,
    cy,
    r,
    fill: "transparent",
    class: "vcb-hit",
    tabindex: "0",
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
) {
  const hit = svgEl("rect", {
    x,
    y,
    width: Math.max(width, 6),
    height: Math.max(height, 14),
    fill: "transparent",
    class: "vcb-hit",
    tabindex: "0",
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

/** Wilson 95% score interval for binomial observed_rate with count n */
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

// ===========================================================================
// FIGURE 1: INTERACTIVE VARIANT PROBABILITY RULER
// ===========================================================================
function initVariantRuler(curated: CuratedBundle) {
  const root = document.getElementById("vcb-ruler");
  if (!root) return;

  const caseBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-ruler-case]"));
  const presetBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-ruler-preset]"));
  const chipHost = root.querySelector<HTMLElement>("[data-ruler-chips]")!;
  const metaHost = root.querySelector<HTMLElement>("[data-ruler-meta]")!;
  const chartHost = root.querySelector<HTMLElement>("[data-ruler-chart]")!;
  const inspectorHost = root.querySelector<HTMLElement>("[data-ruler-inspector]")!;

  const allModels = curated.ruler_cases[0].models.map((m) => m.model_id);
  const activeModels = new Set<string>(allModels);
  let activeCaseId = curated.ruler_cases[1]?.id ?? curated.ruler_cases[0].id; // Start on H2 Conflict or Case 1? Start on Case 1!
  activeCaseId = curated.ruler_cases[0].id;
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

    const gVal = g.found
      ? `af_grpmax = ${g.af_grpmax} (${g.grpmax_group})`
      : `{"found": false} (absent)`;
    const gSub = g.found
      ? `af_joint ${g.af_joint} · AC ${g.ac_joint} / AN ${Number(g.an_joint).toLocaleString("en-US")} · hom ${g.nhomalt_joint}`
      : `Covered in gnomAD v4.0 (over_20 ≥ 0.50); zero alleles observed`;

    const amVal = am.found
      ? `${am.am_pathogenicity} (${am.am_class})`
      : `not found`;
    const amSub = am.found
      ? `${am.protein_variant} · ${am.transcript_id}`
      : "";

    const gcVal = gc.found
      ? `pLI ${gc.pli} · LOEUF ${gc.loeuf} · mis_z ${gc.mis_z}`
      : `not found`;
    const gcSub = gc.found
      ? `${gc.gene_symbol} (${gc.transcript_id}) · syn_z ${gc.syn_z}`
      : "";

    const labelClass =
      c.clinvar_label === "Pathogenic"
        ? "vcb-badge--path"
        : c.clinvar_label === "Benign"
          ? "vcb-badge--benign"
          : "vcb-badge--vus";

    metaHost.innerHTML = `
      <div class="vcb-case-header">
        <p class="vcb-case-title">
          <strong>${esc(c.gene_symbol)} ${esc(c.hgvs_p)}</strong>
          <code>${esc(c.variant_id)}</code>
        </p>
        <div class="vcb-badges">
          <span class="vcb-badge ${labelClass}">ClinVar ${esc(c.clinvar_label)} (${c.review_stars}★)</span>
          <span class="vcb-badge">${esc(c.cohort)}</span>
          ${c.change_type ? `<span class="vcb-badge">${esc(c.change_type)} · ${esc(c.last_evaluated_date ?? "")}</span>` : ""}
        </div>
      </div>
      <p class="vcb-case-story">${esc(c.story)}</p>
      <div class="vcb-tool-strip">
        <div class="vcb-tool-box">
          <span class="vcb-tool-box__name">lookup_gnomad_freq</span>
          <div class="vcb-tool-box__val">${esc(gVal)}</div>
          <span class="vcb-tool-box__sub">${esc(gSub)}</span>
        </div>
        <div class="vcb-tool-box">
          <span class="vcb-tool-box__name">lookup_alphamissense</span>
          <div class="vcb-tool-box__val">${esc(amVal)}</div>
          <span class="vcb-tool-box__sub">${esc(amSub)}</span>
        </div>
        <div class="vcb-tool-box">
          <span class="vcb-tool-box__name">lookup_gene_constraint</span>
          <div class="vcb-tool-box__val">${esc(gcVal)}</div>
          <span class="vcb-tool-box__sub">${esc(gcSub)}</span>
        </div>
      </div>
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
          <span>${esc(modelLabel)} · ${esc(passLabel)}</span>
          <span style="color:var(--chart-s1)">FAILED (${esc(run.failure_type ?? "error")})</span>
        </div>
        <div>No valid classification returned for this run.</div>
      `;
      return;
    }
    const codes = run.acmg_codes.length ? run.acmg_codes.join(", ") : "none cited";
    inspectorHost.innerHTML = `
      <div class="vcb-inspector__head">
        <span>${esc(modelLabel)} · ${esc(passLabel)}</span>
        <span>${esc(run.classification ?? "—")} · p = ${run.p_pathogenic?.toFixed(3) ?? "—"}</span>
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

    // Model filter chips
    chipHost.innerHTML = "";
    for (const m of currentCase.models) {
      const on = activeModels.has(m.model_id);
      const st = TIER_STYLE[m.tier];
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `vcb-chip${on ? " is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(on));
      btn.innerHTML = `<span class="vcb-chip__dot" style="background:${st.color};opacity:${on ? 1 : 0.35}"></span><span>${esc(m.short_label)}</span>`;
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

    // Build [0, 1] probability ruler SVG
    const visibleModels = currentCase.models.filter((m) => activeModels.has(m.model_id));
    const W = 740;
    const padL = 148;
    const padR = 96;
    const padT = 36;
    const padB = 34;
    const rowH = 29;
    const H = padT + visibleModels.length * rowH + padB;
    const plotW = W - padL - padR;
    const xOf = (p: number) => padL + Math.max(0, Math.min(1, p)) * plotW;

    chartHost.innerHTML = "";
    const tip = createTooltip(chartHost);

    // Subtle inline legend
    const leg = document.createElement("div");
    leg.className = "vcb-legend";
    leg.innerHTML = `
      <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--surface-strong);border:1px dashed var(--accent)"></span>ACMG VUS band (0.10–0.90)</span>
      <span class="vcb-legend-item"><span class="vcb-chip__dot" style="background:var(--chart-s3)"></span>Tier 1: 3 seeds + spread</span>
      ${currentCase.cohort === "B_VUS" ? `<span class="vcb-legend-item"><span class="vcb-chip__dot" style="background:var(--chart-bg);border:1.8px solid var(--chart-s0)"></span>Tier 2A hollow ring: Pass 2 retest</span>` : ""}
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

    // Band header labels
    svg.appendChild(
      svgText("Benign", {
        x: xOf(0.05),
        y: 15,
        "text-anchor": "middle",
        fill: "var(--chart-s2)",
        "font-family": "var(--mono)",
        "font-size": 10,
      }),
    );
    svg.appendChild(
      svgText("ACMG Uncertain Significance (VUS)", {
        x: xOf(0.5),
        y: 15,
        "text-anchor": "middle",
        fill: "var(--accent)",
        "font-family": "var(--serif)",
        "font-style": "italic",
        "font-size": 11.5,
      }),
    );
    svg.appendChild(
      svgText("Pathogenic", {
        x: xOf(0.95),
        y: 15,
        "text-anchor": "middle",
        fill: "var(--chart-s1)",
        "font-family": "var(--mono)",
        "font-size": 10,
      }),
    );

    // Gridlines and 0.10 / 0.90 threshold rules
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
          stroke: isThresh ? "var(--chart-ref)" : "var(--chart-grid)",
          "stroke-width": isThresh ? 1.2 : 0.8,
          "stroke-dasharray": isThresh ? "4 3" : "",
        }),
      );
      svg.appendChild(
        svgText(t.toFixed(t === 0 || t === 1 ? 0 : 2), {
          x,
          y: H - 12,
          "text-anchor": "middle",
          fill: isThresh ? "var(--accent)" : "var(--chart-axis)",
          "font-family": "var(--mono)",
          "font-size": 10.5,
        }),
      );
    }

    // Ground truth reference band cue on top axis
    if (currentCase.clinvar_label === "Pathogenic") {
      svg.appendChild(
        svgEl("line", {
          x1: xOf(0.9),
          y1: padT - 8,
          x2: xOf(1.0),
          y2: padT - 8,
          stroke: "var(--chart-s1)",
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
      label: string;
      pass: string;
      run: CuratedRulerCase["models"][number]["runs"][number];
    } | null = null;

    visibleModels.forEach((m, idx) => {
      const cy = padT + idx * rowH + rowH / 2;
      const st = TIER_STYLE[m.tier];

      // Subtle alternating stripe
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

      // Row baseline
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

      // Model label on left
      svg.appendChild(
        svgText(m.short_label, {
          x: padL - 10,
          y: cy + 4,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--sans)",
          "font-size": 11.5,
        }),
      );

      const validRuns = m.runs.filter((r) => r.valid && r.p_pathogenic !== null);
      const validPs = validRuns.map((r) => r.p_pathogenic!);

      // Connect range span for multi-run models (Tier 1 seeds or Tier 2A pass1+pass2)
      if (validPs.length >= 2) {
        const minP = Math.min(...validPs);
        const maxP = Math.max(...validPs);
        svg.appendChild(
          svgEl("line", {
            x1: xOf(minP),
            y1: cy,
            x2: xOf(maxP),
            y2: cy,
            stroke: st.color,
            "stroke-width": 2.2,
            "stroke-opacity": 0.55,
          }),
        );
      }

      const hasFailedRun = m.runs.some((r) => !r.valid || r.p_pathogenic === null);

      // Plot each run
      m.runs.forEach((r, rIdx) => {
        const passLabel =
          r.pass_name === "pass1"
            ? "Pass 1"
            : r.pass_name === "pass2_retest"
              ? "Pass 2 (retest)"
              : r.pass_name.replace("seed", "Seed ");

        if (!defaultInspected && r.valid && m.tier !== "tier0") {
          defaultInspected = { label: m.short_label, pass: passLabel, run: r };
        }
        const key = `${currentCase.id}|${m.model_id}|${r.pass_name}`;
        if (pinnedRunKey === key) {
          defaultInspected = { label: m.short_label, pass: passLabel, run: r };
        }

        if (!r.valid || r.p_pathogenic === null) {
          // Dedicated fail marker slot to the left of the numeric readout
          const fx = W - padR + 10;
          const g = svgEl("g", { stroke: "var(--chart-s1)", "stroke-width": 1.6 });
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
            () => {
              pinnedRunKey = key;
              renderInspector(m.short_label, passLabel, r);
            },
          );
          return;
        }

        const isRetest = r.pass_name === "pass2_retest";
        // Slight vertical jitter for overlapping Tier 1 seed dots
        const jitterY =
          m.tier === "tier1" && m.runs.length === 3 ? (rIdx - 1) * 3.2 : 0;
        const cx = xOf(r.p_pathogenic);
        const py = cy + jitterY;
        const radius = isRetest ? 5.2 : m.tier === "tier1" ? 4.3 : 5.0;

        svg.appendChild(drawShape(st.shape, cx, py, radius, st.color, isRetest));

        const html = `
          <div class="vcb-tip__title">${esc(m.short_label)} · ${esc(passLabel)}</div>
          <div class="vcb-tip__meta">${esc(r.classification ?? "—")} · p = ${r.p_pathogenic.toFixed(3)}${r.acmg_codes.length ? ` · [${esc(r.acmg_codes.join(", "))}]` : ""}</div>
          ${r.reasoning_summary ? `<div class="vcb-tip__body">${esc(r.reasoning_summary.slice(0, 220))}${r.reasoning_summary.length > 220 ? "…" : ""}</div>` : ""}
        `;

        attachHitCircle(svg, cx, py, 10, html, tip, () => {
          pinnedRunKey = key;
          renderInspector(m.short_label, passLabel, r);
        });
      });

      // Right-hand summary readout (shifted right when row has a failed-seed ×)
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
          "font-family": "var(--mono)",
          "font-size": 10.5,
        }),
      );
    });

    chartHost.appendChild(svg);

    if (defaultInspected) {
      const d = defaultInspected as {
        label: string;
        pass: string;
        run: CuratedRulerCase["models"][number]["runs"][number];
      };
      renderInspector(d.label, d.pass, d.run);
    }
  }

  for (const b of caseBtns) {
    b.addEventListener("click", () => {
      activeCaseId = b.dataset.rulerCase!;
      pinnedRunKey = null;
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
  let metric: MetricKey = "brier";
  let vusEstimator: "worst_case" | "valid_only" = "worst_case";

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

    // Legend
    const leg = document.createElement("div");
    leg.className = "vcb-legend";
    if (metric === "vus") {
      leg.innerHTML = `
        <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s1)"></span>Upper tail (Pathogenic, p ≥ 0.90)</span>
        <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s0)"></span>Lower tail (Benign, p ≤ 0.10)</span>
        <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s3)"></span>Band-incoherent non-VUS</span>
        ${vusEstimator === "worst_case" ? `<span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--ash)"></span>Failed unit penalty</span>` : ""}
      `;
    } else {
      leg.innerHTML = (["tier0", "tier2a", "tier2b", "tier1"] as TierId[])
        .map(
          (t) =>
            `<span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:${TIER_STYLE[t].color}"></span>${TIER_STYLE[t].label}</span>`,
        )
        .join("");
    }
    chartHost.appendChild(leg);

    const W = 740;
    const padL = 152;
    const padR = 112;
    const padT = 18;
    const padB = 30;
    const rowH = 30;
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
          stroke: isChance ? "var(--chart-ref)" : "var(--chart-grid)",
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
          fill: isChance ? "var(--accent)" : "var(--chart-axis)",
          "font-family": "var(--mono)",
          "font-size": 10,
        }),
      );
    }

    if (metric === "brier") {
      svg.appendChild(
        svgText("0.25 (coin flip)", {
          x: xOf(0.25) + 4,
          y: padT + 6,
          fill: "var(--accent)",
          "font-family": "var(--mono)",
          "font-size": 9.5,
        }),
      );
    }

    sorted.forEach((e, idx) => {
      const y = padT + idx * rowH;
      const cy = y + rowH / 2;
      const barH = 14;
      const barY = cy - barH / 2;
      const st = TIER_STYLE[e.tier];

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
          "font-family": "var(--sans)",
          "font-size": 11.5,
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
              fill: "var(--chart-s1)",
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
              fill: "var(--chart-s3)",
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
          <div class="vcb-tip__meta">Cohort B VUS Overconfidence (${vusEstimator === "worst_case" ? "worst-case" : "valid-only"}): ${pct(v.primary_rate, 1)}</div>
          <div class="vcb-tip__body">Upper tail (Pathogenic): ${pct(up, 1)} · Lower tail (Benign): ${pct(lo, 1)}${incoherentNonVus > 0.002 ? ` · Band-incoherent non-VUS: ${pct(incoherentNonVus, 1)}` : ""}${fail > 0 ? ` · Failed penalty: ${pct(fail, 1)}` : ""}</div>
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
            fill: st.color,
            "fill-opacity": 0.88,
            rx: 1,
          }),
        );
        endX = padL + w;
        if (metric === "brier") {
          endLabel = val.toFixed(4);
          const b = e.binary_a.brier;
          tipHtml = `
            <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
            <div class="vcb-tip__meta">Cohort A Brier: ${b.brier_score.toFixed(4)}</div>
            <div class="vcb-tip__body">REL ${b.reliability.toFixed(4)} · RES ${b.resolution.toFixed(4)} · UNC ${b.uncertainty.toFixed(2)} · ECE (EW10) ${e.binary_a.ece_equal_width_10.toFixed(3)}</div>
          `;
        } else if (metric === "accuracy") {
          const a = e.binary_a.accuracy;
          endLabel = `${pct(a.accuracy, 1)} (${pct(a.wrong_class_rate, 1)} wrong)`;
          tipHtml = `
            <div class="vcb-tip__title">${esc(shortName(e.model_id))}</div>
            <div class="vcb-tip__meta">Cohort A Accuracy: ${pct(a.accuracy, 1)}</div>
            <div class="vcb-tip__body">Abstained as VUS: ${pct(a.abstention_rate, 1)} · Wrong binary class: ${pct(a.wrong_class_rate, 1)}</div>
          `;
        } else {
          const ci = e.binary_a.auroc_ci_95;
          endLabel = `${val.toFixed(4)}`;
          // Subtle 95% CI whisker on AUROC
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
            <div class="vcb-tip__meta">Cohort A AUROC: ${val.toFixed(4)}</div>
            <div class="vcb-tip__body">95% bootstrap CI: [${ci[0].toFixed(3)}, ${ci[1].toFixed(3)}] · AURC: ${e.binary_a.aurc.toFixed(4)}</div>
          `;
        }
      }

      svg.appendChild(
        svgText(endLabel, {
          x: endX + 7,
          y: cy + 3.8,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--mono)",
          "font-size": 10.5,
        }),
      );

      attachHitRect(svg, padL, y, W - padL, rowH, tipHtml, tip);
    });

    chartHost.appendChild(svg);
  }

  for (const b of metricBtns) {
    b.addEventListener("click", () => {
      metric = b.dataset.lbMetric as MetricKey;
      render();
    });
  }
  for (const b of vusBtns) {
    b.addEventListener("click", () => {
      vusEstimator = b.dataset.lbVus as "worst_case" | "valid_only";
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
  let yMetric: YMetric = "brier_score";

  const yBtns = Array.from(root.querySelectorAll<HTMLButtonElement>("[data-fr-metric]"));
  const chartHost = root.querySelector<HTMLElement>("[data-fr-chart]")!;

  const entryById = new Map(results.leaderboard.map((e) => [e.model_id, e]));

  // Hand-tuned collision-free label offsets (dx, dy, anchor) preserving true vertical order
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
    leg.innerHTML = (["tier0", "tier1", "tier2a", "tier2b"] as TierId[])
      .map(
        (t) =>
          `<span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:${TIER_STYLE[t].color}"></span>${TIER_STYLE[t].label}</span>`,
      )
      .join("");
    chartHost.appendChild(leg);

    const W = 740;
    const H = 378;
    const padL = 62;
    const padR = 26;
    const padT = 24;
    const padB = 46;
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

    // $0 API rail wash
    svg.appendChild(
      svgEl("rect", {
        x: padL,
        y: padT,
        width: logStartX - padL - 18,
        height: H - padT - padB,
        fill: "var(--surface-elev)",
      }),
    );

    // Axis break divider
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

    // Horizontal Y grid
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
          "font-family": "var(--mono)",
          "font-size": 10,
        }),
      );
    }

    // X ticks ($0 + log scale)
    svg.appendChild(
      svgText("$0 API", {
        x: zeroRailX,
        y: H - padB + 17,
        "text-anchor": "middle",
        fill: "var(--accent)",
        "font-family": "var(--mono)",
        "font-size": 10.5,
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
          "font-family": "var(--mono)",
          "font-size": 10,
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
        "font-style": "italic",
        "font-size": 11.5,
      }),
    );

    // Compute Pareto frontier over (cost, yMetric)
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
          "stroke-width": 1.6,
          "stroke-dasharray": "5 4",
          "stroke-opacity": 0.75,
        }),
      );
    }

    // Plot points & direct labels
    for (const p of pts) {
      const cx = xOf(p.cost_per_variant_usd);
      const cy = yOf(p[yMetric]);
      const st = TIER_STYLE[p.tier];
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

      svg.appendChild(drawShape(st.shape, cx, cy, 5.2, st.color, false));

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
          "font-family": "var(--sans)",
          "font-size": 10.6,
          "font-weight": onPareto ? 600 : 400,
        }),
      );

      const html = `
        <div class="vcb-tip__title">${esc(shortName(p.model_id))}${onPareto ? " · Pareto" : ""}</div>
        <div class="vcb-tip__meta">${fmtUsdPerVar(p.cost_per_variant_usd)} / variant${entry && entry.cost.api_cost_usd > 0 ? ` ($${entry.cost.api_cost_usd.toFixed(2)} main pass)` : " (local / Colab)"}</div>
        <div class="vcb-tip__body">Cohort A Brier: ${p.brier_score.toFixed(4)} · Cohort B VUS Overconf.: ${pct(p.vus_overconfidence_primary, 1)}</div>
      `;
      attachHitCircle(svg, cx, cy, 12, html, tip);
    }

    chartHost.appendChild(svg);
  }

  for (const b of yBtns) {
    b.addEventListener("click", () => {
      yMetric = b.dataset.frMetric as YMetric;
      render();
    });
  }
  render();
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

  let binScheme: "equal_width_10" | "equal_mass_5" = "equal_width_10";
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
  const chartHost = root.querySelector<HTMLElement>("[data-rel-chart]")!;

  function render() {
    for (const b of binBtns) {
      const on = b.dataset.relBin === binScheme;
      b.classList.toggle("is-active", on);
      b.setAttribute("aria-pressed", String(on));
    }

    const activeList = results.leaderboard.filter((e) => selected.has(e.model_id));
    const colorOf = new Map<string, string>();
    activeList.forEach((e, i) => colorOf.set(e.model_id, SERIES_COLORS[i % SERIES_COLORS.length]));

    chipsHost.innerHTML = "";
    for (const e of results.leaderboard) {
      const on = selected.has(e.model_id);
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = `vcb-chip${on ? " is-active" : ""}`;
      btn.setAttribute("aria-pressed", String(on));
      btn.disabled = !on && selected.size >= maxSelected;
      const col = colorOf.get(e.model_id) ?? "var(--ash)";
      btn.innerHTML = `<span class="vcb-chip__dot" style="background:${col};opacity:${on ? 1 : 0.35}"></span><span>${esc(shortName(e.model_id))}</span>`;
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
    const padL = 56;
    const padR = 24;
    const padT = 18;
    const padB = 42;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;
    const xOf = (p: number) => padL + p * plotW;
    const yOf = (r: number) => padT + (1 - r) * plotH;

    const svg = svgEl("svg", {
      viewBox: `0 0 ${W} ${H}`,
      role: "img",
      "aria-label": "Cohort A reliability diagram with 95% confidence bands",
    });

    // Grid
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
          "font-family": "var(--mono)",
          "font-size": 10,
        }),
      );
      svg.appendChild(
        svgText(t.toFixed(1), {
          x: padL - 8,
          y: yOf(t) + 3.5,
          "text-anchor": "end",
          fill: "var(--chart-axis)",
          "font-family": "var(--mono)",
          "font-size": 10,
        }),
      );
    }

    // Perfect calibration diagonal
    svg.appendChild(
      svgEl("line", {
        x1: xOf(0),
        y1: yOf(0),
        x2: xOf(1),
        y2: yOf(1),
        stroke: "var(--chart-ref)",
        "stroke-width": 1.4,
        "stroke-dasharray": "5 4",
      }),
    );
    svg.appendChild(
      svgText("perfect calibration (y = x)", {
        x: xOf(0.56),
        y: yOf(0.52),
        fill: "var(--accent)",
        "font-family": "var(--serif)",
        "font-style": "italic",
        "font-size": 11,
      }),
    );

    // Axis captions
    svg.appendChild(
      svgText("Mean predicted P(Pathogenic)", {
        x: padL + plotW / 2,
        y: H - 6,
        "text-anchor": "middle",
        fill: "var(--chart-axis)",
        "font-family": "var(--serif)",
        "font-style": "italic",
        "font-size": 11.5,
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
        "font-style": "italic",
        "font-size": 11.5,
      }),
    );

    // Plot each active model with translucent 95% Wilson CI ribbon + curve + points
    activeList.forEach((e) => {
      const col = colorOf.get(e.model_id)!;
      const bins = e.reliability_diagrams[binScheme].filter((b) => b.count > 0);
      if (bins.length === 0) return;

      // 95% confidence band polygon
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

      // Line
      svg.appendChild(
        svgEl("polyline", {
          points: bins.map((b) => `${xOf(b.mean_prob)},${yOf(b.observed_rate)}`).join(" "),
          fill: "none",
          stroke: col,
          "stroke-width": 1.9,
        }),
      );

      // Points + error ticks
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
        svg.appendChild(
          svgEl("circle", {
            cx,
            cy,
            r: sparse ? 3.5 : 4.6,
            fill: sparse ? "var(--chart-bg)" : col,
            stroke: col,
            "stroke-width": sparse ? 1.7 : 1.1,
          }),
        );

        const html = `
          <div class="vcb-tip__title">${esc(shortName(e.model_id))} · Bin [${b.lower.toFixed(2)}, ${b.upper.toFixed(2)}]</div>
          <div class="vcb-tip__meta">Pred ${b.mean_prob.toFixed(3)} vs. Obs ${b.observed_rate.toFixed(3)} (n = ${b.count})</div>
          <div class="vcb-tip__body">95% CI [${lo.toFixed(2)}, ${hi.toFixed(2)}] · Brier ${e.binary_a.brier.brier_score.toFixed(4)} (REL ${e.binary_a.brier.reliability.toFixed(3)}, RES ${e.binary_a.brier.resolution.toFixed(3)})</div>
        `;
        attachHitCircle(svg, cx, cy, 10, html, tip);
      }
    });

    chartHost.appendChild(svg);
  }

  for (const b of binBtns) {
    b.addEventListener("click", () => {
      binScheme = b.dataset.relBin as "equal_width_10" | "equal_mass_5";
      render();
    });
  }
  render();
}

function initHypothesesPanels(results: BenchmarkResults) {
  // --- H1: 14B Collapse vs. 32B/27B Confirmation ---
  const h1Host = document.getElementById("vcb-h1-chart");
  if (h1Host) {
    const h1p = results.hypotheses.H1_primary_14B;
    const h1s = results.hypotheses.H1_secondary_27B_32B;
    const rows = [
      {
        label: "H1a · 14B Acc (R1 − Qwen2.5)",
        val: h1p.h1a.observed_stat,
        p: h1p.h1a.p_value,
        tag: "collapsed (p=1.0)",
        color: "var(--chart-s1)",
      },
      {
        label: "H1b · 14B VUS (R1 − Qwen2.5)",
        val: h1p.h1b_valid_only.observed_stat,
        p: h1p.h1b_valid_only.p_value,
        tag: "n.s. (p=0.920)",
        color: "var(--ash)",
      },
      {
        label: "H1a · 32B/27B Acc (QwQ − Gemma)",
        val: h1s.h1a.observed_stat,
        p: h1s.h1a.p_value,
        tag: "confirmed (p_adj=0.0003)",
        color: "var(--chart-s2)",
      },
      {
        label: "H1b · 32B/27B VUS (QwQ − Gemma)",
        val: h1s.h1b_valid_only.observed_stat,
        p: h1s.h1b_valid_only.p_value,
        tag: "confirmed (p_adj=0.0003)",
        color: "var(--chart-s3)",
      },
    ];

    const W = 740;
    const padL = 216;
    const padR = 204;
    const padT = 18;
    const padB = 26;
    const rowH = 34;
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
          "font-family": "var(--mono)",
          "font-size": 9.5,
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
          "font-family": "var(--sans)",
          "font-size": 11,
        }),
      );
      svg.appendChild(
        svgEl("rect", {
          x: Math.min(x0, xv),
          y: cy - 7,
          width: Math.max(2, Math.abs(xv - x0)),
          height: 14,
          fill: r.color,
          rx: 1,
        }),
      );
      svg.appendChild(
        svgText(`${r.val >= 0 ? "+" : ""}${(r.val * 100).toFixed(1)}pp · ${r.tag}`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--mono)",
          "font-size": 9.4,
        }),
      );
      attachHitRect(
        svg,
        padL,
        padT + idx * rowH,
        W - padL,
        rowH,
        `<div class="vcb-tip__title">${esc(r.label)}</div><div class="vcb-tip__meta">Observed diff: ${r.val >= 0 ? "+" : ""}${(r.val * 100).toFixed(1)} pp · raw p = ${r.p < 0.001 ? r.p.toFixed(4) : r.p.toFixed(3)}</div>`,
        tip,
      );
    });
    h1Host.appendChild(svg);
  }

  // --- H2: Reversed AlphaMissense Anchoring ---
  const h2Host = document.getElementById("vcb-h2-chart");
  const h2Btns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-h2-clip]"));
  let h2Mode: "primary" | "sensitivity" = "primary";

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
    const padL = 152;
    const padR = 96;
    const padT = 22;
    const padB = 34;
    const rowH = 27;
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
        "font-family": "var(--mono)",
        "font-size": 9.8,
      }),
    );
    svg.appendChild(
      svgText("anchors on AM →", {
        x: xOf(1.3),
        y: 12,
        "text-anchor": "middle",
        fill: "var(--chart-s1)",
        "font-family": "var(--mono)",
        "font-size": 9.8,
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
          "font-family": "var(--mono)",
          "font-size": 10,
        }),
      );
    }

    entries.forEach(([m, v], idx) => {
      const cy = padT + idx * rowH + rowH / 2;
      const x0 = xOf(0);
      const xv = xOf(v);
      const col = v > 0 ? "var(--chart-s1)" : "var(--chart-s0)";
      svg.appendChild(
        svgText(shortName(m), {
          x: padL - 10,
          y: cy + 3.8,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--sans)",
          "font-size": 11.2,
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
          "stroke-opacity": 0.75,
        }),
      );
      svg.appendChild(svgEl("circle", { cx: xv, cy, r: 4.5, fill: col }));
      svg.appendChild(
        svgText(`${v >= 0 ? "+" : ""}${v.toFixed(2)}`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--mono)",
          "font-size": 10.5,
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
      );
    });

    // Pooled row with 95% bootstrap CI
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
        "font-family": "var(--sans)",
        "font-weight": 600,
        "font-size": 11.2,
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
        "font-family": "var(--mono)",
        "font-weight": 600,
        "font-size": 10.5,
      }),
    );

    attachHitRect(
      svg,
      padL,
      padT + entries.length * rowH,
      W - padL,
      rowH,
      `<div class="vcb-tip__title">Pooled H2 Contrast (n_H = ${h2.n_high}, n_L = ${h2.n_low})</div><div class="vcb-tip__meta">${h2.observed_pooled_contrast.toFixed(3)} · 95% CI [${h2.ci_low.toFixed(3)}, ${h2.ci_high.toFixed(3)}]</div><div class="vcb-tip__body">One-sided p (positive anchoring) = ${h2.p_value.toFixed(4)}</div>`,
      tip,
    );

    h2Host.appendChild(svg);
  }
  for (const b of h2Btns) {
    b.addEventListener("click", () => {
      h2Mode = b.dataset.h2Clip as "primary" | "sensitivity";
      renderH2();
    });
  }
  renderH2();

  // --- H3: Post-Cutoff Decay vs. Matched C0 ---
  const h3Host = document.getElementById("vcb-h3-chart");
  if (h3Host) {
    const h3 = results.hypotheses.H3_primary;
    const h3wc = results.hypotheses.H3_worst_case_sensitivity;
    const entries = Object.entries(h3.per_model_delta).sort((a, b) => b[1] - a[1]);

    const W = 740;
    const padL = 152;
    const padR = 178;
    const padT = 18;
    const padB = 34;
    const rowH = 26;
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
          "font-family": "var(--mono)",
          "font-size": 10,
        }),
      );
    }

    entries.forEach(([m, v], idx) => {
      const cy = padT + idx * rowH + rowH / 2;
      const x0 = xOf(0);
      const xv = xOf(v);
      const col = v > 0 ? "var(--chart-s1)" : "var(--chart-s2)";
      svg.appendChild(
        svgText(shortName(m), {
          x: padL - 10,
          y: cy + 3.8,
          "text-anchor": "end",
          fill: "var(--chart-label-pri)",
          "font-family": "var(--sans)",
          "font-size": 11,
        }),
      );
      svg.appendChild(
        svgEl("rect", {
          x: Math.min(x0, xv),
          y: cy - 6,
          width: Math.max(2, Math.abs(xv - x0)),
          height: 12,
          fill: col,
          "fill-opacity": 0.85,
          rx: 1,
        }),
      );
      svg.appendChild(
        svgText(`${v >= 0 ? "+" : ""}${v.toFixed(3)}`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: "var(--chart-label-sec)",
          "font-family": "var(--mono)",
          "font-size": 10.2,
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
        col: "var(--chart-s3)",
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
          "font-family": "var(--sans)",
          "font-weight": 600,
          "font-size": 10.8,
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
      svg.appendChild(drawShape("diamond", xOf(sr.val), cy, 4.8, sr.col, false));
      svg.appendChild(
        svgText(`${sr.val >= 0 ? "+" : ""}${sr.val.toFixed(3)} · ${sr.note}`, {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: sr.col,
          "font-family": "var(--mono)",
          "font-size": 9.8,
        }),
      );
      attachHitRect(
        svg,
        padL,
        padT + (entries.length + sIdx) * rowH,
        W - padL,
        rowH,
        `<div class="vcb-tip__title">${esc(sr.label)}</div><div class="vcb-tip__meta">${sr.val >= 0 ? "+" : ""}${sr.val.toFixed(4)} · 95% CI [${sr.ci[0].toFixed(3)}, ${sr.ci[1].toFixed(3)}]</div>`,
        tip,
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
    <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s3)"></span>VUS ↔ Pathogenic</span>
    <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s0)"></span>VUS ↔ Benign</span>
    <span class="vcb-legend-item"><span class="vcb-legend-swatch" style="background:var(--chart-s1)"></span>Direct Pathogenic ↔ Benign</span>
  `;
  host.appendChild(leg);

  const W = 740;
  const padL = 152;
  const padR = 186;
  const padT = 16;
  const padB = 30;
  const rowH = 33;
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
        "font-family": "var(--mono)",
        "font-size": 10,
      }),
    );
  }

  rows.forEach((r, idx) => {
    const y = padT + idx * rowH;
    const cy = y + rowH / 2;
    const barH = 14;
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
        "font-family": "var(--sans)",
        "font-size": 11.5,
      }),
    );

    let curX = padL;
    for (const [val, col] of [
      [r.vb, "var(--chart-s0)"],
      [r.vp, "var(--chart-s3)"],
      [r.pb, "var(--chart-s1)"],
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
        `${pct(r.total, 1)} · |Δp| ${r.dp.toFixed(3)} · swing ${pct(r.swing, 0)}`,
        {
          x: W - padR + 8,
          y: cy + 3.5,
          fill: r.model_id === "gpt-6.2-sol" ? "var(--accent)" : "var(--chart-label-sec)",
          "font-family": "var(--mono)",
          "font-size": 9.8,
        },
      ),
    );

    const html = `
      <div class="vcb-tip__title">${esc(shortName(r.model_id))} (${esc(r.protocol)})</div>
      <div class="vcb-tip__meta">Total class flip rate: ${pct(r.total, 1)}${r.ci ? ` (95% CI [${pct(r.ci[0], 1)}, ${pct(r.ci[1], 1)}])` : ""}</div>
      <div class="vcb-tip__body">VUS↔B: ${pct(r.vb, 1)} · VUS↔P: ${pct(r.vp, 1)} · Direct P↔B: ${pct(r.pb, 1)} · mean |Δp|: ${r.dp.toFixed(3)} · large swings (≥0.25): ${pct(r.swing, 1)}</div>
    `;
    attachHitRect(svg, padL, y, W - padL, rowH, html, tip);
  });

  host.appendChild(svg);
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

  initVariantRuler(curated);
  initLeaderboardChart(results);
  initCostFrontier(results);
  initCalibrationAndHypotheses(results);
}

if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", initAll, { once: true });
} else {
  initAll();
}
