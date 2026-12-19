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
    <path d="M10.4 4.2 C 8.4 4.4, 7.8 6.4, 7.1 10.2 L 5.4 19.8 M 7.7 8.4 C 4.5 9.2, 2.3 11.7, 2.5 14.3 C 2.7 16.5, 4.9 17.7, 7.9 17.5 C 11.7 17.2, 15.1 14.4, 15.1 11.2 C 15.1 9.0, 13.5 7.9, 11.3 8.1 C 9.7 8.2, 8.6 9.3, 8.1 11.4" stroke="#d4a054" stroke-width="1.45" stroke-linecap="round" stroke-linejoin="round"/>
  </svg>`,
);

const phiRatioNode = (): Node =>
  h(
    "div",
    {
      alignItems: "center",
      gap: 5,
      fontFamily: "Newsreader Text",
      fontSize: 22,
      fontStyle: "italic",
      color: "#d4a054",
    },
    h("span", {}, "1 :"),
    {
      type: "img",
      props: { src: phiGlyphUri, width: 17, height: 22, style: { marginTop: 2 } },
    },
  );

// Recessed celestial & golden-ratio horizon cartography matching BgGeometry.astro.
const bgGeometry = svgUri(
  `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" fill="none">
    <line x1="96" y1="0" x2="96" y2="630" stroke="#e2c294" stroke-opacity="0.06" stroke-width="1"/>
    <line x1="1104" y1="0" x2="1104" y2="630" stroke="#e2c294" stroke-opacity="0.06" stroke-width="1"/>
    <line x1="481" y1="0" x2="481" y2="630" stroke="#d4a054" stroke-opacity="0.08" stroke-width="1"/>
    <line x1="719" y1="0" x2="719" y2="630" stroke="#e2c294" stroke-opacity="0.07" stroke-width="1"/>
    <line x1="0" y1="375" x2="1200" y2="375" stroke="#e2c294" stroke-opacity="0.07" stroke-width="1"/>
    <circle cx="719" cy="315" r="296" stroke="#e2c294" stroke-opacity="0.08" stroke-width="1"/>
    <ellipse cx="719" cy="315" rx="296" ry="88" stroke="#e2c294" stroke-opacity="0.1" stroke-width="1" stroke-dasharray="5 9"/>
    <circle cx="719" cy="315" r="183" stroke="#e2c294" stroke-opacity="0.09" stroke-width="1" stroke-dasharray="5 8"/>
    <path d="M423 498 A 296 296 0 0 1 719 202 A 183 183 0 0 1 902 385 A 113 113 0 0 1 789 498" stroke="#d4a054" stroke-opacity="0.18" stroke-width="1.25"/>
    <circle cx="719" cy="315" r="3" fill="#d4a054" fill-opacity="0.28"/>
    <circle cx="719" cy="202" r="2" fill="#efe4d2" fill-opacity="0.22"/>
  </svg>`,
);

// Small 56x56 antique-gold navigational instrument emblem matching ProjectGlyph.astro.
function projectGlyphUri(slug: string): string {
  const inner: Record<string, string> = {
    "polymarket-calibration": `
      <circle cx="28" cy="28" r="24.5" stroke="#8e7e6c" stroke-opacity="0.32" stroke-width="1.2"/>
      <line x1="9" y1="42.5" x2="47" y2="42.5" stroke="#8e7e6c" stroke-opacity="0.32" stroke-width="1.2"/>
      <path d="M 14.7 35.7 A 21.7 21.7 0 0 0 41.3 35.7" stroke="#baa994" stroke-opacity="0.58" stroke-width="1.35"/>
      <path d="M 27.3 16.1 L 16.1 36.4 M 27.3 16.1 L 38.5 36.4" stroke="#baa994" stroke-opacity="0.58" stroke-width="1.35"/>
      <line x1="27.3" y1="16.1" x2="32.5" y2="41.2" stroke="#d4a054" stroke-width="1.9" stroke-linecap="round"/>
      <line x1="27.3" y1="16.1" x2="43.4" y2="12.9" stroke="#8e7e6c" stroke-opacity="0.5" stroke-width="1.2" stroke-dasharray="3 3.2"/>
      <path d="M 43.4 9.4 L 44.2 12 L 46.8 12.9 L 44.2 13.8 L 43.4 16.4 L 42.6 13.8 L 40 12.9 L 42.6 12 Z" fill="#d4a054"/>
      <circle cx="27.3" cy="16.1" r="2.5" fill="#d4a054"/>
    `,
    "clinical-variant-calibration": `
      <circle cx="28" cy="28" r="24" stroke="#8e7e6c" stroke-opacity="0.32" stroke-width="1.2"/>
      <path d="M 17.5 43.7 A 16.1 16.1 0 0 0 38.5 43.7" stroke="#d4a054" stroke-opacity="0.6" stroke-width="1.35"/>
      <line x1="28" y1="12.9" x2="28" y2="46.8" stroke="#baa994" stroke-opacity="0.58" stroke-width="1.35"/>
      <line x1="21.3" y1="47" x2="34.7" y2="47" stroke="#baa994" stroke-opacity="0.58" stroke-width="1.35"/>
      <line x1="12.3" y1="19.3" x2="43.7" y2="16" stroke="#d4a054" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M 13.4 19.2 L 9.5 32.5 M 13.4 19.2 L 17.4 32.5" stroke="#8e7e6c" stroke-opacity="0.4" stroke-width="1.1"/>
      <path d="M 8.7 32.5 A 5.3 3.4 0 0 0 18.2 32.5 Z" stroke="#baa994" stroke-opacity="0.6" stroke-width="1.3"/>
      <path d="M 42.6 16.1 L 38.6 29.4 M 42.6 16.1 L 46.5 29.4" stroke="#8e7e6c" stroke-opacity="0.4" stroke-width="1.1"/>
      <path d="M 37.8 29.4 A 5.3 3.4 0 0 0 47.3 29.4 Z" stroke="#baa994" stroke-opacity="0.6" stroke-width="1.3"/>
      <circle cx="28" cy="17.6" r="2.6" fill="#d4a054"/>
    `,
    "garment-search": `
      <circle cx="28" cy="28" r="23.1" stroke="#baa994" stroke-opacity="0.56" stroke-width="1.35"/>
      <circle cx="28" cy="28" r="16.1" stroke="#8e7e6c" stroke-opacity="0.32" stroke-width="1.15"/>
      <path d="M 28 4.9 V 8.7 M 28 47.3 V 51.1 M 4.9 28 H 8.7 M 47.3 28 H 51.1" stroke="#baa994" stroke-opacity="0.58" stroke-width="1.35"/>
      <path d="M 28 11.9 L 30.8 25.2 L 44.1 28 L 30.8 30.8 L 28 44.1 L 25.2 30.8 L 11.9 28 L 25.2 25.2 Z" stroke="#8e7e6c" stroke-opacity="0.35" stroke-width="1.15"/>
      <path d="M 28 16.5 A 11.5 11.5 0 0 1 36.1 19.9" stroke="#d4a054" stroke-opacity="0.65" stroke-width="1.4"/>
      <line x1="17.5" y1="38.5" x2="40.9" y2="15.1" stroke="#d4a054" stroke-width="1.9" stroke-linecap="round"/>
      <circle cx="28" cy="28" r="2.3" fill="#d4a054"/>
      <circle cx="40.9" cy="15.1" r="2.4" fill="#d4a054"/>
    `,
    bioenergetics: `
      <circle cx="28" cy="28" r="22.1" stroke="#baa994" stroke-opacity="0.56" stroke-width="1.35"/>
      <ellipse cx="28" cy="28" rx="22.1" ry="8.7" transform="rotate(-26 28 28)" stroke="#d4a054" stroke-opacity="0.62" stroke-width="1.35"/>
      <ellipse cx="28" cy="28" rx="22.1" ry="8.7" transform="rotate(26 28 28)" stroke="#8e7e6c" stroke-opacity="0.35" stroke-width="1.2"/>
      <line x1="18.2" y1="7.8" x2="37.8" y2="48.2" stroke="#8e7e6c" stroke-opacity="0.48" stroke-width="1.15" stroke-dasharray="3 3.2"/>
      <circle cx="28" cy="28" r="4.8" stroke="#d4a054" stroke-width="1.8"/>
      <circle cx="28" cy="28" r="1.8" fill="#d4a054"/>
      <circle cx="45.1" cy="18.5" r="2.4" fill="#d4a054"/>
    `,
    "power-outages": `
      <path d="M 8.1 37.1 A 22.4 22.4 0 0 1 39.9 9" stroke="#8e7e6c" stroke-opacity="0.48" stroke-width="1.2" stroke-dasharray="3 3.2"/>
      <line x1="7.7" y1="46.2" x2="48.3" y2="46.2" stroke="#8e7e6c" stroke-opacity="0.35" stroke-width="1.2"/>
      <path d="M 18.8 46.2 L 21.3 24.5 H 26.3 L 28.8 46.2" stroke="#baa994" stroke-opacity="0.58" stroke-width="1.35"/>
      <path d="M 21.7 24.5 V 19 A 2.1 2.1 0 0 1 25.9 19 V 24.5" stroke="#baa994" stroke-opacity="0.58" stroke-width="1.35"/>
      <path d="M 26 21 L 48.7 12.9" stroke="#d4a054" stroke-width="1.9" stroke-linecap="round"/>
      <path d="M 26 22.1 L 48.7 29.1" stroke="#d4a054" stroke-opacity="0.6" stroke-width="1.4" stroke-linecap="round"/>
      <circle cx="23.8" cy="21.3" r="2.4" fill="#d4a054"/>
      <circle cx="12.9" cy="20.3" r="2.6" fill="#15100c" stroke="#baa994" stroke-width="1.35"/>
    `,
  };
  return svgUri(
    `<svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 56 56" fill="none">${inner[slug] ?? inner["polymarket-calibration"]}</svg>`,
  );
}

