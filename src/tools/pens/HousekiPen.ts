import { app } from "../../core/state";
import { sample } from "../../core/math";
import { HousekiEffect } from "../../effects";
import type { HousekiCut } from "../../effects/items/HousekiEffect";
import type { PenTool } from "../../types";

type Placed = { x: number; y: number; r: number; count: number; isMain: boolean };

const CUTS: HousekiCut[] = ["round", "round", "emerald", "pear"];

/** Sets gems side by side: big stones on the line, small ones in the gaps, never overlapping. */
export class HousekiPen implements PenTool {
  static readonly MAX_PLACED = 1500;

  private placed: Placed[] = [];

  clearStrokeState(): void {
    this.placed = [];
  }

  draw(x: number, y: number): void {
    // Without a stroke end (auto, turtle), or once gems fade away, free their places over time.
    if (!app.isDown || app.isFadeMode) {
      this.placed = this.placed.filter((gem) => {
        const age = app.count - gem.count;
        return age >= 0 && age < 120;
      });
    }

    const size = Math.max(3, app.penSize);
    const main = this.place(x, y, size * (0.42 + Math.random() * 0.3), size * 0.3, true);
    if (!main) {
      return;
    }

    // Trim the previous big stone only now that its neighbour is set; placed any
    // earlier, small stones would take the room the next big one needs.
    let previous: Placed | null = null;
    let nearest = size * 3;
    for (const gem of this.placed) {
      const distance = Math.hypot(gem.x - main.x, gem.y - main.y);
      if (gem !== main && gem.isMain && distance < nearest) {
        previous = gem;
        nearest = distance;
      }
    }
    if (previous) {
      for (let i = 0; i < 18; i += 1) {
        const angle = Math.random() * Math.PI * 2;
        const radius = size * (0.09 + Math.random() ** 2 * 0.2);
        const distance = previous.r + radius * 1.12;
        this.place(
          previous.x + Math.cos(angle) * distance,
          previous.y + Math.sin(angle) * distance,
          radius,
          size * 0.08,
          false,
        );
      }
    }
  }

  private place(gx: number, gy: number, wantedRadius: number, minRadius: number, isMain: boolean): Placed | null {
    let radius = wantedRadius;
    for (const gem of this.placed) {
      radius = Math.min(radius, (Math.hypot(gem.x - gx, gem.y - gy) - gem.r) * 0.97);
      if (radius < minRadius) {
        return null;
      }
    }

    const placed = { x: gx, y: gy, r: radius, count: app.count, isMain };
    this.placed.push(placed);
    if (this.placed.length > HousekiPen.MAX_PLACED) {
      this.placed.shift();
    }
    const selected = app.penCustomParams.houseki_pen?.cut as HousekiCut | "mix" | undefined;
    const cut = selected && selected !== "mix" ? selected : sample(CUTS);
    app.effects.push(new HousekiEffect(gx, gy, app.penColor, radius, cut));
    return placed;
  }
}
