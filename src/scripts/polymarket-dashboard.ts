import type {
  PolymarketDashboardData,
  Rq2PriceBandRow,
} from "../lib/polymarket-dashboard";

// Theme-aware categorical palette and chart chrome driven by site.css tokens.
const SERIES_COLORS = [
  "var(--chart-s0)",
  "var(--chart-s1)",
  "var(--chart-s2)",
  "var(--chart-s3)",
  "var(--chart-s4)",
];
const MUTED_COLOR = "var(--chart-muted)";
const REF_COLOR = "var(--chart-ref)";
const GRID_COLOR = "var(--chart-grid)";
const AXIS_TEXT = "var(--chart-axis)";
const BORDER_COLOR = "var(--chart-border)";
const STRIPE_COLOR = "var(--chart-stripe)";
const LABEL_PRI = "var(--chart-label-pri)";
const LABEL_SEC = "var(--chart-label-sec)";
const OPEN_FILL = "var(--ground)";

const SLOT: Record<string, number> = {
  "non-crypto": 0,
  crypto: 1,
  sports: 0,
  politics: 2,
  weather: 3,
  other: 4,
  event: 0,
  template: 1,
};

const SUBJECTS = ["crypto", "sports", "politics", "weather", "other"] as const;
const HORIZON_LABEL: Record<string, string> = {
  "1w": "1 week",
  "1d": "1 day",
  "1h": "1 hour",
};
const BAND_ORDER = ["0.1c", "0.2-0.5c", "0.6-2c", "2.1-5c", "5.1-10c"];

const colorFor = (entity: string) => SERIES_COLORS[SLOT[entity] ?? 0];

const SVG_NS = "http://www.w3.org/2000/svg";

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
    history.replaceState(null, "", url.pathname + url.search);
  } catch {}
}

function fmtInt(n: number): string {
  return Math.round(n).toLocaleString("en-US");
}

function fmtSigned(n: number, digits = 3): string {
  const s = n.toFixed(digits);
  return n >= 0 ? `+${s}` : s;
}

function fmtCi(
  est: number | null,
  lo: number | null,
  hi: number | null,
  digits = 3,
  signed = true,
): string {
  if (est === null) return "—";
  const main = signed ? fmtSigned(est, digits) : est.toFixed(digits);
  if (lo === null || hi === null) return main;
  return `${main} [${lo.toFixed(digits)}, ${hi.toFixed(digits)}]`;
}

function niceTicks(min: number, max: number, count = 5): number[] {
  if (min === max) {
    min -= 1;
    max += 1;
  }
  const span = max - min;
  const rawStep = span / Math.max(count - 1, 1);
  const mag = 10 ** Math.floor(Math.log10(rawStep));
  const norm = rawStep / mag;
  const niceNorm = norm <= 1 ? 1 : norm <= 2 ? 2 : norm <= 5 ? 5 : 10;
  const step = niceNorm * mag;
  const start = Math.ceil(min / step) * step;
  const ticks: number[] = [];
  for (let v = start; v <= max + step * 1e-6; v += step) {
    ticks.push(Math.abs(v) < step * 1e-9 ? 0 : Number(v.toPrecision(10)));
  }
  return ticks;
}

function formatTick(v: number): string {
  const a = Math.abs(v);
  if (a === 0) return "0";
  if (a >= 10) return v.toFixed(0);
  if (a >= 1) return Number(v.toFixed(1)).toString();
  if (a >= 0.1) return Number(v.toFixed(2)).toString();
  return Number(v.toFixed(3)).toString();
}

function squareMark(
  cx: number,
  cy: number,
  r: number,
  color: string,
  open: boolean,
): SVGElement {
  return svgEl("rect", {
    x: cx - r,
    y: cy - r,
    width: r * 2,
    height: r * 2,
    fill: open ? OPEN_FILL : color,
    stroke: color,
    "stroke-width": open ? 1.7 : 1.1,
  });
}

let activeTipHide: (() => void) | null = null;
let activeTipHost: HTMLElement | null = null;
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
  tip.className = "dash-tip";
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

function attachHit(
  parent: SVGElement,
  cx: number,
  cy: number,
  html: string,
  tip: ReturnType<typeof createTooltip>,
  ariaLabel: string,
) {
  const hit = svgEl("circle", {
    cx,
    cy,
    r: 13,
    fill: "transparent",
    class: "dash-hit",
    tabindex: "0",
    "aria-label": ariaLabel,
  });
  hit.addEventListener("pointerenter", (e) => tip.show(html, e.clientX, e.clientY));
  hit.addEventListener("pointermove", (e) => tip.show(html, e.clientX, e.clientY));
  hit.addEventListener("pointerleave", tip.hide);
  hit.addEventListener("focus", () => {
    const r = hit.getBoundingClientRect();
    tip.show(html, r.left + r.width / 2, r.top);
  });
  hit.addEventListener("blur", tip.hide);
  parent.appendChild(hit);
}

function renderLegend(items: { label: string; color: string }[]): HTMLElement {
  const wrap = document.createElement("div");
  wrap.className = "dash-legend";
  for (const item of items) {
    const el = document.createElement("span");
    el.className = "dash-legend-item";
    const swatch = document.createElement("span");
    swatch.className = "dash-legend-swatch";
    swatch.style.background = item.color;
    swatch.setAttribute("aria-hidden", "true");
    const txt = document.createElement("span");
    txt.textContent = item.label;
    el.append(swatch, txt);
    wrap.appendChild(el);
  }
  return wrap;
}

interface CalPoint {
  mean_price: number;
  win_rate: number;
  lo: number | null;
  hi: number | null;
  n: number;
}

interface CalSeries {
  entity: string;
  points: CalPoint[];
}

