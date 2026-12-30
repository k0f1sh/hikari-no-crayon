import { app, requireMainContext } from "../../core/state";
import { colorToString, leanHue, mixColor } from "../../core/color";
import { drawGlow } from "../../core/draw";
import type { Color, Effect } from "../../types";

export type HanabiKind = "kiku" | "botan" | "yanagi" | "senrin" | "mini";

type Spark = { x: number; y: number; px: number; py: number; vx: number; vy: number; core: boolean };

type KindStyle = {
  reach: number;
  gravity: number;
  frames: number;
  countRatio: number;
  trail: number;
  glitter: number;
  tip: number;
};

const STYLES: Record<HanabiKind, KindStyle> = {
  // Chrysanthemum: long, bright trails.
  kiku: { reach: 2, gravity: 1, frames: 46, countRatio: 1, trail: 1, glitter: 0.1, tip: 0.6 },
  // Peony: round beads of light around a second inner ring.
  botan: { reach: 1.7, gravity: 0.5, frames: 38, countRatio: 1.1, trail: 0.22, glitter: 0, tip: 1.5 },
  // Willow: slow glittering strands that hang down.
  yanagi: { reach: 1.45, gravity: 2.7, frames: 74, countRatio: 0.8, trail: 0.6, glitter: 0.5, tip: 0.35 },
  // Thousand blooms: every tip opens into a small flower.
  senrin: { reach: 1.7, gravity: 0.6, frames: 32, countRatio: 0.3, trail: 0.4, glitter: 0.05, tip: 0.5 },
  mini: { reach: 1.7, gravity: 0.6, frames: 20, countRatio: 0.35, trail: 0.9, glitter: 0, tip: 0.8 },
};

const WHITE: Color = { r: 255, g: 255, b: 255 };

export class HanabiEffect implements Effect {
  static readonly DRAG = 0.92;

  sparks: Spark[] = [];
  style: KindStyle;
  tipColor: Color;
  gravity: number;
  age = 0;
  maxAge: number;
  delFlg = false;

  constructor(
    public x: number,
    public y: number,
    public color: Color,
    public size: number,
    public kind: HanabiKind,
    public delay = 0,
  ) {
    const params = app.penCustomParams.hanabi_pen;
    this.style = STYLES[kind];
    this.tipColor = leanHue(color, Math.random() < 0.5 ? 0.5 : -0.5);
    this.gravity = size * 0.0016 * this.style.gravity * Number(params?.gravity ?? 1);
    this.maxAge = Math.round(this.style.frames * (0.9 + Math.random() * 0.2));

    const count = Math.max(5, Math.round(Number(params?.spark_count ?? 44) * this.style.countRatio));
    const fullSpeed = size * this.style.reach * (1 - HanabiEffect.DRAG);
    const spin = Math.random() * Math.PI * 2;
    for (let i = 0; i < count; i += 1) {
      const core = kind === "botan" && i % 3 === 0;
      // Even directions on a sphere, seen from the front, give a real shell its depth.
      const depth = 1 - (2 * (i + 0.5)) / count;
      const angle = spin + i * 2.399963;
      const flat = Math.sqrt(1 - depth * depth);
      const speed = fullSpeed * (core ? 0.45 : 1) * (0.93 + Math.random() * 0.14);
      this.sparks.push({
        x, y, px: x, py: y,
        vx: Math.cos(angle) * flat * speed,
        vy: Math.sin(angle) * flat * speed,
        core,
      });
    }
  }

  move(): void {
    if (this.delay > 0) {
      this.delay -= 1;
      return;
    }
    this.age += 1;
    for (const spark of this.sparks) {
      spark.px = spark.x;
      spark.py = spark.y;
      spark.x += spark.vx;
      spark.y += spark.vy;
      spark.vx *= HanabiEffect.DRAG;
      spark.vy = spark.vy * HanabiEffect.DRAG + this.gravity;
    }
    if (this.age >= this.maxAge) {
      this.delete();
    }
  }

  render(): void {
    if (this.age === 0) {
      return;
    }
    if (this.age === 1) {
      drawGlow(this.x, this.y, this.size * 1.3, this.color, 0.2);
    }

    const t = this.age / this.maxAge;
    const life = 1 - t;
    // White-hot at the start, then the shell color, then the neighbouring hue.
    const color = t < 0.25
      ? mixColor(mixColor(this.color, WHITE, 0.65), this.color, t / 0.25)
      : mixColor(this.color, this.tipColor, (t - 0.25) / 0.6);
    const width = Math.max(0.35, (this.size / 26) * (0.25 + life * 0.75));

    const c = requireMainContext();
    c.beginPath();
    for (const spark of this.sparks) {
      c.moveTo(spark.px, spark.py);
      c.lineTo(spark.x, spark.y);
    }
    const strength = this.style.trail * (0.12 + 0.68 * life);
    c.strokeStyle = colorToString(color, strength * 0.16);
    c.lineWidth = width * 4.5;
    c.stroke();
    c.strokeStyle = colorToString(color, strength);
    c.lineWidth = width;
    c.stroke();

    if (this.style.glitter > 0) {
      this.renderGlitter(c, color, life);
    }
    if (this.delFlg) {
      this.renderTips();
    }
  }

  private renderGlitter(c: CanvasRenderingContext2D, color: Color, life: number): void {
    const drift = this.size * 0.09;
    c.fillStyle = colorToString(mixColor(color, WHITE, 0.45), 0.25 + life * 0.55);
    for (const spark of this.sparks) {
      if (Math.random() < this.style.glitter) {
        const dot = Math.max(0.6, this.size / 42) * (0.5 + Math.random());
        c.fillRect(
          spark.x + (Math.random() - 0.5) * drift,
          spark.y + (Math.random() - 0.5) * drift,
          dot,
          dot,
        );
      }
    }
  }

  // Each tip leaves one still ember; nothing blinks.
  private renderTips(): void {
    const hot = mixColor(this.tipColor, WHITE, 0.75);
    for (const spark of this.sparks) {
      const radius = Math.max(1, (this.size / 11) * this.style.tip * (0.75 + Math.random() * 0.5));
      const color = spark.core ? this.color : this.tipColor;
      drawGlow(spark.x, spark.y, radius * 1.8, color, 0.6);
      drawGlow(spark.x, spark.y, radius * 0.6, hot, 0.9);
      if (this.kind === "senrin") {
        const child = new HanabiEffect(
          spark.x, spark.y, this.tipColor, this.size * 0.27, "mini", Math.floor(Math.random() * 10),
        );
        app.effects.push(child);
      }
    }
  }

  delete(): void {
    this.delFlg = true;
  }
}
