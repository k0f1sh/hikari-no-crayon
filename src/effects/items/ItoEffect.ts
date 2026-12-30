import { app, requireMainContext } from "../../core/state";
import { colorToString } from "../../core/color";
import type { Color, Effect, Point } from "../../types";

/**
 * A plucked thread. Every frame of its fading vibration stays on the canvas, so
 * the swing leaves a silky lens of fine lines around one bright resting thread.
 */
export class ItoEffect implements Effect {
  static readonly FRAMES = 26;

  from: Point;
  to: Point;
  mid: Point;
  normal: Point;
  swing: number;
  phase: number;
  lineWidth: number;
  silk: CanvasGradient;
  bright: CanvasGradient;
  age = 0;
  delFlg = false;

  constructor(from: Point, to: Point, fromColor: Color, toColor: Color, size: number) {
    const params = app.penCustomParams.ito_pen;
    const dx = to.x - from.x;
    const dy = to.y - from.y;
    const length = Math.hypot(dx, dy) || 1;
    this.from = { x: from.x, y: from.y };
    this.to = { x: to.x, y: to.y };
    // Threads sag slightly under their own weight.
    this.mid = { x: (from.x + to.x) / 2, y: (from.y + to.y) / 2 + length * 0.08 };
    this.normal = { x: -dy / length, y: dx / length };
    this.swing = Math.min(length, size * 2) * 0.42 * Number(params?.tremble ?? 1);
    this.phase = Math.random() * Math.PI * 2;
    this.lineWidth = Number(params?.line_width ?? 0.6) * Math.max(0.5, Math.min(2, size / 40));

    const c = requireMainContext();
    const makeGradient = (alpha: number): CanvasGradient => {
      const gradient = c.createLinearGradient(from.x, from.y, to.x, to.y);
      gradient.addColorStop(0, colorToString(fromColor, alpha));
      gradient.addColorStop(1, colorToString(toColor, alpha));
      return gradient;
    };
    this.silk = makeGradient(0.11);
    this.bright = makeGradient(0.7);
  }

  move(): void {
    this.age += 1;
    if (this.age >= ItoEffect.FRAMES) {
      this.delete();
    }
  }

  render(): void {
    const c = requireMainContext();
    const t = this.age / ItoEffect.FRAMES;
    const offset = this.delFlg ? 0 : Math.sin(this.phase + this.age * 0.55) * this.swing * (1 - t);
    c.strokeStyle = this.delFlg ? this.bright : this.silk;
    c.lineWidth = this.lineWidth * (this.delFlg ? 1.3 : 1);
    c.beginPath();
    c.moveTo(this.from.x, this.from.y);
    c.quadraticCurveTo(
      this.mid.x + this.normal.x * offset,
      this.mid.y + this.normal.y * offset,
      this.to.x,
      this.to.y,
    );
    c.stroke();
  }

  delete(): void {
    this.delFlg = true;
  }
}