function renderCalibrationChart(
  container: HTMLElement,
  series: CalSeries[],
  showCi = true,
) {
  container.innerHTML = "";
  const host = document.createElement("div");
  host.className = "dash-chart-host";

  const legend = renderLegend(
    series.map((s) => ({
      label: s.entity,
      color: colorFor(s.entity),
    })),
  );
  const diagItem = document.createElement("span");
  diagItem.className = "dash-legend-item";
  diagItem.innerHTML = `<span class="dash-legend-line" aria-hidden="true"></span><span>perfect calibration</span>`;
  legend.prepend(diagItem);
  host.appendChild(legend);

  const W = 500;
  const H = 408;
  const pad = { l: 54, r: 18, t: 14, b: 44 };
  const plot = Math.min(W - pad.l - pad.r, H - pad.t - pad.b);
  const x0 = pad.l + (W - pad.l - pad.r - plot) / 2;
  const y0 = pad.t;

  const sx = (v: number) => x0 + ((v + 0.02) / 1.04) * plot;
  const sy = (v: number) => y0 + (1 - (v + 0.02) / 1.04) * plot;

  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    class: "dash-svg dash-svg--cal",
    role: "img",
    "aria-label": "Calibration curve: mean price vs. observed win frequency",
  });

  const ticks = [0, 0.2, 0.4, 0.6, 0.8, 1.0];
  for (const t of ticks) {
    const gx = sx(t);
    const gy = sy(t);
    svg.append(
      svgEl("line", { x1: gx, y1: y0, x2: gx, y2: y0 + plot, stroke: GRID_COLOR }),
      svgEl("line", { x1: x0, y1: gy, x2: x0 + plot, y2: gy, stroke: GRID_COLOR }),
    );
    const tx = svgEl("text", {
      x: gx,
      y: y0 + plot + 18,
      fill: AXIS_TEXT,
      "font-size": 13,
      "text-anchor": "middle",
      "font-family": "var(--serif)",
    });
    tx.textContent = t.toFixed(1);
    const ty = svgEl("text", {
      x: x0 - 9,
      y: gy + 4,
      fill: AXIS_TEXT,
      "font-size": 13,
      "text-anchor": "end",
      "font-family": "var(--serif)",
    });
    ty.textContent = t.toFixed(1);
    svg.append(tx, ty);
  }

  // Open bottom/left axes + diagonal
  svg.append(
    svgEl("line", { x1: x0, y1: y0 + plot, x2: x0 + plot, y2: y0 + plot, stroke: BORDER_COLOR }),
    svgEl("line", { x1: x0, y1: y0, x2: x0, y2: y0 + plot, stroke: BORDER_COLOR }),
    svgEl("line", {
      x1: sx(0),
      y1: sy(0),
      x2: sx(1),
      y2: sy(1),
      stroke: REF_COLOR,
      "stroke-width": 1.25,
      "stroke-dasharray": "4 4",
    }),
  );

  const xTitle = svgEl("text", {
    x: x0 + plot / 2,
    y: y0 + plot + 38,
    fill: AXIS_TEXT,
    "font-size": 13.5,
    "text-anchor": "middle",
    "font-family": "var(--serif)",
  });
  xTitle.textContent = "mean price (probability)";
  const yTitle = svgEl("text", {
    x: 16,
    y: y0 + plot / 2,
    fill: AXIS_TEXT,
    "font-size": 13.5,
    "text-anchor": "middle",
    "font-family": "var(--serif)",
    transform: `rotate(-90 16 ${y0 + plot / 2})`,
  });
  yTitle.textContent = "observed win frequency";
  svg.append(xTitle, yTitle);

  host.appendChild(svg);
  const tip = createTooltip(host);
  const hitLayer = svgEl("g");

  for (const s of series) {
    const pts = [...s.points].sort((a, b) => a.mean_price - b.mean_price);
    if (pts.length === 0) continue;
    const c = colorFor(s.entity);

    const pathData = pts
      .map((p, i) => `${i === 0 ? "M" : "L"}${sx(p.mean_price).toFixed(2)},${sy(p.win_rate).toFixed(2)}`)
      .join(" ");
    svg.appendChild(
      svgEl("path", {
        d: pathData,
        fill: "none",
        stroke: c,
        "stroke-width": 1.9,
        opacity: 0.9,
      }),
    );

    for (const p of pts) {
      const cx = sx(p.mean_price);
      const cy = sy(p.win_rate);
      const noCi = p.lo === null || p.hi === null;
      const open = p.n < 30 || (showCi && noCi);

      if (showCi && p.lo !== null && p.hi !== null) {
        const yLo = sy(Math.max(-0.02, p.lo));
        const yHi = sy(Math.min(1.02, p.hi));
        svg.append(
          svgEl("line", { x1: cx, y1: yLo, x2: cx, y2: yHi, stroke: c, "stroke-width": 1.25, opacity: 0.8 }),
          svgEl("line", { x1: cx - 3, y1: yLo, x2: cx + 3, y2: yLo, stroke: c, "stroke-width": 1.25, opacity: 0.8 }),
          svgEl("line", { x1: cx - 3, y1: yHi, x2: cx + 3, y2: yHi, stroke: c, "stroke-width": 1.25, opacity: 0.8 }),
        );
      }

      svg.appendChild(squareMark(cx, cy, 4.1, c, open));

      const ciVal = noCi ? "n/a" : `[${p.lo!.toFixed(3)}, ${p.hi!.toFixed(3)}]`;
      const html = `
        <div class="dash-tip__title">${s.entity}</div>
        <div class="dash-tip__grid">
          <span class="dash-tip__k">Mean price</span><span class="dash-tip__v">${p.mean_price.toFixed(3)}</span>
          <span class="dash-tip__k">Win rate</span><span class="dash-tip__v">${p.win_rate.toFixed(3)}</span>
          ${showCi ? `<span class="dash-tip__k">95% CI</span><span class="dash-tip__v">${ciVal}</span>` : ""}
          <span class="dash-tip__k">Markets</span><span class="dash-tip__v">${fmtInt(p.n)}</span>
        </div>
      `;
      attachHit(
        hitLayer,
        cx,
        cy,
        html,
        tip,
        `${s.entity}, mean price ${p.mean_price.toFixed(3)}, win rate ${p.win_rate.toFixed(3)}, ${fmtInt(p.n)} markets`,
      );
    }
  }

  svg.appendChild(hitLayer);
  container.appendChild(host);
}

