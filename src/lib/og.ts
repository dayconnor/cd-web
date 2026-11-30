import { readFile } from "node:fs/promises";
import satori from "satori";
import sharp from "sharp";
import { site } from "../site";

// Satori needs TTF/OTF/WOFF, not WOFF2, so the OG fonts live separately.
const fonts = Promise.all([
  readFile("src/assets/og-fonts/newsreader-display.ttf"),
  readFile("src/assets/og-fonts/newsreader-text.ttf"),
  readFile("src/assets/og-fonts/newsreader-italic.ttf"),
  readFile("src/assets/og-fonts/jetbrains-mono.ttf"),
]);

type Node = { type: string; props: Record<string, unknown> };
const h = (type: string, style: Record<string, unknown>, ...children: (Node | string)[]): Node => ({
  type,
  props: { style: { display: "flex", ...style }, children: children.length === 1 ? children[0] : children },
});

const svgUri = (svg: string) => `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;

// Classical italic Greek phi glyph (the subsetted Newsreader TTF omits Greek).
const phiGlyphUri = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="18" height="24" viewBox="0 0 18 24" fill="none">
    <path d="M10.4 4.2 C 8.4 4.4, 7.8 6.4, 7.1 10.2 L 5.4 19.8 M 7.7 8.4 C 4.5 9.2, 2.3 11.7, 2.5 14.3 C 2.7 16.5, 4.9 17.7, 7.9 17.5 C 11.7 17.2, 15.1 14.4, 15.1 11.2 C 15.1 9.0, 13.5 7.9, 11.3 8.1 C 9.7 8.2, 8.6 9.3, 8.1 11.4" stroke="#a87624" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
);

const phiRatioNode = (withValue = false): Node =>
  h(
    "div",
    {
      alignItems: "center",
      gap: 5,
      fontFamily: "Newsreader Text",
      fontSize: 22,
      fontStyle: "italic",
      color: "#a87624",
    },
    h("span", {}, "1 :"),
    {
      type: "img",
      props: { src: phiGlyphUri, width: 17, height: 22, style: { marginTop: 2 } },
    },
    ...(withValue ? [h("span", {}, "· 1.618")] : []),
  );

// Golden-ratio margins: padX = 96, padY = 59 (96 / 59 ≈ 1.618).
// Inner frame: x = 96..1104 (w = 1008), y = 59..571 (h = 512).
// Inner golden axes: x = 481 (38.2%), x = 719 (61.8%), y = 375 (61.8%).
const bgGeometry = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
    <line x1="96" y1="0" x2="96" y2="630" stroke="#8c7b69" stroke-opacity="0.08" stroke-width="1"/>
    <line x1="1104" y1="0" x2="1104" y2="630" stroke="#8c7b69" stroke-opacity="0.08" stroke-width="1"/>
    <line x1="481" y1="0" x2="481" y2="630" stroke="#a87624" stroke-opacity="0.1" stroke-width="1"/>
    <line x1="719" y1="0" x2="719" y2="630" stroke="#8c7b69" stroke-opacity="0.1" stroke-width="1"/>
    <line x1="0" y1="375" x2="1200" y2="375" stroke="#8c7b69" stroke-opacity="0.08" stroke-width="1"/>
    <circle cx="719" cy="315" r="296" stroke="#8c7b69" stroke-opacity="0.11" stroke-width="1"/>
    <circle cx="719" cy="315" r="183" stroke="#8c7b69" stroke-opacity="0.13" stroke-width="1" stroke-dasharray="5 8"/>
    <circle cx="719" cy="315" r="113" stroke="#a87624" stroke-opacity="0.13" stroke-width="1"/>
    <path d="M423 498 A 296 296 0 0 1 719 202 A 183 183 0 0 1 902 385 A 113 113 0 0 1 789 498" stroke="#a87624" stroke-opacity="0.22" stroke-width="1.35"/>
    <circle cx="719" cy="315" r="3.5" fill="#a87624" fill-opacity="0.32"/>
  </svg>`,
);

