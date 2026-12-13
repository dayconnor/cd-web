import type { ImageMetadata } from "astro";

import bladeeRedLight from "../assets/albums/bladee-red-light.jpg";
import kasperGoofyStar from "../assets/albums/kasper-939-goofy-star.jpg";
import alleenPlainsOpiate from "../assets/albums/alleen-plains-opiate-sessions.jpg";
import summrsIsolation from "../assets/albums/summrs-isolation.jpg";
import casiopeaDebut from "../assets/albums/casiopea-casiopea.jpg";

import gucciSs27Look20 from "../assets/runway/gucci_ss27_look20.png";

export interface FavoriteAlbum {
  img: ImageMetadata;
  title: string;
  artist: string;
  year: string;
}

export interface RunwayLook {
  img: ImageMetadata;
  house: string;
  designer?: string;
  season: string;
  look: string;
}

export const favoriteAlbums: FavoriteAlbum[] = [
  {
    img: bladeeRedLight,
    title: "Red Light",
    artist: "Bladee",
    year: "2018",
  },
  {
    img: kasperGoofyStar,
    title: "srry, jss 1 goofy star.",
    artist: "Kasper 939",
    year: "2020",
  },
  {
    img: alleenPlainsOpiate,
    title: "Opiate Sessions",
    artist: "Alleen Plains",
    year: "2025",
  },
  {
    img: summrsIsolation,
    title: "Isolation",
    artist: "Summrs",
    year: "2019",
  },
  {
    img: casiopeaDebut,
    title: "Casiopea",
    artist: "Casiopea",
    year: "1979",
  },
];

export const runwayLooks: RunwayLook[] = [
  {
    img: gucciSs27Look20,
    house: "Gucci",
    designer: "Demna Gvasalia",
    season: "Spring 2027 RTW",
    look: "Look 20",
  },
];