interface ForestRow {
  label: string;
  est: number;
  lo: number;
  hi: number;
  primary: boolean;
}

function renderForestChart(
  container: HTMLElement,
  rows: ForestRow[],
  xTitleText: string,
  zero = 0,
) {
  container.innerHTML = "";
  const host = document.createElement("div");
  host.className = "dash-chart-host";

  const rowH = 30;
  const maxLabelLen = Math.max(...rows.map((r) => r.label.length), 14);
  const leftPad = Math.min(240, Math.max(130, maxLabelLen * 6.5 + 16));
  const W = 540;
  const pad = { l: leftPad, r: 22, t: 14, b: 44 };
  const plotH = Math.max(120, rows.length * rowH + 10);
  const H = plotH + pad.t + pad.b;
  const plotW = W - pad.l - pad.r;

  const vals = rows.flatMap((r) => [r.est, r.lo, r.hi]).concat([zero]);
  const rawMin = Math.min(...vals);
  const rawMax = Math.max(...vals);
  const span = Math.max(rawMax - rawMin, 1e-4);
  const xMin = rawMin - span * 0.08;
  const xMax = rawMax + span * 0.08;
  const sx = (v: number) => pad.l + ((v - xMin) / (xMax - xMin)) * plotW;

  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    class: "dash-svg",
    role: "img",
    "aria-label": `Forest plot: ${xTitleText}`,
  });

  const ticks = niceTicks(xMin, xMax, 5);
  for (const t of ticks) {
    const gx = sx(t);
    svg.appendChild(svgEl("line", { x1: gx, y1: pad.t, x2: gx, y2: pad.t + plotH, stroke: GRID_COLOR }));
    const lbl = svgEl("text", {
      x: gx,
      y: pad.t + plotH + 17,
      fill: AXIS_TEXT,
      "font-size": 13,
      "text-anchor": "middle",
      "font-family": "var(--serif)",
    });
    lbl.textContent = formatTick(t);
    svg.appendChild(lbl);
  }

  svg.appendChild(
    svgEl("line", {
      x1: sx(zero),
      y1: pad.t,
      x2: sx(zero),
      y2: pad.t + plotH,
      stroke: REF_COLOR,
      "stroke-width": 1.25,
    }),
  );

  svg.appendChild(
    svgEl("line", {
      x1: pad.l,
      y1: pad.t + plotH,
      x2: pad.l + plotW,
      y2: pad.t + plotH,
      stroke: BORDER_COLOR,
    }),
  );

  const xTitle = svgEl("text", {
    x: pad.l + plotW / 2,
    y: H - 6,
    fill: AXIS_TEXT,
    "font-size": 13.5,
    "text-anchor": "middle",
    "font-family": "var(--serif)",
  });
  xTitle.textContent = xTitleText;
  svg.appendChild(xTitle);

  host.appendChild(svg);
  const tip = createTooltip(host);
  const hitLayer = svgEl("g");

  rows.forEach((r, idx) => {
    const cy = pad.t + (idx + 0.5) * (plotH / rows.length);
    const c = r.primary ? SERIES_COLORS[0] : MUTED_COLOR;
    const xEst = sx(r.est);
    const xLo = sx(r.lo);
    const xHi = sx(r.hi);

    if (idx % 2 === 1) {
      svg.appendChild(
        svgEl("rect", {
          x: pad.l,
          y: cy - rowH / 2,
          width: plotW,
          height: rowH,
          fill: STRIPE_COLOR,
        }),
      );
    }

    const labelEl = svgEl("text", {
      x: pad.l - 10,
      y: cy + 4,
      fill: r.primary ? LABEL_PRI : LABEL_SEC,
      "font-size": 13.2,
      "font-weight": 400,
      "text-anchor": "end",
      "font-family": "var(--serif)",
    });
    labelEl.textContent = r.label;
    svg.appendChild(labelEl);

    svg.append(
      svgEl("line", { x1: xLo, y1: cy, x2: xHi, y2: cy, stroke: c, "stroke-width": 1.6 }),
      svgEl("line", { x1: xLo, y1: cy - 3.5, x2: xLo, y2: cy + 3.5, stroke: c, "stroke-width": 1.4 }),
      svgEl("line", { x1: xHi, y1: cy - 3.5, x2: xHi, y2: cy + 3.5, stroke: c, "stroke-width": 1.4 }),
    );
    svg.appendChild(squareMark(xEst, cy, r.primary ? 4.3 : 3.5, c, !r.primary));

    const html = `
      <div class="dash-tip__title">${r.label}</div>
      <div class="dash-tip__grid">
        <span class="dash-tip__k">Estimate</span><span class="dash-tip__v">${r.est.toFixed(4)}</span>
        <span class="dash-tip__k">95% CI</span><span class="dash-tip__v">[${r.lo.toFixed(4)}, ${r.hi.toFixed(4)}]</span>
      </div>
    `;
    attachHit(
      hitLayer,
      xEst,
      cy,
      html,
      tip,
      `${r.label}, estimate ${r.est.toFixed(4)}, CI ${r.lo.toFixed(4)} to ${r.hi.toFixed(4)}`,
    );
  });

  svg.appendChild(hitLayer);
  container.appendChild(host);
}

interface DotPoint {
  group: string;
  xKey: string;
  y: number;
  lo: number | null;
  hi: number | null;
  n: number;
}