// Small 56x56 antique-gold geometric emblem matching ProjectGlyph.astro.
function projectGlyphUri(slug: string): string {
  const inner: Record<string, string> = {
    "polymarket-calibration": `
      <circle cx="28" cy="28" r="24" stroke="#8c7b69" stroke-opacity="0.34" stroke-width="1.2"/>
      <rect x="12" y="12" width="32" height="32" stroke="#635548" stroke-opacity="0.54" stroke-width="1.3"/>
      <line x1="12" y1="44" x2="44" y2="12" stroke="#8c7b69" stroke-opacity="0.48" stroke-width="1.2" stroke-dasharray="3.5 3.5"/>
      <path d="M12 44 C 22 42, 24.5 32, 28 28 C 31.5 24, 34 14, 44 12" stroke="#a87624" stroke-width="2.1" stroke-linecap="round"/>
      <circle cx="28" cy="28" r="2.4" fill="#a87624"/>
    `,
    "garment-search": `
      <circle cx="28" cy="28" r="22" stroke="#635548" stroke-opacity="0.54" stroke-width="1.3"/>
      <ellipse cx="28" cy="28" rx="22" ry="8.5" stroke="#8c7b69" stroke-opacity="0.34" stroke-width="1.1"/>
      <line x1="28" y1="28" x2="44" y2="13" stroke="#a87624" stroke-width="2.1" stroke-linecap="round"/>
      <line x1="28" y1="28" x2="48" y2="22" stroke="#a87624" stroke-opacity="0.58" stroke-width="1.5" stroke-linecap="round"/>
      <path d="M38 19 A 13 13 0 0 1 40.8 24.6" stroke="#a87624" stroke-width="1.8"/>
      <circle cx="28" cy="28" r="2.1" fill="#a87624"/>
      <circle cx="44" cy="13" r="2.5" fill="#a87624"/>
    `,
    bioenergetics: `
      <rect x="6" y="14" width="44" height="27.2" stroke="#635548" stroke-opacity="0.54" stroke-width="1.3"/>
      <line x1="33.2" y1="14" x2="33.2" y2="41.2" stroke="#8c7b69" stroke-opacity="0.4" stroke-width="1.1"/>
      <line x1="33.2" y1="30.8" x2="50" y2="30.8" stroke="#8c7b69" stroke-opacity="0.4" stroke-width="1.1"/>
      <path d="M6 41.2 A 27.2 27.2 0 0 1 33.2 14 A 16.8 16.8 0 0 1 50 30.8 A 10.4 10.4 0 0 1 39.6 41.2 A 6.4 6.4 0 0 1 33.2 34.8" stroke="#a87624" stroke-width="2.1" stroke-linecap="round"/>
      <circle cx="37" cy="33.6" r="2.1" fill="#a87624"/>
    `,
    "power-outages": `
      <circle cx="21" cy="28" r="15.5" stroke="#8c7b69" stroke-opacity="0.34" stroke-width="1.1"/>
      <path d="M11 20 L21 28 L14 39 L30 34 L21 28 L29 17 Z" stroke="#a87624" stroke-opacity="0.65" stroke-width="1.5"/>
      <path d="M30 34 L44 24.5 L29 17" stroke="#635548" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="3.5 3.5"/>
      <circle cx="21" cy="28" r="2.7" fill="#a87624"/>
      <circle cx="29" cy="17" r="2" fill="#a87624"/>
      <circle cx="30" cy="34" r="2" fill="#a87624"/>
      <circle cx="44" cy="24.5" r="2.8" fill="#f6efe0" stroke="#635548" stroke-width="1.4"/>
    `,
  };
  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56" fill="none">${inner[slug] ?? inner["polymarket-calibration"]}</svg>`,
  );
}

