import { app } from "../../core/state";
import { leanHue } from "../../core/color";
import { drawGlow } from "../../core/draw";
import { ItoEffect } from "../../effects";
import type { Color, PenTool, Point } from "../../types";
import { StrokeSpacer } from "./strokeSpacer";

type Knot = Point & { color: Color };

/** Ties knots scattered along the stroke together with trembling threads of light. */
export class ItoPen implements PenTool {
  static readonly MAX_KNOTS = 1500;

  private knots: Knot[] = [];
  private spacer = new StrokeSpacer(30);

  clearStrokeState(): void {
    this.knots = [];
    this.spacer.clear();
  }

  draw(strokeX: number, strokeY: number): void {
    const size = Math.max(2, app.penSize);
    if (!this.spacer.tryMark(strokeX, strokeY, size * 0.42)) {
      return;
    }
    const params = app.penCustomParams.ito_pen;
    const reach = size * Number(params?.reach ?? 2.5);
    const threadCount = Math.round(Number(params?.threads ?? 4));

    const angle = Math.random() * Math.PI * 2;
    const spread = size * 0.7 * Math.sqrt(Math.random());
    const knot: Knot = {
      x: strokeX + Math.cos(angle) * spread,
      y: strokeY + Math.sin(angle) * spread,
      color: leanHue(app.penColor, (Math.random() - 0.5) * 0.5),
    };

    // Nearest knots only: the net stays readable however long you scribble.
    const near = this.knots
      .map((other) => ({ other, distance: Math.hypot(other.x - knot.x, other.y - knot.y) }))
      .filter(({ distance }) => distance > size * 0.12 && distance < reach)
      .sort((a, b) => a.distance - b.distance);
    const picked = near.slice(0, threadCount);
    // One long thread now and then crosses the net and gives it depth.
    if (near.length > threadCount && Math.random() < 0.4) {
      picked.push(near[near.length - 1]);
    }
    for (const { other } of picked) {
      app.effects.push(new ItoEffect(other, knot, other.color, knot.color, size));
    }

    const isDewdrop = Math.random() < 0.22;
    const bead = Math.max(1.2, size * (isDewdrop ? 0.11 : 0.045));
    drawGlow(knot.x, knot.y, bead * 2.6, knot.color, isDewdrop ? 0.5 : 0.35);
    drawGlow(knot.x, knot.y, bead, { r: 255, g: 255, b: 255 }, 0.8);

    this.knots.push(knot);
    if (this.knots.length > ItoPen.MAX_KNOTS) {
      this.knots.shift();
    }
  }
}