function renderDotChart(
  container: HTMLElement,
  points: DotPoint[],
  order: string[],
  yTitleText: string,
  formatVal: (v: number) => string,
  ciDigits: number,
) {
  container.innerHTML = "";
  const host = document.createElement("div");
  host.className = "dash-chart-host";

  const presentGroups = Object.keys(SLOT).filter((g) => points.some((p) => p.group === g));
  host.appendChild(
    renderLegend(presentGroups.map((g) => ({ label: g, color: colorFor(g) }))),
  );

  const W = 760;
  const H = 352;
  const pad = { l: 64, r: 22, t: 14, b: 40 };
  const plotW = W - pad.l - pad.r;
  const plotH = H - pad.t - pad.b;

  const yVals = points
    .flatMap((p) => [p.y, p.lo ?? p.y, p.hi ?? p.y])
    .concat([0]);
  const rawMin = Math.min(...yVals);
  const rawMax = Math.max(...yVals);
  const span = Math.max(rawMax - rawMin, 1e-4);
  const yMin = rawMin - span * 0.1;
  const yMax = rawMax + span * 0.1;

  const sx = (pos: number) => pad.l + ((pos + 0.5) / order.length) * plotW;
  const sy = (v: number) => pad.t + (1 - (v - yMin) / (yMax - yMin)) * plotH;

  const svg = svgEl("svg", {
    viewBox: `0 0 ${W} ${H}`,
    class: "dash-svg",
    role: "img",
    "aria-label": `Longshot bias by price band: ${yTitleText}`,
  });

  const ticks = niceTicks(yMin, yMax, 6);
  for (const t of ticks) {
    const gy = sy(t);
    svg.appendChild(svgEl("line", { x1: pad.l, y1: gy, x2: pad.l + plotW, y2: gy, stroke: GRID_COLOR }));
    const lbl = svgEl("text", {
      x: pad.l - 10,
      y: gy + 4,
      fill: AXIS_TEXT,
      "font-size": 13,
      "text-anchor": "end",
      "font-family": "var(--serif)",
    });
    lbl.textContent = formatTick(t);
    svg.appendChild(lbl);
  }

  svg.appendChild(
    svgEl("line", {
      x1: pad.l,
      y1: sy(0),
      x2: pad.l + plotW,
      y2: sy(0),
      stroke: REF_COLOR,
      "stroke-width": 1.25,
    }),
  );

  order.forEach((band, i) => {
    const cx = sx(i);
    if (i > 0) {
      svg.appendChild(
        svgEl("line", {
          x1: pad.l + (i / order.length) * plotW,
          y1: pad.t,
          x2: pad.l + (i / order.length) * plotW,
          y2: pad.t + plotH,
          stroke: GRID_COLOR,
        }),
      );
    }
    const lbl = svgEl("text", {
      x: cx,
      y: pad.t + plotH + 20,
      fill: AXIS_TEXT,
      "font-size": 13.5,
      "text-anchor": "middle",
      "font-family": "var(--serif)",
    });
    lbl.textContent = band;
    svg.appendChild(lbl);
  });

  const yTitle = svgEl("text", {
    x: 16,
    y: pad.t + plotH / 2,
    fill: AXIS_TEXT,
    "font-size": 13.5,
    "text-anchor": "middle",
    "font-family": "var(--serif)",
    transform: `rotate(-90 16 ${pad.t + plotH / 2})`,
  });
  yTitle.textContent = yTitleText;
  svg.appendChild(yTitle);

  host.appendChild(svg);
  const tip = createTooltip(host);
  const hitLayer = svgEl("g");

  const width = 0.62 / Math.max(presentGroups.length, 1);
  presentGroups.forEach((g, gi) => {
    const c = colorFor(g);
    const offset = (gi - (presentGroups.length - 1) / 2) * width;
    for (const p of points.filter((pt) => pt.group === g)) {
      const idx = order.indexOf(p.xKey);
      if (idx === -1) continue;
      const cx = sx(idx + offset);
      const cy = sy(p.y);
      const noCi = p.lo === null || p.hi === null;

      if (!noCi) {
        const yLo = sy(p.lo!);
        const yHi = sy(p.hi!);
        svg.append(
          svgEl("line", { x1: cx, y1: yLo, x2: cx, y2: yHi, stroke: c, "stroke-width": 1.4 }),
          svgEl("line", { x1: cx - 3, y1: yLo, x2: cx + 3, y2: yLo, stroke: c, "stroke-width": 1.4 }),
          svgEl("line", { x1: cx - 3, y1: yHi, x2: cx + 3, y2: yHi, stroke: c, "stroke-width": 1.4 }),
        );
      }
      svg.appendChild(squareMark(cx, cy, 4.3, c, noCi));

      const ciTxt = noCi ? "n/a" : `[${p.lo!.toFixed(ciDigits)}, ${p.hi!.toFixed(ciDigits)}]`;
      const html = `
        <div class="dash-tip__title">${g} (${p.xKey})</div>
        <div class="dash-tip__grid">
          <span class="dash-tip__k">Bias</span><span class="dash-tip__v">${formatVal(p.y)}</span>
          <span class="dash-tip__k">95% CI</span><span class="dash-tip__v">${ciTxt}</span>
          <span class="dash-tip__k">Snapshots</span><span class="dash-tip__v">${fmtInt(p.n)}</span>
        </div>
      `;
      attachHit(
        hitLayer,
        cx,
        cy,
        html,
        tip,
        `${g}, ${p.xKey}, ${formatVal(p.y)}, ${fmtInt(p.n)} snapshots`,
      );
    }
  });

  svg.appendChild(hitLayer);
  container.appendChild(host);
}

function renderDataTable(
  container: HTMLElement,
  columns: { key: string; label: string; align?: "left" | "right" }[],
  rows: Record<string, string | number | null | undefined>[],
) {
  const wrap = document.createElement("div");
  wrap.className = "table-wrap dash-table-wrap";
  const table = document.createElement("table");
  const thead = document.createElement("thead");
  const trHead = document.createElement("tr");
  for (const col of columns) {
    const th = document.createElement("th");
    th.textContent = col.label;
    if (col.align === "right") th.style.textAlign = "right";
    trHead.appendChild(th);
  }
  thead.appendChild(trHead);

  const tbody = document.createElement("tbody");
  for (const r of rows) {
    const tr = document.createElement("tr");
    for (const col of columns) {
      const td = document.createElement("td");
      const val = r[col.key];
      td.textContent = val === null || val === undefined ? "—" : String(val);
      if (col.align === "right") td.style.textAlign = "right";
      tr.appendChild(td);
    }
    tbody.appendChild(tr);
  }
  table.append(thead, tbody);
  wrap.appendChild(table);
  container.innerHTML = "";
  container.appendChild(wrap);
}

