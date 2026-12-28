import type { ImageMetadata } from "astro";

import bladeeRedLight from "../assets/albums/bladee-red-light.jpg";
import kasperGoofyStar from "../assets/albums/kasper-939-goofy-star.jpg";
import alleenPlainsOpiate from "../assets/albums/alleen-plains-opiate-sessions.jpg";
import summrsIsolation from "../assets/albums/summrs-isolation.jpg";
import weilandGrimeyYouth from "../assets/albums/weiland-grimey-youth.jpg";
import casiopeaDebut from "../assets/albums/casiopea-casiopea.jpg";
import parisMatchQuattro from "../assets/albums/paris-match-quattro.jpg";
import aPictureOfHerC from "../assets/albums/a-picture-of-her-c.jpg";
import worldTour3nd from "../assets/albums/3nd-world-tour.jpg";
import plainheadFromAnotherPlace from "../assets/albums/plainhead-from-another-place.jpg";

import gucciSs27Look20 from "../assets/runway/gucci_ss27_look20.png";
import balenciagaFw22Look50 from "../assets/runway/balenciaga_fw22_look50.jpeg";
import balenciagaPf22Look61 from "../assets/runway/balenciaga_pf22_look61.jpg";
import balenciagaFw21Look1 from "../assets/runway/balenciaga_fw21_look1.jpg";
import balenciagaSs21Look59 from "../assets/runway/balenciaga_ss21_look59.webp";
import diorHommeSs05Look9 from "../assets/runway/dior_homme_ss05_look9.jpg";
import vujaDe009Look15 from "../assets/runway/vuja_de_009_look15.jpg";
import vujaDe008Look3 from "../assets/runway/vuja_de_008_look3.avif";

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
  zoom?: number;
  origin?: string;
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
    img: weilandGrimeyYouth,
    title: "Grimey Youth",
    artist: "Weiland",
    year: "2018",
  },
  {
    img: casiopeaDebut,
    title: "Casiopea",
    artist: "Casiopea",
    year: "1979",
  },
  {
    img: parisMatchQuattro,
    title: "QUATTRO",
    artist: "paris match",
    year: "2003",
  },
  {
    img: aPictureOfHerC,
    title: "C",
    artist: "a picture of her",
    year: "2013",
  },
  {
    img: worldTour3nd,
    title: "world tour",
    artist: "3nd",
    year: "2009",
  },
  {
    img: plainheadFromAnotherPlace,
    title: "from another place",
    artist: "plainhead",
    year: "2022",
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
  {
    img: balenciagaFw22Look50,
    house: "Balenciaga",
    designer: "Demna Gvasalia",
    season: "Fall 2022 RTW",
    look: "Look 50",
  },
  {
    img: balenciagaPf22Look61,
    house: "Balenciaga",
    designer: "Demna Gvasalia",
    season: "Pre-Fall 2022",
    look: "Look 61",
  },
  {
    img: balenciagaFw21Look1,
    house: "Balenciaga",
    designer: "Demna Gvasalia",
    season: "Fall 2021 RTW",
    look: "Look 1",
    zoom: 1.2,
    origin: "52% 46%",
  },
  {
    img: balenciagaSs21Look59,
    house: "Balenciaga",
    designer: "Demna Gvasalia",
    season: "Spring 2021 RTW",
    look: "Look 59",
  },
  {
    img: diorHommeSs05Look9,
    house: "Dior Homme",
    designer: "Hedi Slimane",
    season: "Spring 2005 Menswear",
    look: "Look 9",
  },
  {
    img: vujaDe009Look15,
    house: "Vuja Dé",
    designer: "Ken Iijima",
    season: "009 EGO, Fall 2024",
    look: "Look 15",
  },
  {
    img: vujaDe008Look3,
    house: "Vuja Dé",
    designer: "Ken Iijima",
    season: "008, Spring 2024",
    look: "Look 3",
    zoom: 1.24,
    origin: "50% 81%",
  },
];
