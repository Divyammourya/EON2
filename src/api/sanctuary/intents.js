// Decides where in the room a request belongs, and answers the few
// things the room already knows without asking the laptop.

import { SEAT_STATIONS } from "./layout.js";

/** Refines a "go somewhere" request to the exact spot in the house. */
function pickPlace(text, fallback) {
  if (/\bup ?stairs|first floor\b/i.test(text)) return "bed";
  if (/\bsecond floor\b/i.test(text)) return "library";
  if (/\b(attic|top floor)\b/i.test(text)) return "telescope";
  if (/\bstudy\b/i.test(text)) return "study";
  return fallback;
}

const RULES = [
  ["lights", "switches", /\b(lights?|lamps?)\s+(on|off|out)\b|\b(turn|switch|flip|put|shut|kill|dim)\b.{0,20}\b(lights?|lamps?)\b/i],
  ["leave", "door", /\b(go (out|outside|for a walk)|step outside|take a walk|go to the gate|leave the (room|house)|get some air)\b/i],
  ["read", "books", /\b(read|reading)\b.{0,30}\b(book|novel|story)\b|\b(book|novel)\b.{0,30}\b(bed|sofa|couch|chair)\b|\b(pick|take|fetch|grab) (a |up a |out a )?book\b|\bread (a|something)\b/i],
  ["go", "library", /\b(go|head|walk) (up ?stairs|to the (library|study|attic|bedroom|top floor|first floor|second floor))\b|\blibrary\b/i],
  ["go", "telescope", /\b(telescope|stargaz\w*|attic|arcade|beanbag|play (a )?game|video ?games?)\b/i],
  ["go", "records", /\b(records?|vinyl|gramophone|record player)\b/i],
  ["go", "fireplace", /\b(fire ?place|warm up by the fire)\b/i],
  ["go", "bed", /\b(bed ?room|wardrobe|dresser)\b/i],
  ["go", "home", /\b(down ?stairs|ground floor|living room)\b/i],
  ["sit", "sofa", /\b(sit|take a seat|have a seat|relax)\b/i],
  ["sleep", "bed", /\b(sleep|good ?night|bed ?time|go to bed|nap|tired|time to rest)\b/i],
  ["wake", "home", /\b(wake up|good morning|get up|rise and shine)\b/i],
  ["home", "home", /\b(come back|go home|come here|platform|centre|center)\b/i],
  ["weather", "weather", /\b(weather|temperature|forecast|rain|raining|umbrella|humid|humidity|sunny|hot|cold|wind|windy|aqi|air quality|mausam|barish|garmi|sardi)\b/i],
  ["time", "clock", /\b(what('s| is) the (time|date|day)|current time|time now|what time|today'?s date|what day|o'?clock|the date)\b|\bclock\b/i],
  ["reminders", "board", /\b(remind|reminder|reminders|timer|alarm|to-?do|todo|lists?|calendar|schedule|appointments?|agenda|tasks?)\b/i],
  ["music", "tv", /\b(play|song|music|spotify|youtube|playlist|pause|volume|skip)\b/i],
  ["taj", "taj", /\btaj\b|taj mahal|\bpainting\b|\bartwork\b/i],
  ["krishna", "krishna", /\bkrishna\b|\bkanha\b|\bflute\b/i],
  ["tv", "tv", /\b(tv|television|movie|news|video)\b/i],
  ["books", "books", /\b(book|books|read|novel|library|story|shelf|bookshelf)\b/i],
  ["window", "window", /\b(window|outside|the sky|sunrise|sunset|moon|stars?)\b/i],
  ["plant", "plant", /\b(plant|plants|flowers?|water the)\b/i],
  ["code", "computer", /\b(code|coding|program|programming|script|debug|bug|python|javascript|compile|function)\b/i],
  ["chat", "home", /^\s*(hi|hello|hey|thanks|thank you|how are you|good (evening|afternoon)|who are you)\b/i],
];

/**
 * Works out where EON should go for a request.
 *
 * @param {string} text What the user typed or said.
 * @returns {{kind: string, station: string, detail?: object}} The kind of request, the place in the room, and extras (lights, seat).
 */
export function classify(text) {
  for (const [kind, station, pattern] of RULES) {
    if (!pattern.test(text)) continue;
    if (kind === "lights") {
      const lampsOnly = /\blamps?\b/i.test(text) && !/\blights?\b/i.test(text);
      const action = /\b(off|out|dim|kill|shut)\b/i.test(text) ? "off" : /\bon\b/i.test(text) ? "on" : "toggle";
      return { kind, station, detail: { target: lampsOnly ? "lamps" : "all", action } };
    }
    if (kind === "go") return { kind, station: pickPlace(text, station) };
    if (kind === "read" || kind === "sit") {
      const seat = /\b(bed|sleep)\b/i.test(text) ? "bed"
        : /\b(beanbag|bean bag)\b/i.test(text) ? "beanbag"
        : /\b(attic)\b/i.test(text) ? "atticsofa"
        : /\b(wing ?back|nook|library)\b/i.test(text) ? "reading"
        : /\b(armchair|arm chair|chair)\b/i.test(text) ? "armchair"
        : /\b(desk|computer)\b/i.test(text) ? "desk" : "sofa";
      return { kind, station: seat === "bed" ? "bed" : SEAT_STATIONS[seat], detail: { seat } };
    }
    return { kind, station };
  }
  return { kind: "question", station: "computer" };
}

const clockText = (now) =>
  now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit" }) + " on " +
  now.toLocaleDateString([], { weekday: "long", day: "numeric", month: "long" });

/** One sentence about the weather, or null when there is no reading. */
export function weatherLine(weather) {
  if (!weather) return null;
  const parts = [`${weather.description || "Conditions unknown"}, ${weather.temperature}\u00b0C in ${weather.place}.`];
  parts.push(`It feels like ${weather.feels_like}\u00b0C, humidity ${weather.humidity}%, wind ${weather.wind} km/h.`);
  if (weather.air_quality_text) parts.push(`Air quality is ${String(weather.air_quality_text).toLowerCase()}.`);
  return parts.join(" ");
}

/**
 * Answers what the room already knows.
 *
 * @param {string} kind From ``classify``.
 * @param {object|null} state The latest ``/state``.
 * @param {Date} now The current time.
 * @returns {string|null} The answer, or null when the laptop should be asked.
 */
export function localReply(kind, state, now = new Date(), detail = {}) {
  switch (kind) {
    case "lights":
      return detail.target === "lamps"
        ? `The lamps are ${detail.on ? "on" : "off"}, sir.`
        : `Lights ${detail.on ? "on" : "off"}, sir.`;
    case "go":
      return "Off I go, sir. Mind the stairs, or rather, I shall.";
    case "leave":
      return "A breath of fresh air, sir. Call me back when you need me.";
    case "read":
      return "A good book and a comfortable seat, sir. Do carry on.";
    case "sit":
      return "Very well, sir. Taking a seat.";
    case "weather":
      return weatherLine(state?.weather);
    case "time":
      return `It is ${clockText(now)}.`;
    case "window": {
      const line = weatherLine(state?.weather);
      return line ? `Outside it is ${line}` : null;
    }
    case "sleep":
      return "Good night, sir. I shall rest here until you need me.";
    case "wake":
      return "Good morning, sir. Up and about.";
    case "home":
      return "Back on my platform, sir.";
    case "taj":
      return "The Taj Mahal in Agra was built by Shah Jahan for his wife Mumtaz Mahal and finished around 1653. The painting shows it at sunset.";
    case "krishna":
      return "That is Lord Krishna playing his flute, with a peacock feather in his crown.";
    case "plant":
      return "The plants are in good health, sir. I shall not be watering them just yet.";
    default:
      return null;
  }
}
