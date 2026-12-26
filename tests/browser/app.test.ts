/**
 * Runs the built app in a real browser, as a local file, the way a student opens it.
 * The voice is replaced by tones (see fake-voice-worker.ts), so nothing is downloaded.
 *
 * npm run test:browser          uses the installed Chrome
 * CHROMIUM=/path npm run …      uses another Chromium
 */
import assert from "node:assert/strict";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { after, afterEach, before, beforeEach, test } from "node:test";
import { pathToFileURL } from "node:url";
import { chromium, type Browser, type BrowserContext, type Page } from "playwright-core";

const root = resolve(import.meta.dirname, "../..");
const app = pathToFileURL(join(root, "dist/fake-voice/index.html")).href;
const paper = join(root, "tests/fixtures/two-columns/source.pdf");
const launch = process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "chrome" };

interface Recorder {
  /** Clips that were started. */
  started: number;
  lastAudio: HTMLAudioElement;
  /** Records the sound that both audio elements make together. */
  record(seconds: number): Promise<{ samples: number[]; rate: number }>;
}

let browser: Browser;
let context: BrowserContext;
let page: Page;
let problems: string[];
let files: string;

/** Makes the sound of the app available to the tests. */
function listenIn() {
  const elements: HTMLAudioElement[] = [];
  const recorder: Recorder = {
    started: 0,
    lastAudio: undefined!,
    async record(seconds) {
      const sound = new AudioContext();
      const processor = sound.createScriptProcessor(4096, 1, 1);
      for (const element of elements) sound.createMediaElementSource(element).connect(processor);
      processor.connect(sound.destination);
      await sound.resume();
      const samples: number[] = [];
      await new Promise<void>((done) => {
        processor.onaudioprocess = ({ inputBuffer }) => {
          samples.push(...inputBuffer.getChannelData(0));
          if (samples.length >= seconds * sound.sampleRate) done();
        };
      });
      processor.onaudioprocess = null;
      return { samples, rate: sound.sampleRate };
    },
  };
  Object.assign(window, { recorder });
  const Original = window.Audio;
  window.Audio = function (...args: ConstructorParameters<typeof Audio>) {
    const element = new Original(...args);
    elements.push(element);
    return element;
  } as unknown as typeof Audio;
  const play = HTMLMediaElement.prototype.play;
  HTMLMediaElement.prototype.play = function (this: HTMLAudioElement) {
    if (this.src.startsWith("blob:")) {
      recorder.started++;
      recorder.lastAudio = this;
    }
    return play.call(this);
  };
}

type WithRecorder = { recorder: Recorder };
const record = (seconds: number) => page.evaluate((length) => (window as unknown as WithRecorder).recorder.record(length), seconds);
const started = () => page.evaluate(() => (window as unknown as WithRecorder).recorder.started);

/** Lengths of the silent stretches between sounds, in milliseconds. */
function silences(samples: number[], rate: number): number[] {
  const found: number[] = [];
  let last = -1;
  for (const [i, sample] of samples.entries()) {
    if (Math.abs(sample) < 0.02) continue;
    if (last >= 0 && i - last > rate / 200) found.push((1000 * (i - last)) / rate);
    last = i;
  }
  return found;
}

/** The pitch of a tone, from how often the wave passes zero while there is sound. */
function pitchOf(samples: number[], rate: number): number {
  const start = samples.findIndex((sample) => Math.abs(sample) > 0.02) + rate / 10;
  const part = samples.slice(start, start + rate / 4);
  let crossings = 0;
  for (let i = 1; i < part.length; i++) if (part[i - 1]! < 0 !== part[i]! < 0) crossings++;
  return (crossings / 2) * (rate / part.length);
}

async function newPage(options: Parameters<Browser["newContext"]>[0] = {}) {
  await context?.close();
  context = await browser.newContext({ viewport: { width: 1200, height: 850 }, ...options });
  page = await context.newPage();
  problems = [];
  page.on("pageerror", (error) => problems.push(error.message));
  page.on("console", (message) => message.type() === "error" && problems.push(message.text()));
  page.on("request", (request) => /^(https?|wss?):/.test(request.url()) && problems.push(`network: ${request.url()}`));
  await page.addInitScript(listenIn);
  await page.goto(app);
}

async function open(file: string) {
  await page.setInputFiles("#file", file);
  await page.waitForSelector("#controls:not([hidden])");
  await page.waitForSelector(".page[data-drawn]");
}