function initDashboard() {
  const scriptEl = document.getElementById("polymarket-dashboard-data");
  if (!scriptEl?.textContent) return;
  const data = JSON.parse(scriptEl.textContent) as PolymarketDashboardData;

  // --- Tabs ---
  const tabBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-tab]"));
  const panels = Array.from(document.querySelectorAll<HTMLElement>("[data-panel]"));

  function activateTab(id: string, updateUrl = true, moveFocus = false) {
    const valid = tabBtns.some((b) => b.dataset.tab === id) ? id : "overview";
    for (const b of tabBtns) {
      const active = b.dataset.tab === valid;
      b.setAttribute("aria-selected", String(active));
      b.tabIndex = active ? 0 : -1;
      b.classList.toggle("is-active", active);
      if (active && moveFocus) b.focus();
    }
    for (const p of panels) {
      p.hidden = p.dataset.panel !== valid;
    }
    if (updateUrl) {
      syncParam("tab", valid, "overview");
    }
  }

  for (const [idx, b] of tabBtns.entries()) {
    b.addEventListener("click", () => activateTab(b.dataset.tab!));
    b.addEventListener("keydown", (e) => {
      let nextIdx: number | null = null;
      if (e.key === "ArrowRight") nextIdx = (idx + 1) % tabBtns.length;
      else if (e.key === "ArrowLeft") nextIdx = (idx - 1 + tabBtns.length) % tabBtns.length;
      else if (e.key === "Home") nextIdx = 0;
      else if (e.key === "End") nextIdx = tabBtns.length - 1;
      if (nextIdx !== null) {
        e.preventDefault();
        activateTab(tabBtns[nextIdx].dataset.tab!, true, true);
      }
    });
  }

  const initialTab = readParam("tab") || window.location.hash.replace(/^#/, "") || "overview";
  activateTab(initialTab, false);

  // --- Overview: pooled calibration chart ---
  const ovHParam = readParam("ovh");
  let ovHorizon = ovHParam === "1w" || ovHParam === "1d" || ovHParam === "1h" ? ovHParam : "1d";
  const ovHorizonBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-ov-h]"));
  const ovChartEl = document.getElementById("ov-cal-chart")!;
  const ovTableEl = document.getElementById("ov-cal-table")!;

  function renderOverviewChart() {
    for (const b of ovHorizonBtns) {
      const active = b.dataset.ovH === ovHorizon;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    }

    const filtered = data.calibration_by_subject.filter((r) => r.horizon === ovHorizon);
    const groups = new Map<string, { format: string; bin: number; n: number; wins: number; psum: number }>();
    for (const r of filtered) {
      const key = `${r.format}|${r.bin}`;
      const cur = groups.get(key) ?? { format: r.format, bin: r.bin, n: 0, wins: 0, psum: 0 };
      cur.n += r.n;
      cur.wins += r.win_rate * r.n;
      cur.psum += r.mean_price * r.n;
      groups.set(key, cur);
    }

    const pooled = Array.from(groups.values())
      .map((g) => ({
        format: g.format,
        bin: g.bin,
        n: g.n,
        mean_price: g.psum / g.n,
        win_rate: g.wins / g.n,
      }))
      .sort((a, b) => a.format.localeCompare(b.format) || a.bin - b.bin);

    const series: CalSeries[] = (["event", "template"] as const).map((fmt) => ({
      entity: fmt,
      points: pooled
        .filter((r) => r.format === fmt)
        .map((r) => ({ mean_price: r.mean_price, win_rate: r.win_rate, lo: null, hi: null, n: r.n })),
    }));

    renderCalibrationChart(ovChartEl, series, false);
    renderDataTable(
      ovTableEl,
      [
        { key: "format", label: "format" },
        { key: "bin", label: "bin", align: "right" },
        { key: "n", label: "markets", align: "right" },
        { key: "mean_price", label: "mean price", align: "right" },
        { key: "win_rate", label: "win rate", align: "right" },
      ],
      pooled.map((r) => ({
        format: r.format,
        bin: r.bin,
        n: fmtInt(r.n),
        mean_price: r.mean_price.toFixed(4),
        win_rate: r.win_rate.toFixed(4),
      })),
    );
  }

  for (const b of ovHorizonBtns) {
    b.addEventListener("click", () => {
      ovHorizon = b.dataset.ovH!;
      syncParam("ovh", ovHorizon, "1d");
      renderOverviewChart();
    });
  }
  renderOverviewChart();

  // --- RQ1 ---
  const hParam = readParam("h");
  let rq1Horizon = hParam === "1w" || hParam === "1d" || hParam === "1h" ? hParam : "1d";
  const fParam = readParam("f");
  let rq1Format = fParam === "event" || fParam === "template" ? fParam : "event";
  const vParam = readParam("v");
  let rq1View: "registered" | "subject" =
    vParam === "registered" || vParam === "subject" ? vParam : "registered";
  let rq1Sym = readParam("sym") === "1";
  const rq1Subjects = new Set<string>(SUBJECTS);

  const rq1HorizonBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-rq1-h]"));
  const rq1FormatBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-rq1-f]"));
  const rq1ViewBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-rq1-v]"));
  const rq1SymWrap = document.getElementById("rq1-sym-wrap")!;
  const rq1SymCheck = document.getElementById("rq1-sym") as HTMLInputElement;
  rq1SymCheck.checked = rq1Sym;
  const rq1SubjWrap = document.getElementById("rq1-subj-wrap")!;
  const rq1SubjBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-rq1-subj]"));

  const rq1CalChart = document.getElementById("rq1-cal-chart")!;
  const rq1CalTable = document.getElementById("rq1-cal-table")!;
  const rq1CalCaption = document.getElementById("rq1-cal-caption");
  const rq1CellTitle = document.getElementById("rq1-cell-title")!;
  const rq1RightBody = document.getElementById("rq1-right-body")!;
  const rq1DescTable = document.getElementById("rq1-desc-table")!;

  function renderRq1() {
    for (const b of rq1HorizonBtns) {
      const active = b.dataset.rq1H === rq1Horizon;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    }
    for (const b of rq1FormatBtns) {
      const active = b.dataset.rq1F === rq1Format;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    }
    for (const b of rq1ViewBtns) {
      const active = b.dataset.rq1V === rq1View;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    }

    rq1SymWrap.hidden = rq1View !== "registered";
    rq1SubjWrap.hidden = rq1View !== "subject";

    if (rq1View === "registered") {
      const src = rq1Sym ? data.rq1_curves_symmetrized : data.rq1_curves;
      const cell = src.filter((r) => r.horizon === rq1Horizon && r.format === rq1Format);
      const series: CalSeries[] = [
        {
          entity: "non-crypto",
          points: cell
            .filter((r) => !r.crypto)
            .map((r) => ({ mean_price: r.mean_price, win_rate: r.freq, lo: r.lo, hi: r.hi, n: r.n })),
        },
        {
          entity: "crypto",
          points: cell
            .filter((r) => r.crypto)
            .map((r) => ({ mean_price: r.mean_price, win_rate: r.freq, lo: r.lo, hi: r.hi, n: r.n })),
        },
      ];
      renderCalibrationChart(rq1CalChart, series, true);
      renderDataTable(
        rq1CalTable,
        [
          { key: "group", label: "group" },
          { key: "bin", label: "bin", align: "right" },
          { key: "n", label: "markets", align: "right" },
          { key: "mean_price", label: "mean price", align: "right" },
          { key: "win_rate", label: "win rate", align: "right" },
          { key: "ci", label: "95% CI", align: "right" },
        ],
        cell.map((r) => ({
          group: r.crypto ? "crypto" : "non-crypto",
          bin: r.bin,
          n: fmtInt(r.n),
          mean_price: r.mean_price.toFixed(4),
          win_rate: r.freq.toFixed(4),
          ci: r.lo === null || r.hi === null ? "n/a" : `[${r.lo.toFixed(4)}, ${r.hi.toFixed(4)}]`,
        })),
      );
    } else {
      const cell = data.calibration_by_subject.filter(
        (r) => r.horizon === rq1Horizon && r.format === rq1Format,
      );
      const present = new Set(cell.map((r) => r.subject));
      for (const b of rq1SubjBtns) {
        const s = b.dataset.rq1Subj!;
        const avail = present.has(s);
        b.disabled = !avail;
        const on = avail && rq1Subjects.has(s);
        b.classList.toggle("is-active", on);
        b.setAttribute("aria-pressed", String(on));
      }
      const series: CalSeries[] = SUBJECTS.filter((s) => present.has(s) && rq1Subjects.has(s)).map(
        (s) => ({
          entity: s,
          points: cell
            .filter((r) => r.subject === s)
            .map((r) => ({
              mean_price: r.mean_price,
              win_rate: r.win_rate,
              lo: r.ci_low,
              hi: r.ci_high,
              n: r.n,
            })),
        }),
      );
      renderCalibrationChart(rq1CalChart, series, true);
      renderDataTable(
        rq1CalTable,
        [
          { key: "subject", label: "subject" },
          { key: "bin", label: "bin", align: "right" },
          { key: "n", label: "markets", align: "right" },
          { key: "clusters", label: "clusters", align: "right" },
          { key: "mean_price", label: "mean price", align: "right" },
          { key: "win_rate", label: "win rate", align: "right" },
          { key: "ci", label: "95% CI", align: "right" },
        ],
        cell.map((r) => ({
          subject: r.subject,
          bin: r.bin,
          n: fmtInt(r.n),
          clusters: fmtInt(r.clusters),
          mean_price: r.mean_price.toFixed(4),
          win_rate: r.win_rate.toFixed(4),
          ci:
            r.ci_low === null || r.ci_high === null
              ? "n/a"
              : `[${r.ci_low.toFixed(4)}, ${r.ci_high.toFixed(4)}]`,
        })),
      );
    }

    if (rq1CalCaption) rq1CalCaption.textContent = "";

    rq1CellTitle.textContent = `${HORIZON_LABEL[rq1Horizon]}, ${rq1Format} markets`;
    const t = data.rq1_tests.find((r) => r.horizon === rq1Horizon && r.format === rq1Format);
    rq1RightBody.innerHTML = "";
    if (!t || !t.estimable) {
      const note = document.createElement("div");
      note.className = "dash-note";
      note.textContent =
        "Not estimable: 97.6% of crypto prices sit at or below 1¢ or at or above 99¢, so the logistic fit does not converge.";
      rq1RightBody.appendChild(note);
    } else {
      const metrics = document.createElement("dl");
      metrics.className = "dash-inline-metrics";
      metrics.innerHTML = `
        <div><dt>Non-crypto slope</dt><dd>${t.slope_noncrypto!.toFixed(3)}</dd></div>
        <div><dt>Crypto slope</dt><dd>${t.slope_crypto!.toFixed(3)}</dd></div>
        <div><dt>Interaction</dt><dd>${fmtCi(t.interaction, t.ci_low, t.ci_high)}</dd></div>
        <div><dt>Holm p</dt><dd>${t.p_holm!.toFixed(4)}${t.significant_holm ? ` <span class="dash-exception">Significant</span>` : ""}</dd></div>
        <div><dt>Crypto markets</dt><dd>${fmtInt(t.n_crypto)}</dd></div>
        <div><dt>Non-crypto markets</dt><dd>${fmtInt(t.n_noncrypto)}</dd></div>
      `;

      const sensHeading = document.createElement("h3");
      sensHeading.className = "dash-minor-title";
      sensHeading.textContent = "Robustness checks";

      const sensChart = document.createElement("div");
      const sensDetails = document.createElement("details");
      sensDetails.className = "dash-details";
      sensDetails.innerHTML = `<summary>Show data</summary><div class="dash-details-body"></div>`;

      rq1RightBody.append(metrics, sensHeading, sensChart, sensDetails);

      const sensRows: ForestRow[] = [
        {
          label: "registered estimate",
          est: t.interaction!,
          lo: t.ci_low!,
          hi: t.ci_high!,
          primary: true,
        },
        ...data.rq1_sensitivities
          .filter(
            (s) =>
              s.horizon === rq1Horizon &&
              s.format === rq1Format &&
              s.estimable &&
              s.interaction !== null &&
              s.ci_low !== null &&
              s.ci_high !== null,
          )
          .map((s) => ({
            label: s.sensitivity,
            est: s.interaction!,
            lo: s.ci_low!,
            hi: s.ci_high!,
            primary: false,
          })),
      ];

      renderForestChart(sensChart, sensRows, "slope interaction");
      renderDataTable(
        sensDetails.querySelector(".dash-details-body")!,
        [
          { key: "label", label: "check" },
          { key: "est", label: "interaction", align: "right" },
          { key: "lo", label: "ci low", align: "right" },
          { key: "hi", label: "ci high", align: "right" },
        ],
        sensRows.map((r) => ({
          label: r.label,
          est: r.est.toFixed(4),
          lo: r.lo.toFixed(4),
          hi: r.hi.toFixed(4),
        })),
      );
    }

    const desc = data.rq1_descriptives.filter(
      (r) => r.horizon === rq1Horizon && r.format === rq1Format,
    );
    renderDataTable(
      rq1DescTable,
      [
        { key: "subject", label: "subject" },
        { key: "markets", label: "markets", align: "right" },
        { key: "clusters", label: "clusters", align: "right" },
        { key: "brier", label: "Brier [95% CI]", align: "right" },
        { key: "log_loss", label: "log loss [95% CI]", align: "right" },
        { key: "citl", label: "calibration-in-the-large [95% CI]", align: "right" },
      ],
      desc.map((r) => ({
        subject: r.subject,
        markets: fmtInt(r.n),
        clusters: fmtInt(r.clusters),
        brier: fmtCi(r.brier, r.brier_lo, r.brier_hi, 4, false),
        log_loss: fmtCi(r.log_loss, r.ll_lo, r.ll_hi, 4, false),
        citl: fmtCi(r.citl, r.citl_lo, r.citl_hi, 3, true),
      })),
    );
  }

  for (const b of rq1HorizonBtns) {
    b.addEventListener("click", () => {
      rq1Horizon = b.dataset.rq1H!;
      syncParam("h", rq1Horizon, "1d");
      renderRq1();
    });
  }
  for (const b of rq1FormatBtns) {
    b.addEventListener("click", () => {
      rq1Format = b.dataset.rq1F!;
      syncParam("f", rq1Format, "event");
      renderRq1();
    });
  }
  for (const b of rq1ViewBtns) {
    b.addEventListener("click", () => {
      rq1View = b.dataset.rq1V as "registered" | "subject";
      syncParam("v", rq1View, "registered");
      renderRq1();
    });
  }
  rq1SymCheck.addEventListener("change", () => {
    rq1Sym = rq1SymCheck.checked;
    syncParam("sym", rq1Sym ? "1" : "0", "0");
    renderRq1();
  });
  for (const b of rq1SubjBtns) {
    b.addEventListener("click", () => {
      const s = b.dataset.rq1Subj!;
      if (rq1Subjects.has(s)) {
        if (rq1Subjects.size > 1) rq1Subjects.delete(s);
      } else {
        rq1Subjects.add(s);
      }
      renderRq1();
    });
  }
  renderRq1();

  // --- RQ2 ---
  const splitParam = readParam("split");
  let rq2Split: "format" | "subject" =
    splitParam === "format" || splitParam === "subject" ? splitParam : "format";
  const mParam = readParam("m");
  let rq2Measure: "pct" | "cents" =
    mParam === "pct" || mParam === "cents" ? mParam : "pct";

  const rq2SplitBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-rq2-split]"));
  const rq2MeasureBtns = Array.from(document.querySelectorAll<HTMLButtonElement>("[data-rq2-m]"));
  const rq2BandsChart = document.getElementById("rq2-bands-chart")!;
  const rq2BandsTable = document.getElementById("rq2-bands-table")!;

  function renderRq2Bands() {
    for (const b of rq2SplitBtns) {
      const active = b.dataset.rq2Split === rq2Split;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    }
    for (const b of rq2MeasureBtns) {
      const active = b.dataset.rq2M === rq2Measure;
      b.classList.toggle("is-active", active);
      b.setAttribute("aria-pressed", String(active));
    }

    const src: Rq2PriceBandRow[] =
      rq2Split === "format" ? data.rq2_price_bands : data.rq2_price_bands_subject;

    const pts: DotPoint[] = src.map((r) => {
      const group = (rq2Split === "format" ? r.format : r.subject) ?? "";
      if (rq2Measure === "cents") {
        return {
          group,
          xKey: r.band,
          y: r.bias * 100,
          lo: r.ci_low === null ? null : r.ci_low * 100,
          hi: r.ci_high === null ? null : r.ci_high * 100,
          n: r.n,
        };
      }
      return {
        group,
        xKey: r.band,
        y: r.relative_bias * 100,
        lo: r.ci_low === null ? null : (r.ci_low / r.mean_price) * 100,
        hi: r.ci_high === null ? null : (r.ci_high / r.mean_price) * 100,
        n: r.n,
      };
    });

    if (rq2Measure === "cents") {
      renderDotChart(
        rq2BandsChart,
        pts,
        BAND_ORDER,
        "mean (won − price), ¢",
        (v) => `${fmtSigned(v, 3)}¢`,
        3,
      );
    } else {
      renderDotChart(
        rq2BandsChart,
        pts,
        BAND_ORDER,
        "bias, % of price",
        (v) => `${fmtSigned(v, 1)}%`,
        1,
      );
    }

    renderDataTable(
      rq2BandsTable,
      [
        { key: "band", label: "band" },
        { key: "group", label: rq2Split },
        { key: "n", label: "snapshots", align: "right" },
        { key: "clusters", label: "clusters", align: "right" },
        { key: "mean_price", label: "mean price", align: "right" },
        { key: "win_rate", label: "win rate", align: "right" },
        { key: "bias", label: "bias", align: "right" },
        { key: "rel", label: "% of price", align: "right" },
      ],
      src.map((r) => ({
        band: r.band,
        group: rq2Split === "format" ? r.format : r.subject,
        n: fmtInt(r.n),
        clusters: fmtInt(r.clusters),
        mean_price: r.mean_price.toFixed(5),
        win_rate: r.win_rate.toFixed(5),
        bias: fmtSigned(r.bias, 5),
        rel: `${fmtSigned(r.relative_bias * 100, 1)}%`,
      })),
    );
  }

  for (const b of rq2SplitBtns) {
    b.addEventListener("click", () => {
      rq2Split = b.dataset.rq2Split as "format" | "subject";
      syncParam("split", rq2Split, "format");
      renderRq2Bands();
    });
  }
  for (const b of rq2MeasureBtns) {
    b.addEventListener("click", () => {
      rq2Measure = b.dataset.rq2M as "pct" | "cents";
      syncParam("m", rq2Measure, "pct");
      renderRq2Bands();
    });
  }
  renderRq2Bands();

  const qRows: ForestRow[] = data.rq2_liquidity_quintiles.map((q) => ({
    label: `Q${q.liq_quintile} (median $${fmtInt(q.median_liq_usd)})`,
    est: q.mean_resid * 100,
    lo: q.lo * 100,
    hi: q.hi * 100,
    primary: true,
  }));
  renderForestChart(document.getElementById("rq2-liq-chart")!, qRows, "mean (won − price), ¢");
  renderDataTable(
    document.getElementById("rq2-liq-table")!,
    [
      { key: "label", label: "quintile" },
      { key: "n", label: "snapshots", align: "right" },
      { key: "clusters", label: "clusters", align: "right" },
      { key: "est", label: "bias (¢)", align: "right" },
      { key: "lo", label: "ci low", align: "right" },
      { key: "hi", label: "ci high", align: "right" },
    ],
    data.rq2_liquidity_quintiles.map((q) => ({
      label: `Q${q.liq_quintile} (median $${fmtInt(q.median_liq_usd)})`,
      n: fmtInt(q.n),
      clusters: fmtInt(q.clusters),
      est: (q.mean_resid * 100).toFixed(4),
      lo: (q.lo * 100).toFixed(4),
      hi: (q.hi * 100).toFixed(4),
    })),
  );

  const h2a = data.rq2_tests.find((r) => r.test === "H2a")!;
  const rq2SensRows: ForestRow[] = [
    {
      label: "registered estimate",
      est: h2a.estimate * 100,
      lo: h2a.ci_low * 100,
      hi: h2a.ci_high * 100,
      primary: true,
    },
    ...data.rq2_sensitivities
      .filter((s) => s.test === "H2a" && s.fitted && s.estimate !== null && s.ci_low !== null && s.ci_high !== null)
      .map((s) => ({
        label: s.sensitivity,
        est: s.estimate! * 100,
        lo: s.ci_low! * 100,
        hi: s.ci_high! * 100,
        primary: false,
      })),
  ];
  renderForestChart(document.getElementById("rq2-sens-chart")!, rq2SensRows, "mean (won − price), ¢");
  renderDataTable(
    document.getElementById("rq2-sens-table")!,
    [
      { key: "label", label: "check" },
      { key: "est", label: "bias (¢)", align: "right" },
      { key: "lo", label: "ci low", align: "right" },
      { key: "hi", label: "ci high", align: "right" },
    ],
    rq2SensRows.map((r) => ({
      label: r.label,
      est: r.est.toFixed(4),
      lo: r.lo.toFixed(4),
      hi: r.hi.toFixed(4),
    })),
  );

  // --- RQ3 ---
  const binRows: ForestRow[] = data.rq3_signal_bins.map((b) => ({
    label: `${b.signal_bin} (${fmtInt(b.markets)})`,
    est: b.resid * 100,
    lo: b.ci_low * 100,
    hi: b.ci_high * 100,
    primary: true,
  }));
  renderForestChart(document.getElementById("rq3-bins-chart")!, binRows, "mean (won − price), ¢");
  renderDataTable(
    document.getElementById("rq3-bins-table")!,
    [
      { key: "signal_bin", label: "signal bin" },
      { key: "markets", label: "markets", align: "right" },
      { key: "clusters", label: "clusters", align: "right" },
      { key: "est", label: "won − price (¢)", align: "right" },
      { key: "lo", label: "ci low", align: "right" },
      { key: "hi", label: "ci high", align: "right" },
    ],
    data.rq3_signal_bins.map((b) => ({
      signal_bin: b.signal_bin,
      markets: fmtInt(b.markets),
      clusters: fmtInt(b.clusters),
      est: (b.resid * 100).toFixed(4),
      lo: (b.ci_low * 100).toFixed(4),
      hi: (b.ci_high * 100).toFixed(4),
    })),
  );

  const rq3AllRows: ForestRow[] = [
    ...data.rq3_tests.map((t, i) => ({
      label: t.test,
      est: t.coef,
      lo: t.ci_low,
      hi: t.ci_high,
      primary: i === 0,
    })),
    ...data.rq3_refits.map((r) => ({
      label: r.refit,
      est: r.coef,
      lo: r.ci_low,
      hi: r.ci_high,
      primary: false,
    })),
    ...data.rq3_sensitivities.map((s) => ({
      label: s.sensitivity,
      est: s.coef,
      lo: s.ci_low,
      hi: s.ci_high,
      primary: false,
    })),
  ];
  const rq3ChartRows = rq3AllRows.filter((r) => !r.label.includes("2023"));
  renderForestChart(document.getElementById("rq3-sens-chart")!, rq3ChartRows, "signal coefficient");
  renderDataTable(
    document.getElementById("rq3-sens-table")!,
    [
      { key: "label", label: "test / check" },
      { key: "est", label: "coef", align: "right" },
      { key: "lo", label: "ci low", align: "right" },
      { key: "hi", label: "ci high", align: "right" },
    ],
    rq3AllRows.map((r) => ({
      label: r.label,
      est: r.est.toFixed(4),
      lo: r.lo.toFixed(4),
      hi: r.hi.toFixed(4),
    })),
  );
}

initDashboard();
