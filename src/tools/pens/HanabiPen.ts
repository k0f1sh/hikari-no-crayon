import { app } from "../../core/state";
import { HanabiEffect } from "../../effects";
import type { HanabiKind } from "../../effects/items/HanabiEffect";
import { sample } from "../../core/math";
import type { PenTool } from "../../types";
import { StrokeSpacer } from "./strokeSpacer";

const KINDS: HanabiKind[] = ["kiku", "botan", "yanagi", "senrin"];

export class HanabiPen implements PenTool {
  private spacer = new StrokeSpacer(40);

  clearStrokeState(): void {
    this.spacer.clear();
  }

  draw(x: number, y: number): void {
    const size = Math.max(2, app.penSize);
    if (!this.spacer.tryMark(x, y, size * 1.25)) {
      return;
    }
    const selected = app.penCustomParams.hanabi_pen?.kind as HanabiKind | "mix" | undefined;
    const kind = selected && selected !== "mix" ? selected : sample(KINDS);
    // Mix big and small shells, off the line, popping one after another.
    const scale = Math.random() < 0.35 ? 0.5 + Math.random() * 0.25 : 0.9 + Math.random() * 0.45;
    app.effects.push(
      new HanabiEffect(
        x + (Math.random() - 0.5) * size * 0.7,
        y + (Math.random() - 0.5) * size * 1.1,
        app.penColor,
        size * scale,
        kind,
        Math.floor(Math.random() * 9),
      ),
    );
  }
}
