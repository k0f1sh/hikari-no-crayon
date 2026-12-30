import { app, requireMainContext } from "../../core/state";
import { colorToString } from "../../core/color";
import type { Color, Effect } from "../../types";

type Ray = { offset: number; height: number; width: number; strength: number };

export class AuroraEffect implements Effect {
  static readonly RAY_COUNT = 2;
  static readonly MAX_AGE = 28;

  x: number;
  y: number;
  color: Color;
  topColor: Color;
  size: number;
  sway: number;
  phase: number;
  rays: Ray[] = [];
  age = 0;
  delFlg = false;

  constructor(x: number, y: number, color: Color) {
    const params = app.penCustomParams.aurora_pen;
    const heightRatio = Number(params?.height ?? 4);
    this.x = x;
    this.y = y;
    this.size = Math.max(2, app.penSize);
    this.sway = this.size * 0.5 * Number(params?.sway ?? 1);
    this.color = { ...color };
    // Lean toward the neighbouring hue so the curtain changes color as it rises.
    this.topColor = {
      r: color.r * 0.35 + color.g * 0.65,
      g: color.g * 0.35 + color.b * 0.65,
      b: color.b * 0.35 + color.r * 0.65,
    };
    // Spatially smooth phase: neighbouring rays sway together like cloth.
    this.phase = x / (this.size * 1.6) + app.count * 0.03;

    for (let i = 0; i < AuroraEffect.RAY_COUNT; i += 1) {
      this.rays.push({
        offset: (Math.random() - 0.5) * this.size * 0.5,
        height: this.size * heightRatio * (0.45 + Math.random() * 0.55),
        width: Math.max(0.6, this.size * (0.03 + Math.random() * 0.12)),
        strength: 0.5 + Math.random() * 0.5,
      });
    }
  }

  move(): void {
    this.age += 1;
    if (this.age >= AuroraEffect.MAX_AGE) {
      this.delete();
    }
  }

  render(): void {
    const c = requireMainContext();
    const life = Math.sin((this.age / AuroraEffect.MAX_AGE) * Math.PI);
    if (life <= 0) {
      return;
    }
    const swing = Math.sin(this.phase + this.age * 0.06) * this.sway;

    for (const ray of this.rays) {
      const bottomX = this.x + ray.offset + swing * 0.35;
      const topX = this.x + ray.offset + swing;
      const bottomY = this.y + Math.cos(this.phase) * this.size * 0.12;
      const topY = bottomY - ray.height;
      const alpha = 0.075 * life * ray.strength;
      const grad = c.createLinearGradient(0, bottomY, 0, topY);
      grad.addColorStop(0, colorToString(this.color, 0));
      grad.addColorStop(0.08, colorToString(this.color, alpha));
      grad.addColorStop(0.45, colorToString(this.topColor, alpha * 0.5));
      grad.addColorStop(1, colorToString(this.topColor, 0));
      c.strokeStyle = grad;
      c.lineWidth = ray.width;
      c.beginPath();
      c.moveTo(bottomX, bottomY);
      c.quadraticCurveTo(bottomX, (bottomY + topY) / 2, topX, topY);
      c.stroke();
    }
  }

  delete(): void {
    this.delFlg = true;
  }
}
