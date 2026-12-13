import type { ImageMetadata } from "astro";

import empireSavage from "../assets/paintings/empire-savage.jpg";
import empireArcadian from "../assets/paintings/empire-arcadian.jpg";
import consummation from "../assets/paintings/consummation.jpg";
import empireDestruction from "../assets/paintings/empire-destruction.jpg";
import empireDesolation from "../assets/paintings/empire-desolation.jpg";

import sphinx from "../assets/paintings/sphinx.jpg";
import daryal from "../assets/paintings/daryal.jpg";
import acropolis from "../assets/paintings/acropolis.jpg";
import napoleonCharlemagne from "../assets/paintings/napoleon-charlemagne.jpg";
import wanderer from "../assets/paintings/wanderer.jpg";
import gladiator from "../assets/paintings/gladiator.jpg";
import sunset1877 from "../assets/paintings/aivazovsky-sunset-1877.jpg";
import sunsetYalta from "../assets/paintings/sunset-sea.jpg";
import vernetSunset from "../assets/paintings/vernet-sunset.jpg";
import lorrainSeaport from "../assets/paintings/lorrain-seaport.jpg";

import aivazovskyRhodes from "../assets/paintings/aivazovsky-rhodes.jpg";
import aivazovskyGoldenHorn from "../assets/paintings/aivazovsky-golden-horn.jpg";
import mignotTropical from "../assets/paintings/mignot-tropical.jpg";
import nomeCapriccio from "../assets/paintings/nome-capriccio.jpg";
import balkeNorthCape from "../assets/paintings/balke-north-cape.jpg";
import surikovBronzeHorseman from "../assets/paintings/surikov-bronze-horseman.jpg";
import churchTwilight from "../assets/paintings/church-twilight.jpg";
import headeFloridaSunset from "../assets/paintings/heade-florida-sunset.jpg";
import aivazovskyCreation from "../assets/paintings/aivazovsky-creation.jpg";
import terraceStormySea from "../assets/paintings/terrace-stormy-sea.jpg";
import italianSunset1859 from "../assets/paintings/italian-sunset-1859.jpg";

export type PaintingMood = "seas" | "ruins" | "nocturnes" | "horizons";

export interface EmpirePlate {
  img: ImageMetadata;
  numeral: string;
  hour: string;
  artist: string;
  title: string;
  year: string;
  pos: string;
}

export interface GalleryPainting {
  img: ImageMetadata;
  title: string;
  artist: string;
  year: string;
  mood: PaintingMood;
}

export const empireSeries: EmpirePlate[] = [
  {
    img: empireSavage,
    numeral: "I",
    hour: "Dawn",
    artist: "Thomas Cole",
    title: "The Course of Empire: The Savage State",
    year: "1834",
    pos: "center 52%",
  },
  {
    img: empireArcadian,
    numeral: "II",
    hour: "Morning",
    artist: "Thomas Cole",
    title: "The Course of Empire: The Arcadian State",
    year: "1834",
    pos: "center 54%",
  },
  {
    img: consummation,
    numeral: "III",
    hour: "Noon",
    artist: "Thomas Cole",
    title: "The Course of Empire: Consummation",
    year: "1836",
    pos: "center 52%",
  },
  {
    img: empireDestruction,
    numeral: "IV",
    hour: "Tempest",
    artist: "Thomas Cole",
    title: "The Course of Empire: Destruction",
    year: "1836",
    pos: "center 50%",
  },
  {
    img: empireDesolation,
    numeral: "V",
    hour: "Moonlit Dusk",
    artist: "Thomas Cole",
    title: "The Course of Empire: Desolation",
    year: "1836",
    pos: "center 54%",
  },
];

export const galleryPaintings: GalleryPainting[] = [
  {
    img: wanderer,
    title: "Wanderer Above the Sea of Fog",
    artist: "Caspar David Friedrich",
    year: "1818",
    mood: "horizons",
  },
  {
    img: churchTwilight,
    title: "Twilight in the Wilderness",
    artist: "Frederic Edwin Church",
    year: "1860",
    mood: "horizons",
  },
  {
    img: aivazovskyCreation,
    title: "Creation of the World",
    artist: "Ivan Aivazovsky",
    year: "1864",
    mood: "seas",
  },
  {
    img: balkeNorthCape,
    title: "The North Cape by Moonlight",
    artist: "Peder Balke",
    year: "1848",
    mood: "nocturnes",
  },
  {
    img: sphinx,
    title: "Bonaparte Before the Sphinx",
    artist: "Jean-Léon Gérôme",
    year: "1886",
    mood: "ruins",
  },
  {
    img: aivazovskyRhodes,
    title: "The Island of Rhodes",
    artist: "Ivan Aivazovsky",
    year: "1861",
    mood: "seas",
  },
  {
    img: nomeCapriccio,
    title: "Architectural Capriccio with Christ and Disciples",
    artist: "Attributed to François de Nomé",
    year: "17th century",
    mood: "ruins",
  },
  {
    img: mignotTropical,
    title: "Travelers in a Tropical Landscape",
    artist: "Louis Rémy Mignot",
    year: "1861",
    mood: "horizons",
  },
  {
    img: surikovBronzeHorseman,
    title: "The Bronze Horseman",
    artist: "Vasily Surikov",
    year: "1870",
    mood: "nocturnes",
  },
  {
    img: headeFloridaSunset,
    title: "The Great Florida Sunset",
    artist: "Martin Johnson Heade",
    year: "1887",
    mood: "horizons",
  },
  {
    img: aivazovskyGoldenHorn,
    title: "Dusk on the Golden Horn",
    artist: "Ivan Aivazovsky",
    year: "1845",
    mood: "seas",
  },
  {
    img: daryal,
    title: "The Daryal Gorge",
    artist: "Ivan Aivazovsky",
    year: "1862",
    mood: "nocturnes",
  },
  {
    img: terraceStormySea,
    title: "Classical Terrace Above a Stormy Sea",
    artist: "19th-Century European School",
    year: "c. 1870s",
    mood: "ruins",
  },
  {
    img: italianSunset1859,
    title: "Sunset Over an Italian Coastal Town",
    artist: "Monogrammed (Rom)",
    year: "1859",
    mood: "horizons",
  },
  {
    img: acropolis,
    title: "The Acropolis of Athens",
    artist: "Harry John Johnson",
    year: "1860s",
    mood: "ruins",
  },
  {
    img: napoleonCharlemagne,
    title: "Napoleon at Charlemagne's Throne",
    artist: "Henri-Paul Motte",
    year: "1898",
    mood: "ruins",
  },
  {
    img: gladiator,
    title: "Dying Gladiator",
    artist: "Fyodor Bronnikov",
    year: "1856",
    mood: "ruins",
  },
  {
    img: sunset1877,
    title: "Sunset at Sea",
    artist: "Ivan Aivazovsky",
    year: "1877",
    mood: "seas",
  },
  {
    img: sunsetYalta,
    title: "Sunset over Yalta",
    artist: "Ivan Aivazovsky",
    year: "1861",
    mood: "seas",
  },
  {
    img: vernetSunset,
    title: "Seaport, Sunset",
    artist: "Claude-Joseph Vernet",
    year: "1749",
    mood: "seas",
  },
  {
    img: lorrainSeaport,
    title: "Seaport at Sunset",
    artist: "Claude Lorrain",
    year: "1639",
    mood: "seas",
  },
];