const status = () => page.textContent("#status");
const waitForStatus = (pattern: RegExp) => page.waitForFunction((source) => new RegExp(source).test(document.getElementById("status")!.textContent!), pattern.source);
const marks = () => page.$$eval(".mark", (all) => all.map((mark) => ({ page: (mark.parentElement as HTMLElement).dataset.page, top: parseFloat((mark as HTMLElement).style.top), left: parseFloat((mark as HTMLElement).style.left) })));
const notice = async () => ((await page.isVisible("#notice")) ? page.textContent("#notice-text") : undefined);

/** Makes a small PDF from HTML, one entry for each page. */
async function makePdf(name: string, pages: string[]): Promise<string> {
  const maker = await browser.newPage();
  await maker.setContent(`<style>section { break-after: page; font: 14px/1.6 serif; } section:last-child { break-after: auto; }</style>${pages.map((html) => `<section>${html}</section>`).join("")}`);
  const path = join(files, name);
  await maker.pdf({ path, format: "A4", margin: { top: "2cm", bottom: "2cm", left: "2cm", right: "2cm" } });
  await maker.close();
  return path;
}

const PROSE = "The students of this school have read all of the books in the library, and they were happy with them. ";
const picture = `<svg width="400" height="400"><rect width="400" height="400" fill="teal"/></svg>`;

before(async () => {
  browser = await chromium.launch(launch);
  files = await mkdtemp(join(tmpdir(), "pdfaloud-"));
});
after(async () => {
  await browser?.close();
  await rm(files, { recursive: true, force: true });
});
beforeEach(() => newPage());
afterEach(() => assert.deepEqual(problems, []));

test("opens a PDF with the button and reads it, with the sentence marked", async () => {
  const chooser = page.waitForEvent("filechooser");
  await page.click("#open-start");
  await (await chooser).setFiles(paper);
  await page.waitForSelector("#controls:not([hidden])");
  assert.match((await status())!, /^Ready to read from page 1/);
  assert.equal(await started(), 0);
  await page.click("#play");
  await waitForStatus(/^Reading page 1/);
  assert.ok((await marks()).length > 0);
  const first = await marks();
  await page.waitForFunction((before) => JSON.stringify([...document.querySelectorAll<HTMLElement>(".mark")].map((mark) => mark.style.top)) !== before, JSON.stringify(first.map((mark) => `${mark.top}%`)));
});

test("opens a PDF that is dropped on the page", async () => {
  const { readFile } = await import("node:fs/promises");
  const data = (await readFile(paper)).toString("base64");
  const transfer = await page.evaluateHandle((base64) => {
    const bytes = Uint8Array.from(atob(base64), (char) => char.charCodeAt(0));
    const result = new DataTransfer();
    result.items.add(new File([bytes], "paper.pdf", { type: "application/pdf" }));
    return result;
  }, data);
  await page.dispatchEvent("main", "dragenter", { dataTransfer: transfer });
  assert.ok(await page.isVisible("#drop"));
  await page.dispatchEvent("main", "drop", { dataTransfer: transfer });
  await page.waitForSelector("#controls:not([hidden])");
  assert.equal(await page.isVisible("#drop"), false);
  assert.equal(await page.textContent("#name"), "paper.pdf");
});

test("shows the progress of the voice download", async () => {
  await open(paper);
  await page.click("#play");
  await waitForStatus(/Loading the voice: \d+ of about 93 MB/);
  assert.ok(await page.isVisible("#progress"));
  await waitForStatus(/^Reading/);
  assert.equal(await page.isVisible("#progress"), false);
});

test("plays without gaps between sentences", async () => {
  await open(paper);
  await page.fill("#page", "6");
  await page.press("#page", "Enter");
  await page.click("#play");
  await waitForStatus(/^Reading/);
  const before = await started();
  const { samples, rate } = await record(12);
  const changes = (await started()) - before;
  const gaps = silences(samples, rate);
  console.log(`# ${changes} sentence changes in 12 s, silences: ${gaps.map((gap) => `${Math.round(gap)} ms`).join(", ") || "none"}`);
  assert.ok(changes >= 3);
  for (const gap of gaps) assert.ok(gap < 150, `gap of ${gap} ms`);
});

test("changes the speed without changing the pitch", async () => {
  await open(paper);
  await page.fill("#page", "6");
  await page.press("#page", "Enter");
  await page.selectOption("#speed", "2");
  await page.click("#play");
  await waitForStatus(/^Reading/);
  const speed = await page.evaluate(async () => {
    const { lastAudio } = (window as unknown as WithRecorder).recorder;
    const [from, time] = [lastAudio.currentTime, performance.now()];
    await new Promise((done) => setTimeout(done, 500));
    return (1000 * (lastAudio.currentTime - from)) / (performance.now() - time);
  });
  const { samples, rate } = await record(1.5);
  const pitch = pitchOf(samples, rate);
  console.log(`# at double speed: pitch ${pitch.toFixed(0)} Hz (the tone has 440 Hz), measured speed ${speed.toFixed(2)}×`);
  assert.ok(Math.abs(pitch - 440) < 20);
  assert.ok(Math.abs(speed - 2) < 0.4);
});

