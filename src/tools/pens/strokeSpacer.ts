import { app } from "../../core/state";

type Mark = { x: number; y: number; count: number };

/**
 * Thins out dense pointer samples for pens whose single stamp is already heavy.
 * Compares against every recent stamp (not just the last one) so symmetry copies,
 * which arrive interleaved, are spaced independently.
 */
export class StrokeSpacer {
  private marks: Mark[] = [];

  constructor(private readonly memoryFrames: number) {}

  tryMark(x: number, y: number, minDistance: number): boolean {
    this.marks = this.marks.filter((mark) => {
      const age = app.count - mark.count;
      return age >= 0 && age <= this.memoryFrames;
    });
    if (this.marks.some((mark) => Math.hypot(mark.x - x, mark.y - y) < minDistance)) {
      return false;
    }
    this.marks.push({ x, y, count: app.count });
    return true;
  }

  clear(): void {
    this.marks = [];
  }
}
