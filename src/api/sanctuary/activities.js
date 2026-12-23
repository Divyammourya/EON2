// Things EON does on its own time rather than for a screen: fetching a book
// from the shelf and reading it somewhere comfortable, or just sitting.
// Every step checks that it is still the current activity, so any new
// request (which calls ``cancel``) cleanly takes over.

const SEAT_STATIONS = { sofa: "sofa", armchair: "armchair", desk: "computer" };

export class Activities {
  /**
   * @param {import("./director.js").Director} director Walks EON around.
   * @param {import("./eon.js").Eon} eon The character.
   * @param {{takeBook: Function, returnBook: Function}} props The shelf.
   */
  constructor(director, eon, props) {
    this.director = director;
    this.eon = eon;
    this.props = props;
    this.run = 0;
    this.book = null;
    this.mode = null;
  }

  /** Whether EON is in the middle of reading or sitting. */
  get active() {
    return this.mode !== null;
  }

  /** Whether EON is reading right now. */
  get reading() {
    return this.mode === "reading";
  }

  /** Drops whatever EON was doing and puts any book back on the shelf. */
  cancel() {
    this.run += 1;
    this.mode = null;
    this.#shelve();
  }

  #shelve() {
    this.eon.putBookAway();
    if (this.book) this.props.returnBook(this.book);
    this.book = null;
  }

  #wait(seconds, run) {
    return new Promise((resolve) => setTimeout(resolve, seconds * 1000)).then(() => run === this.run);
  }

  /**
   * Takes a book from the shelf and reads it on the bed, sofa or armchair.
   *
   * @param {string} seat ``bed``, ``sofa`` or ``armchair``.
   * @param {number} seconds How long to read.
   * @returns {Promise<void>} Resolves once EON is settled and reading; the rest runs in the background.
   */
  async readBook(seat, seconds = 35) {
    this.cancel();
    const run = this.run;
    await this.director.goTo("books");
    if (run !== this.run) return;
    this.book = this.props.takeBook();
    this.eon.holdBook(this.book.color, "carried");
    if (seat === "bed") await this.director.recline();
    else {
      await this.director.goTo(SEAT_STATIONS[seat] || "sofa");
      if (run === this.run) this.director.sit(SEAT_STATIONS[seat] ? seat : "sofa");
    }
    if (run !== this.run) return;
    this.eon.holdBook(this.book.color, "open");
    this.mode = "reading";
    this.#finishLater(run, seconds);
  }

  async #finishLater(run, seconds) {
    if (!(await this.#wait(seconds, run))) return;
    await this.director.goTo("books");
    if (run !== this.run) return;
    this.mode = null;
    this.#shelve();
    await this.director.goTo("home");
  }

  /**
   * Walks to a seat and sits for a while.
   *
   * @param {string} seat ``sofa``, ``armchair`` or ``desk``.
   * @param {number} seconds How long to stay.
   */
  async sitAt(seat, seconds = 40) {
    this.cancel();
    const run = this.run;
    await this.director.goTo(SEAT_STATIONS[seat] || "sofa");
    if (run !== this.run) return;
    this.director.sit(SEAT_STATIONS[seat] ? seat : "sofa");
    this.mode = "sitting";
    this.#wait(seconds, run).then((same) => { if (same) this.mode = null; });
  }
}