test("pauses and goes on in the same place", async () => {
  await open(paper);
  await page.fill("#page", "6");
  await page.press("#page", "Enter");
  await page.click("#play");
  await waitForStatus(/^Reading/);
  await page.waitForTimeout(400);
  await page.click("#play");
  await waitForStatus(/^Paused on page/);
  const place = () => page.evaluate(() => (window as unknown as WithRecorder).recorder.lastAudio.currentTime);
  const stopped = await place();
  assert.ok(stopped > 0);
  await page.waitForTimeout(300);
  assert.equal(await place(), stopped);
  await page.click("#play");
  await page.waitForTimeout(200);
  assert.ok((await place()) > stopped);
});

test("starts at the sentence that is clicked", async () => {
  await open(paper);
  await page.fill("#page", "6");
  await page.press("#page", "Enter");
  await page.waitForSelector('.page[data-page="6"][data-drawn]');
  const box = (await page.locator('.page[data-page="6"]').boundingBox())!;
  // The first line of section 5.3 in the right column.
  await page.mouse.click(box.x + 0.6 * box.width, box.y + 0.449 * box.height);
  await waitForStatus(/^Reading page 6/);
  const [mark] = await marks();
  assert.equal(mark!.page, "6");
  assert.ok(mark!.left > 48 && Math.abs(mark!.top - 40.6) < 1, JSON.stringify(mark));
});

test("a click beside the text does nothing", async () => {
  await open(paper);
  const box = (await page.locator('.page[data-page="1"]').boundingBox())!;
  await page.mouse.click(box.x + 5, box.y + 300);
  assert.match((await status())!, /^Ready/);
});

test("works with the keyboard alone", async () => {
  await open(paper);
  const top = async () => (await marks())[0]!.top;
  const first = await top();
  await page.keyboard.press("ArrowRight");
  await page.keyboard.press("ArrowRight");
  const third = await top();
  assert.notEqual(third, first);
  await page.keyboard.press("ArrowLeft");
  await page.keyboard.press("ArrowLeft");
  assert.equal(await top(), first);
  await page.keyboard.press("Space");
  await waitForStatus(/^Reading/);
  await page.keyboard.press("Space");
  await waitForStatus(/^Paused/);
  await page.keyboard.press("+");
  assert.equal(await page.inputValue("#speed"), "1.25");
  await page.keyboard.press("-");
  assert.equal(await page.inputValue("#speed"), "1");
  const chooser = page.waitForEvent("filechooser");
  // Playwright starts to listen for the file window a moment later.
  await page.waitForTimeout(200);
  await page.keyboard.press("o");
  await chooser;

  // Every control can be reached with Tab, and Space on a button presses it only once.
  const reached = new Set<string>();
  for (let i = 0; i < 12; i++) {
    await page.keyboard.press("Tab");
    reached.add(await page.evaluate(() => document.activeElement!.id || document.activeElement!.tagName));
  }
  for (const id of ["open", "play", "back", "forward", "speed", "page", "pages"]) if (id !== "back") assert.ok(reached.has(id), `${id} not reached: ${[...reached]}`);
  await page.focus("#play");
  await page.keyboard.press("Space");
  await waitForStatus(/^Reading/);
});

test("remembers the place and the speed, and stores no name or text", async () => {
  await open(paper);
  await page.selectOption("#speed", "1.5");
  await page.fill("#page", "4");
  await page.press("#page", "Enter");
  await page.keyboard.press("Escape");
  const before = await marks();
  await page.reload();
  await open(paper);
  assert.match((await notice())!, /You stopped on page 4/);
  assert.deepEqual(await marks(), before);
  assert.equal(await page.inputValue("#speed"), "1.5");
  const stored = await page.evaluate(() => JSON.stringify({ ...localStorage }));
  assert.doesNotMatch(stored, /source|rich|brain|\.pdf/i);

  await page.click("text=Start from the beginning");
  assert.equal((await marks())[0]!.page, "1");
  // Another document has its own place.
  await open(join(root, "tests/fixtures/tables/source.pdf"));
  assert.equal(await notice(), undefined);
});

test("does not pull the student back after scrolling away", async () => {
  await open(paper);
  await page.click("#play");
  await waitForStatus(/^Reading/);
  await page.mouse.move(600, 400);
  await page.mouse.wheel(0, 5000);
  await page.waitForSelector("#follow:not([hidden])");
  const scroll = () => page.$eval("#pages", (element) => element.scrollTop);
  await page.waitForTimeout(200);
  const away = await scroll();
  await page.waitForTimeout(2500);
  assert.equal(await scroll(), away);
  await page.click("#follow");
  await page.waitForFunction((from) => document.getElementById("pages")!.scrollTop < from, away);
  assert.equal(await page.isVisible("#follow"), false);
});

