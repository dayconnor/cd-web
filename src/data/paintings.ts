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
  note: string;
}

export interface GalleryPainting {
  img: ImageMetadata;
  title: string;
  artist: string;
  year: string;
  mood: PaintingMood;
  note: string;
}

export function toRoman(n: number): string {
  const table: [number, string][] = [
    [50, "L"],
    [40, "XL"],
    [10, "X"],
    [9, "IX"],
    [5, "V"],
    [4, "IV"],
    [1, "I"],
  ];
  let rem = Math.max(1, Math.floor(n));
  let out = "";
  for (const [val, sym] of table) {
    while (rem >= val) {
      out += sym;
      rem -= val;
    }
  }
  return out;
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
    note: "Storm clouds breaking over a rough valley at sunrise, before anything gets built.",
  },
  {
    img: empireArcadian,
    numeral: "II",
    hour: "Morning",
    artist: "Thomas Cole",
    title: "The Course of Empire: The Arcadian State",
    year: "1834",
    pos: "center 54%",
    note: "The same valley in morning light, with a small settlement and a temple on the hill.",
  },
  {
    img: consummation,
    numeral: "III",
    hour: "Noon",
    artist: "Thomas Cole",
    title: "The Course of Empire: Consummation",
    year: "1836",
    pos: "center 52%",
    note: "The city at its peak under a bright midday sky, packed with marble and crowds.",
  },
  {
    img: empireDestruction,
    numeral: "IV",
    hour: "Tempest",
    artist: "Thomas Cole",
    title: "The Course of Empire: Destruction",
    year: "1836",
    pos: "center 50%",
    note: "The city burning under a dark storm as the whole place comes apart.",
  },
  {
    img: empireDesolation,
    numeral: "V",
    hour: "Moonlit Dusk",
    artist: "Thomas Cole",
    title: "The Course of Empire: Desolation",
    year: "1836",
    pos: "center 54%",
    note: "One column left standing in the moonlight, with the vines and water taking the rest back.",
  },
];

export const galleryPaintings: GalleryPainting[] = [
  {
    img: wanderer,
    title: "Wanderer Above the Sea of Fog",
    artist: "Caspar David Friedrich",
    year: "1818",
    mood: "horizons",
    note: "A lone figure on a rock outcrop looking out over a valley buried in fog.",
  },
  {
    img: churchTwilight,
    title: "Twilight in the Wilderness",
    artist: "Frederic Edwin Church",
    year: "1860",
    mood: "horizons",
    note: "A bright red and orange sunset over a still stretch of forest and water.",
  },
  {
    img: aivazovskyCreation,
    title: "Creation of the World",
    artist: "Ivan Aivazovsky",
    year: "1864",
    mood: "seas",
    note: "Light breaking through heavy storm clouds over dark, churning water.",
  },
  {
    img: balkeNorthCape,
    title: "The North Cape by Moonlight",
    artist: "Peder Balke",
    year: "1848",
    mood: "nocturnes",
    note: "A steep northern cliff rising out of dark water under a pale moon.",
  },
  {
    img: sphinx,
    title: "Bonaparte Before the Sphinx",
    artist: "Jean-Léon Gérôme",
    year: "1886",
    mood: "ruins",
    note: "Napoleon sitting on horseback in the desert, staring up at the Sphinx.",
  },
  {
    img: aivazovskyRhodes,
    title: "The Island of Rhodes",
    artist: "Ivan Aivazovsky",
    year: "1861",
    mood: "seas",
    note: "Old harbor walls and ships lit by warm light over calm water.",
  },
  {
    img: nomeCapriccio,
    title: "Architectural Capriccio with Christ and Disciples",
    artist: "Attributed to François de Nomé",
    year: "17th century",
    mood: "ruins",
    note: "Tall ruined stonework standing out against a pitch-black sky.",
  },
  {
    img: mignotTropical,
    title: "Travelers in a Tropical Landscape",
    artist: "Louis Rémy Mignot",
    year: "1861",
    mood: "horizons",
    note: "Small figures on a trail dwarfed by distant peaks and low mist.",
  },
  {
    img: surikovBronzeHorseman,
    title: "The Bronze Horseman",
    artist: "Vasily Surikov",
    year: "1870",
    mood: "nocturnes",
    note: "Peter the Great's statue silhouetted against a dark St. Petersburg sky and streetlamps.",
  },
  {
    img: headeFloridaSunset,
    title: "The Great Florida Sunset",
    artist: "Martin Johnson Heade",
    year: "1887",
    mood: "horizons",
    note: "Low orange light stretching across flat marsh water at the end of the day.",
  },
  {
    img: aivazovskyGoldenHorn,
    title: "Dusk on the Golden Horn",
    artist: "Ivan Aivazovsky",
    year: "1845",
    mood: "seas",
    note: "Constantinople's skyline fading into evening haze above the harbor.",
  },
  {
    img: daryal,
    title: "The Daryal Gorge",
    artist: "Ivan Aivazovsky",
    year: "1862",
    mood: "nocturnes",
    note: "Steep canyon walls lit by moonlight, making the pass at the bottom look tiny.",
  },
  {
    img: terraceStormySea,
    title: "Classical Terrace Above a Stormy Sea",
    artist: "19th-Century European School",
    year: "c. 1870s",
    mood: "ruins",
    note: "Marble statues and tall cypresses along a terrace while a storm rolls in off the sea.",
  },
  {
    img: italianSunset1859,
    title: "Sunset Over an Italian Coastal Town",
    artist: "Monogrammed (Rom)",
    year: "1859",
    mood: "horizons",
    note: "Palm trees and hillside towers with people walking down a dirt road at sunset.",
  },
  {
    img: acropolis,
    title: "The Acropolis of Athens",
    artist: "Harry John Johnson",
    year: "1860s",
    mood: "ruins",
    note: "Evening light hitting the ruined marble up on the hill.",
  },
  {
    img: napoleonCharlemagne,
    title: "Napoleon at Charlemagne's Throne",
    artist: "Henri-Paul Motte",
    year: "1898",
    mood: "ruins",
    note: "Napoleon standing in a dim stone chamber in front of Charlemagne's tomb.",
  },
  {
    img: gladiator,
    title: "Dying Gladiator",
    artist: "Fyodor Bronnikov",
    year: "1856",
    mood: "ruins",
    note: "A fallen gladiator lying on dark stone with the light focused right on him.",
  },
  {
    img: sunset1877,
    title: "Sunset at Sea",
    artist: "Ivan Aivazovsky",
    year: "1877",
    mood: "seas",
    note: "Low sun reflecting straight across dark open water.",
  },
  {
    img: sunsetYalta,
    title: "Sunset over Yalta",
    artist: "Ivan Aivazovsky",
    year: "1861",
    mood: "seas",
    note: "Warm twilight settling over the Crimean coast and the mountains behind it.",
  },
  {
    img: vernetSunset,
    title: "Seaport, Sunset",
    artist: "Claude-Joseph Vernet",
    year: "1749",
    mood: "seas",
    note: "Ships and harbor buildings silhouetted against hazy late-afternoon light.",
  },
  {
    img: lorrainSeaport,
    title: "Seaport at Sunset",
    artist: "Claude Lorrain",
    year: "1639",
    mood: "seas",
    note: "Classical stonework along a quiet harbor in warm evening light.",
  },
];
