// The buttons and text on top of the 3D scene: speech bubble, answer card,
// status note, quick-question chips, microphone and speech.

import { EonVoice } from "./voice.js";

const $ = (id) => document.getElementById(id);

const CHIPS = [
  "What is the weather today?",
  "Who is the president of Russia?",
  "What are my reminders?",
  "What time is it?",
  "Tell me about the Taj Mahal",
  "I am tired, time to rest",
  "Good morning",
];

const BUBBLE_LIMIT = 190;

export class Hud {
  /**
   * @param {object} handlers ``ask(text)``, ``view(name)`` and ``goLive(code)``.
   */
  constructor(handlers) {
    this.handlers = handlers;
    this.sound = true;
    this.bubbleUntil = 0;
    this.fullText = "";
    this.lastQuestion = "";
    this.voice = new EonVoice(handlers.passcode);

    for (const text of CHIPS) {
      const button = document.createElement("button");
      button.type = "button";
      button.textContent = text;
      button.onclick = () => handlers.ask(text);
      $("chips").appendChild(button);
    }
    $("f").onsubmit = (event) => {
      event.preventDefault();
      const text = $("q").value;
      $("q").value = "";
      handlers.ask(text);
    };
    document.querySelectorAll("#top [data-view]").forEach((button) => {
      button.onclick = () => handlers.view(button.dataset.view);
    });
    document.querySelectorAll("#top [data-floor]").forEach((button) => {
      button.onclick = () => handlers.floor(button.dataset.floor === "auto" ? null : Number(button.dataset.floor));
    });
    $("mute").onclick = (event) => {
      this.sound = !this.sound;
      event.target.textContent = this.sound ? "Sound on" : "Sound off";
      if (!this.sound) this.voice.stop();
    };
    $("memories").onclick = (event) => {
      const on = !event.target.classList.contains("on");
      event.target.classList.toggle("on", on);
      handlers.memories(on);
    };
    $("bubble").onclick = () => this.showCard();
    $("cardClose").onclick = () => this.closeCard();
    $("card").onclick = (event) => {
      if (event.target.id === "card") this.closeCard();
    };
    addEventListener("keydown", (event) => {
      if (event.key === "Escape") this.closeCard();
    });
    this.#setupMic();
  }

  #setupMic() {
    const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    const mic = $("mic");
    if (!Recognition) {
      mic.style.display = "none";
      return;
    }
    const recognition = new Recognition();
    recognition.lang = "en-IN";
    recognition.interimResults = false;
    recognition.onresult = (event) => {
      const text = event.results[0][0].transcript;
      $("q").value = "";
      this.handlers.ask(text);
    };
    recognition.onend = () => mic.classList.remove("on");
    mic.onclick = () => {
      if (mic.classList.contains("on")) {
        recognition.stop();
        return;
      }
      try {
        recognition.start();
        mic.classList.add("on");
      } catch (error) {
        mic.classList.remove("on");
      }
    };
  }

  /** Shows what is wrong with the live link, with a button to fix it when possible. */
  setNote(text, actionLabel) {
    const note = $("note");
    note.textContent = text;
    if (actionLabel) {
      const button = document.createElement("button");
      button.textContent = actionLabel;
      button.onclick = () => {
        const code = prompt("Phone passcode from the EON console:");
        if (code) this.handlers.goLive(code.trim());
      };
      note.appendChild(button);
    }
  }

  /**
   * Shows EON's answer in a speech bubble, and reads it aloud.
   *
   * @param {string} text The answer.
   * @param {string} question What it answers, for the full card.
   * @param {boolean} quiet True to skip the voice.
   */
  say(text, question = "", quiet = false) {
    this.fullText = text;
    this.lastQuestion = question;
    const long = text.length > BUBBLE_LIMIT;
    const bubble = $("bubble");
    bubble.textContent = long ? `${text.slice(0, BUBBLE_LIMIT).trimEnd()}\u2026` : text;
    if (long) {
      const more = document.createElement("small");
      more.textContent = "Tap to read all";
      bubble.appendChild(more);
    }
    bubble.style.display = "block";
    this.bubbleUntil = performance.now() + Math.max(6000, Math.min(20000, text.length * 70));
    if (this.sound && !quiet) this.voice.speak(text);
  }

  /** Opens the full answer, which can be longer than the bubble. */
  showCard() {
    if (!this.fullText) return;
    $("cardQ").textContent = this.lastQuestion ? `You: ${this.lastQuestion}` : "";
    $("cardA").textContent = this.fullText;
    $("card").style.display = "flex";
    this.bubbleUntil = 0;
  }

  closeCard() {
    $("card").style.display = "none";
  }

  /** Keeps the bubble above EON's head, and hides it when it is time. */
  placeBubble(screenX, screenY, visible) {
    const bubble = $("bubble");
    if (bubble.style.display !== "block") return;
    if (performance.now() > this.bubbleUntil || !visible) {
      bubble.style.display = "none";
      return;
    }
    bubble.style.left = `${screenX}px`;
    bubble.style.top = `${Math.max(70, screenY - 6)}px`;
  }

  get speaking() {
    return this.voice.speaking;
  }

  get bubbleOpen() {
    return $("bubble").style.display === "block";
  }

  /** Highlights the floor chip that is showing. */
  setFloor(floor, auto) {
    const key = `${floor}|${auto}`;
    if (key === this.floorKey) return;
    this.floorKey = key;
    document.querySelectorAll("#top [data-floor]").forEach((button) => {
      const on = auto ? button.dataset.floor === "auto" : Number(button.dataset.floor) === floor;
      button.classList.toggle("on", on);
    });
  }

  setView(name) {
    document.querySelectorAll("#top [data-view]").forEach((button) => {
      button.classList.toggle("on", button.dataset.view === name);
    });
  }
}
