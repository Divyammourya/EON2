// EON's voice in the Sanctuary: the same voice the phone page and the laptop
// use. The laptop turns each sentence into speech (POST /speak) and this plays
// it; the browser's own voice is only a fallback when the laptop cannot.

const SENTENCE_BREAK = /(?<=[.!?\u0964])\s+/;

export class EonVoice {
  /**
   * @param {() => string} passcode Returns the saved phone passcode.
   */
  constructor(passcode) {
    this.passcode = passcode;
    this.run = 0;
    this.source = null;
    this.context = null;
    this.speaking = false;
  }

  #audio() {
    if (!this.context) {
      const Context = window.AudioContext || window.webkitAudioContext;
      this.context = new Context();
    }
    if (this.context.state === "suspended") this.context.resume();
    return this.context;
  }

  async #fetch(sentence) {
    try {
      const response = await fetch("/speak", {
        method: "POST",
        headers: { "Content-Type": "application/json", "X-EON-Passcode": this.passcode() },
        body: JSON.stringify({ text: sentence }),
      });
      if (!response.ok) return null;
      return await this.#audio().decodeAudioData(await response.arrayBuffer());
    } catch (error) {
      return null;
    }
  }

  #play(buffer) {
    return new Promise((done) => {
      const source = this.#audio().createBufferSource();
      source.buffer = buffer;
      source.connect(this.context.destination);
      source.onended = done;
      this.source = source;
      source.start();
    });
  }

  #browserVoice(sentence) {
    return new Promise((done) => {
      if (!("speechSynthesis" in window)) return done();
      const utterance = new SpeechSynthesisUtterance(sentence);
      utterance.onend = done;
      utterance.onerror = done;
      speechSynthesis.speak(utterance);
      return undefined;
    });
  }

  /** Stops whatever is being said. */
  stop() {
    this.run += 1;
    if (this.source) {
      try { this.source.stop(); } catch (error) { /* already finished */ }
      this.source = null;
    }
    if ("speechSynthesis" in window) speechSynthesis.cancel();
    this.speaking = false;
  }

  /** Says the text aloud, a sentence at a time, fetching the next while one plays. */
  async speak(text) {
    this.stop();
    const run = this.run;
    const sentences = String(text).split(SENTENCE_BREAK).map((s) => s.trim()).filter(Boolean);
    if (!sentences.length) return;
    this.speaking = true;
    let next = this.#fetch(sentences[0]);
    for (let i = 0; i < sentences.length; i++) {
      const buffer = await next;
      next = i + 1 < sentences.length ? this.#fetch(sentences[i + 1]) : null;
      if (run !== this.run) return;
      await (buffer ? this.#play(buffer) : this.#browserVoice(sentences[i]));
      if (run !== this.run) return;
    }
    if (run === this.run) this.speaking = false;
  }
}