async function render(top: Node, main: Node, footerRight: Node | string = phiRatioNode()) {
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
      backgroundColor: "#15100c",
      backgroundImage:
        "radial-gradient(circle at 64% 24%, rgba(212,160,84,0.22), rgba(21,16,12,0) 58%), radial-gradient(circle at 12% 86%, rgba(24,48,78,0.28), rgba(21,16,12,0) 56%)",
      color: "#efe4d2",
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
        borderTop: "1px solid rgba(226,194,148,0.2)",
        paddingTop: 22,
        fontFamily: "Newsreader Text",
        fontSize: 22,
        fontStyle: "italic",
        color: "#8e7e6c",
      },
      h("span", {}, "connor.day"),
      typeof footerRight === "string" ? h("span", { color: "#d4a054" }, footerRight) : footerRight,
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

// Project write-ups: full-width aligned within golden-ratio margins, with matching navigational emblem.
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
      h("span", { fontSize: 30, color: "#efe4d2", letterSpacing: "-0.01em" }, site.name.toLowerCase()),
      h("span", { fontSize: 22, fontStyle: "italic", color: "#8e7e6c" }, `projects / ${label}`),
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
          { fontSize: 74, lineHeight: 1.06, letterSpacing: "-0.015em", color: "#efe4d2" },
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
          color: "#baa994",
          width: "100%",
        },
        question,
      ),
    ),
  );
}

// Home page: full-width typographic dusk card within golden-ratio margins.
export function ogHomePng(line: string) {
  return render(
    h(
      "div",
      {
        justifyContent: "flex-end",
        width: "100%",
      },
      phiRatioNode(),
    ),
    h(
      "div",
      { flexDirection: "column", gap: 20, width: "100%" },
      h(
        "div",
        { fontSize: 112, lineHeight: 1.02, letterSpacing: "-0.018em", color: "#efe4d2" },
        site.name.toLowerCase(),
      ),
      h(
        "div",
        { fontFamily: "Newsreader Text", fontSize: 38, fontStyle: "italic", color: "#d4a054" },
        line,
      ),
      h(
        "div",
        { fontFamily: "Newsreader Text", fontSize: 30, lineHeight: 1.42, color: "#baa994", width: "100%" },
        "statistical analysis and machine learning",
      ),
    ),
    "san diego · bay area",
  );
}
