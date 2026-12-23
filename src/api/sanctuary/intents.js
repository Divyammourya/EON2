// Decides where in the room a request belongs, and answers the few
// things the room already knows without asking the laptop.

const RULES = [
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
 * @returns {{kind: string, station: string}} The kind of request and the place in the room.
 */
export function classify(text) {
  for (const [kind, station, pattern] of RULES) {
    if (pattern.test(text)) return { kind, station };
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
export function localReply(kind, state, now = new Date()) {
  switch (kind) {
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