async function render(top: Node, main: Node, footerRight: Node | string = phiRatioNode(true)) {
  const [display, text, italic, mono] = await fonts;

  const tree = h(
    "div",
    {
      width: "100%",
      height: "100%",
      boxSizing: "border-box",
      position: "relative",
      flexDirection: "column",
      justifyContent: "space-between",
      // Golden-ratio margins: 96px horizontal / 59px vertical (96 / 59 ≈ 1.618)
      padding: "59px 96px",
      backgroundColor: "#f6efe0",
      backgroundImage:
        "radial-gradient(circle at 72% 20%, rgba(224,176,98,0.26), rgba(246,239,224,0) 62%)",
      color: "#271f1a",
      fontFamily: "Newsreader",
    },
    { type: "img", props: { src: bgGeometry, width: 1200, height: 630, style: { position: "absolute", top: 0, left: 0 } } },
    top,
    main,
    h(
      "div",
      {
        justifyContent: "space-between",
        alignItems: "center",
        width: "100%",
        borderTop: "1px solid rgba(118,90,52,0.24)",
        paddingTop: 22,
        fontFamily: "Newsreader Text",
        fontSize: 22,
        fontStyle: "italic",
        color: "#8c7b69",
      },
      h("span", {}, "connor.day"),
      typeof footerRight === "string" ? h("span", { color: "#a87624" }, footerRight) : footerRight,
    ),
  );

  const svg = await satori(tree as never, {
    width: 1200,
    height: 630,
    fonts: [
      { name: "Newsreader", data: display, weight: 400, style: "normal" },
      { name: "Newsreader Text", data: text, weight: 400, style: "normal" },
      { name: "Newsreader Text", data: italic, weight: 400, style: "italic" },
      { name: "JetBrains Mono", data: mono, weight: 400, style: "normal" },
    ],
  });

  return sharp(Buffer.from(svg)).png({ compressionLevel: 9 }).toBuffer();
}

export interface ProjectOgInput {
  slug: string;
  shortTitle: string;
  question: string;
  label: string;
}

// Project write-ups: full-width aligned within golden-ratio margins, with small matching emblem.
export function ogPng({ slug, shortTitle, question, label }: ProjectOgInput) {
  const questionSize = question.length > 78 ? 32 : 36;
  return render(
    h(
      "div",
      {
        justifyContent: "space-between",
        alignItems: "baseline",
        width: "100%",
        fontFamily: "Newsreader Text",
      },
      h("span", { fontSize: 30, color: "#271f1a", letterSpacing: "-0.01em" }, site.name.toLowerCase()),
      h("span", { fontSize: 22, fontStyle: "italic", color: "#8c7b69" }, `projects / ${label}`),
    ),
    h(
      "div",
      { flexDirection: "column", gap: 22, width: "100%" },
      h(
        "div",
        { alignItems: "center", gap: 22, width: "100%" },
        {
          type: "img",
          props: {
            src: projectGlyphUri(slug),
            width: 56,
            height: 56,
            style: { flexShrink: 0 },
          },
        },
        h(
          "div",
          { fontSize: 74, lineHeight: 1.06, letterSpacing: "-0.015em", color: "#271f1a" },
          shortTitle,
        ),
      ),
      h(
        "div",
        {
          fontFamily: "Newsreader Text",
          fontSize: questionSize,
          fontStyle: "italic",
          lineHeight: 1.38,
          color: "#635548",
          width: "100%",
        },
        question,
      ),
    ),
  );
}

// Home page: full-width typographic card within golden-ratio margins (no painting thumbnail).
export function ogHomePng(line: string) {
  return render(
    h(
      "div",
      {
        justifyContent: "flex-end",
        width: "100%",
      },
      phiRatioNode(false),
    ),
    h(
      "div",
      { flexDirection: "column", gap: 20, width: "100%" },
      h(
        "div",
        { fontSize: 112, lineHeight: 1.02, letterSpacing: "-0.018em", color: "#271f1a" },
        site.name.toLowerCase(),
      ),
      h(
        "div",
        { fontFamily: "Newsreader Text", fontSize: 38, fontStyle: "italic", color: "#a87624" },
        line,
      ),
      h(
        "div",
        { fontFamily: "Newsreader Text", fontSize: 30, lineHeight: 1.42, color: "#635548", width: "100%" },
        "statistical analysis and machine learning",
      ),
    ),
    "san diego · bay area",
  );
}
