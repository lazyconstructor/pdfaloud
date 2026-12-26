import type { PDFDocumentProxy, RenderTask } from "pdfjs-dist";
import type { PageContent } from "../clean/types.ts";
import type { PlacedBox } from "../speech/sentences.ts";

interface PageView {
  number: number;
  element: HTMLElement;
  width: number;
  height: number;
  canvas: HTMLCanvasElement | undefined;
  task: RenderTask | undefined;
  /** The width the canvas was drawn for. */
  drawnFor: number;
}

/** Shows the pages below each other. Only pages near the screen are drawn, to save memory. */
export class PdfView {
  readonly #container: HTMLElement;
  readonly #onPick: (page: number, x: number, y: number) => void;
  readonly #isText: (page: number, x: number, y: number) => boolean;
  #pdf: PDFDocumentProxy | undefined;
  #pages: PageView[] = [];
  #near = new Set<PageView>();
  #observer: IntersectionObserver | undefined;
  #marks: HTMLElement[] = [];
  /** False after the student scrolls away, so that the page does not jump back. */
  isFollowing = true;

  constructor(container: HTMLElement, onPick: (page: number, x: number, y: number) => void, isText: (page: number, x: number, y: number) => boolean) {
    this.#container = container;
    this.#onPick = onPick;
    this.#isText = isText;
    let timer: ReturnType<typeof setTimeout> | undefined;
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(() => this.#near.forEach((page) => void this.#draw(page)), 150);
    }).observe(container);
  }

  show(pdf: PDFDocumentProxy, pages: PageContent[]): void {
    this.clear();
    this.#pdf = pdf;
    this.isFollowing = true;
    this.#observer = new IntersectionObserver(
      (entries) => {
        for (const { target, isIntersecting } of entries) {
          const page = this.#pages[Number((target as HTMLElement).dataset.page) - 1]!;
          if (isIntersecting) {
            this.#near.add(page);
            void this.#draw(page);
          } else {
            this.#near.delete(page);
            this.#erase(page);
          }
        }
      },
      { root: this.#container, rootMargin: "100% 0px" },
    );
    this.#pages = pages.map(({ number, width, height }) => {
      const element = document.createElement("div");
      element.className = "page";
      element.dataset.page = String(number);
      element.style.aspectRatio = `${width} / ${height}`;
      element.setAttribute("role", "img");
      element.setAttribute("aria-label", `Page ${number}`);
      const place = (event: MouseEvent) => {
        const box = element.getBoundingClientRect();
        return [number, ((event.clientX - box.left) / box.width) * width, ((event.clientY - box.top) / box.height) * height] as const;
      };
      element.addEventListener("click", (event) => this.#onPick(...place(event)));
      element.addEventListener("pointermove", (event) => element.classList.toggle("on-text", this.#isText(...place(event))));
      return { number, element, width, height, canvas: undefined, task: undefined, drawnFor: 0 };
    });
    this.#container.replaceChildren(...this.#pages.map((page) => page.element));
    this.#container.scrollTop = 0;
    for (const page of this.#pages) this.#observer.observe(page.element);
  }

  clear(): void {
    this.#observer?.disconnect();
    for (const page of this.#pages) this.#erase(page);
    this.#pages = [];
    this.#near.clear();
    this.#marks = [];
    this.#container.replaceChildren();
    void this.#pdf?.loadingTask.destroy();
    this.#pdf = undefined;
  }

  /** Marks a sentence, and scrolls to it if the student has not scrolled away. */
  highlight(boxes: PlacedBox[], scroll: boolean): void {
    for (const mark of this.#marks) mark.remove();
    this.#marks = boxes.flatMap((box) => {
      const page = this.#pages[box.page - 1];
      if (!page) return [];
      const mark = document.createElement("div");
      mark.className = "mark";
      mark.style.left = `${(100 * (box.x - 1)) / page.width}%`;
      mark.style.top = `${(100 * box.y) / page.height}%`;
      mark.style.width = `${(100 * (box.width + 2)) / page.width}%`;
      mark.style.height = `${(100 * box.height) / page.height}%`;
      page.element.append(mark);
      return [mark];
    });
    if (scroll && this.isFollowing) this.scrollToMark();
  }

  /** True if some of the marked sentence is on the screen. */
  get isMarkVisible(): boolean {
    const view = this.#container.getBoundingClientRect();
    return this.#marks.some((mark) => {
      const box = mark.getBoundingClientRect();
      return box.bottom > view.top && box.top < view.bottom;
    });
  }

  scrollToMark(): void {
    const first = this.#marks[0];
    if (!first) return;
    const view = this.#container.getBoundingClientRect();
    const top = first.getBoundingClientRect().top;
    const bottom = Math.max(...this.#marks.filter((mark) => mark.parentElement === first.parentElement).map((mark) => mark.getBoundingClientRect().bottom));
    // Move only if needed, so that the page stays calm.
    if (top >= view.top + 0.08 * view.height && bottom <= view.bottom - 0.15 * view.height) return;
    const isCalm = matchMedia("(prefers-reduced-motion: reduce)").matches || Math.abs(top - view.top) > 2 * view.height;
    this.#container.scrollBy({ top: top - view.top - 0.25 * view.height, behavior: isCalm ? "instant" : "smooth" });
  }

  scrollToPage(number: number): void {
    this.#pages[number - 1]?.element.scrollIntoView({ block: "start", behavior: "instant" });
  }

  async #draw(page: PageView): Promise<void> {
    const pdf = this.#pdf;
    const width = Math.round(page.element.clientWidth * Math.min(devicePixelRatio || 1, 3));
    if (!pdf || width === 0 || page.drawnFor === width) return;
    page.drawnFor = width;
    page.task?.cancel();
    try {
      const source = await pdf.getPage(page.number);
      if (page.drawnFor !== width || pdf !== this.#pdf) return;
      const viewport = source.getViewport({ scale: width / source.getViewport({ scale: 1 }).width });
      const canvas = document.createElement("canvas");
      canvas.width = Math.floor(viewport.width);
      canvas.height = Math.floor(viewport.height);
      page.task = source.render({ canvas, viewport });
      await page.task.promise;
      if (page.drawnFor !== width) return;
      page.canvas?.remove();
      page.canvas = canvas;
      page.element.prepend(canvas);
      page.element.dataset.drawn = "";
    } catch (error) {
      if ((error as Error).name !== "RenderingCancelledException") console.error(error);
      if (page.drawnFor === width) page.drawnFor = 0;
    }
  }

  #erase(page: PageView): void {
    page.task?.cancel();
    page.task = undefined;
    page.canvas?.remove();
    page.canvas = undefined;
    page.drawnFor = 0;
    delete page.element.dataset.drawn;
  }
}

/** The sentence at a point on a page, or right next to it. */
export function sentenceAt(sentences: { boxes: PlacedBox[] }[], page: number, x: number, y: number, reach = 3): number {
  return sentences.findIndex(({ boxes }) => boxes.some((box) => box.page === page && x >= box.x - reach && x <= box.x + box.width + reach && y >= box.y - reach / 2 && y <= box.y + box.height + reach / 2));
}
