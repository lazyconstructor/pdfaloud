/** Anything with a place on the page. */
interface Placed {
  x0: number;
  x1: number;
  y: number;
}

/**
 * Finds the empty strip between two columns: a position that almost no line crosses,
 * with lines on both sides.
 */
export function findGutter(lines: Placed[], minimum = 3): number | undefined {
  if (lines.length < 2 * minimum) return;
  const left = Math.min(...lines.map((line) => line.x0));
  const right = Math.max(...lines.map((line) => line.x1));
  let best: { x: number; crossing: number; balance: number } | undefined;
  for (let x = left + 0.15 * (right - left); x < right - 0.15 * (right - left); x += 1) {
    let crossing = 0;
    let before = 0;
    let after = 0;
    for (const line of lines) {
      if (line.x1 <= x + 0.5) before++;
      else if (line.x0 >= x - 0.5) after++;
      else crossing++;
    }
    const balance = Math.min(before, after);
    if (balance < minimum || crossing > 0.2 * lines.length) continue;
    if (!best || crossing < best.crossing || (crossing === best.crossing && balance > best.balance)) best = { x, crossing, balance };
  }
  return best && sideBySide(lines, best.x) ? best.x : undefined;
}

/** Real columns stand next to each other. A list with short lines followed by a quote does not. */
function sideBySide(lines: Placed[], x: number): boolean {
  const before = lines.filter((line) => line.x1 <= x + 0.5).map((line) => line.y);
  const after = lines.filter((line) => line.x0 >= x - 0.5).map((line) => line.y);
  const shared = Math.min(Math.max(...before), Math.max(...after)) - Math.max(Math.min(...before), Math.min(...after));
  return shared > 0;
}

/** Puts lines in reading order: down each column in turn, around anything that spans the columns. */
export function readingOrder<T extends Placed>(lines: T[], fallback?: number): T[] {
  const gutter = findGutter(lines) ?? (fallback !== undefined && fits(lines, fallback) ? fallback : undefined);
  const byHeight = (a: Placed, b: Placed) => (Math.abs(a.y - b.y) > 2 ? a.y - b.y : a.x0 - b.x0);
  if (gutter === undefined) return [...lines].sort(byHeight);

  const spanning = lines.filter((line) => line.x0 < gutter - 0.5 && line.x1 > gutter + 0.5).sort(byHeight);
  const result: T[] = [];
  let rest = lines.filter((line) => !spanning.includes(line));
  const addColumns = (zone: T[]) => {
    result.push(...readingOrder(zone.filter((line) => line.x1 <= gutter + 0.5)), ...readingOrder(zone.filter((line) => line.x1 > gutter + 0.5)));
  };
  for (const line of spanning) {
    addColumns(rest.filter((other) => other.y < line.y));
    rest = rest.filter((other) => other.y >= line.y);
    result.push(line);
  }
  addColumns(rest);
  return result;
}

function fits(lines: Placed[], gutter: number): boolean {
  const crossing = lines.filter((line) => line.x0 < gutter - 0.5 && line.x1 > gutter + 0.5).length;
  return crossing <= 0.2 * lines.length;
}