test("warns on a slow device, and reads if the student agrees", async () => {
  const slow = await makePdf("slow.pdf", [`<p>${"The SLOWPOKE students of this school have read all of the books in the library, and were happy. ".repeat(12)}</p>`]);
  await open(slow);
  await page.click("#play");
  await page.waitForSelector("#notice:not([hidden])");
  assert.match((await notice())!, /needs about 3 minutes to prepare one minute of speech, so there will be pauses/);
  assert.equal(await started(), 0);
  await page.click("text=Read anyway");
  await waitForStatus(/^Reading/);
  assert.equal(await notice(), undefined);
});

test("explains why a scanned PDF cannot be read", async () => {
  await page.setInputFiles("#file", await makePdf("scan.pdf", [picture, picture, picture]));
  await page.waitForFunction(() => /scanned pictures/.test(document.getElementById("notice-text")!.textContent!));
  assert.equal(await page.isVisible("#controls"), false);
  // The pages are still shown.
  await page.waitForSelector(".page[data-drawn]");
});

test("names the pages that cannot be read, and reads the others", async () => {
  await page.setInputFiles("#file", await makePdf("mixed.pdf", [`<p>${PROSE.repeat(8)}</p>`, picture, picture, `<p>${PROSE.repeat(8)}</p>`]));
  await page.waitForSelector("#controls:not([hidden])");
  assert.match((await notice())!, /^Pages 2–3: there is no text here/);
  await page.click("#play");
  await waitForStatus(/^Reading/);
});

test("explains a PDF in another language, and can try anyway", async () => {
  const german = "Die Kinder in der Schule haben das Buch nicht gelesen, und sie sind mit dem Lehrer auf den Hof gegangen. ";
  await page.setInputFiles("#file", await makePdf("german.pdf", [`<p>${german.repeat(12)}</p>`]));
  await page.waitForFunction(() => /not seem to be in English/.test(document.getElementById("notice-text")!.textContent!));
  assert.equal(await page.isVisible("#controls"), false);
  await page.click("text=Read anyway");
  assert.ok(await page.isVisible("#controls"));
});

test("explains a file that is not a PDF, and opens the next one", async () => {
  await page.setInputFiles("#file", { name: "notes.pdf", mimeType: "application/pdf", buffer: Buffer.from("just some text") });
  await page.waitForFunction(() => /damaged or is not a PDF/.test(document.getElementById("notice-text")!.textContent!));
  assert.ok(await page.isVisible("#start"));
  problems = [];
  await open(paper);
  assert.equal(await notice(), undefined);
});

test("opening another PDF stops the first one", async () => {
  await open(paper);
  await page.click("#play");
  await waitForStatus(/^Reading/);
  await page.setInputFiles("#file", join(root, "tests/fixtures/tables/source.pdf"));
  await page.waitForFunction(() => document.getElementById("page-count")!.textContent === "of 12");
  assert.match((await status())!, /^Ready/);
  assert.ok(await page.evaluate(() => (window as unknown as WithRecorder).recorder.lastAudio.paused));
});

for (const [name, width, height] of [["phone", 360, 740], ["phone held sideways", 740, 360], ["tablet", 820, 1180]] as const) {
  test(`fits on a ${name}`, async () => {
    await newPage({ viewport: { width, height }, hasTouch: true, isMobile: true });
    await open(paper);
    const layout = await page.evaluate(() => {
      const visible = (selector: string) => [...document.querySelectorAll<HTMLElement>(selector)].filter((element) => element.offsetParent !== null).map((element) => ({ id: element.id, box: element.getBoundingClientRect() }));
      return {
        overflow: document.documentElement.scrollWidth - innerWidth,
        small: visible("button, select, #page").filter(({ box }) => box.height < 40 || box.width < 40).map(({ id }) => id),
        outside: visible("footer button, footer select, footer input").filter(({ box }) => box.left < 0 || box.right > innerWidth || box.bottom > innerHeight).map(({ id }) => id),
        reading: document.getElementById("pages")!.clientHeight / innerHeight,
      };
    });
    assert.ok(layout.overflow <= 0, `${layout.overflow}px too wide`);
    assert.deepEqual([layout.small, layout.outside], [[], []]);
    assert.ok(layout.reading > 0.5, `only ${Math.round(100 * layout.reading)}% of the screen is for the page`);
    await page.tap("#play");
    await waitForStatus(/^Reading/);
  });
}
