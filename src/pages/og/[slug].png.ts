import type { APIRoute, GetStaticPaths } from "astro";
import { getProjects } from "../../lib/projects";
import { ogHomePng, ogPng, type ProjectOgInput } from "../../lib/og";

const shortTitles: Record<string, string> = {
  "polymarket-calibration": "Polymarket Calibration",
  "clinical-variant-calibration": "Clinical Variant Calibration",
  "garment-search": "Garment Search",
  bioenergetics: "Thyroid and Metabolic Health",
  "power-outages": "Power Outages",
};

export const getStaticPaths = (async () => {
  const projects = await getProjects({ includeDrafts: true });
  return [
    { params: { slug: "home" }, props: { home: true, line: "data science · uc san diego" } },
    ...projects.map((p) => ({
      params: { slug: p.id },
      props: {
        home: false,
        project: {
          slug: p.id,
          shortTitle: shortTitles[p.id] ?? p.data.label.replace(/\b\w/g, (c) => c.toUpperCase()),
          question: p.data.title,
          label: p.data.label,
        } satisfies ProjectOgInput,
      },
    })),
  ];
}) satisfies GetStaticPaths;

export const GET: APIRoute = async ({ props }) => {
  const png = props.home
    ? await ogHomePng(props.line as string)
    : await ogPng(props.project as ProjectOgInput);
  return new Response(new Uint8Array(png), { headers: { "Content-Type": "image/png" } });
};
