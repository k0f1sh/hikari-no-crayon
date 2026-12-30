import { app, requireMainContext } from "../../core/state";
import { colorToString, leanHue, mixColor } from "../../core/color";
import { drawGlow } from "../../core/draw";
import type { Color, Effect, Point } from "../../types";

export type HousekiCut = "round" | "emerald" | "pear";

type Facet = { points: Point[]; color: Color; alpha: number };

const WHITE: Color = { r: 255, g: 255, b: 255 };

const polar = (angle: number, r: number): Point => ({ x: Math.cos(angle) * r, y: Math.sin(angle) * r });

const centroid = (points: Point[]): Point => ({
  x: points.reduce((sum, p) => sum + p.x, 0) / points.length,
  y: points.reduce((sum, p) => sum + p.y, 0) / points.length,
});

/** Brilliant cut seen from above, in a unit circle: pavilion, stars, kites, girdle. */
function brilliantFacets(sides: number): Point[][] {
  const step = (Math.PI * 2) / sides;
  const facets: Point[][] = [];
  for (let i = 0; i < sides; i += 1) {
    const a = i * step;
    const table = polar(a, 0.52);
    const nextTable = polar(a + step, 0.52);
    const waist = polar(a + step / 2, 0.76);
    const previousWaist = polar(a - step / 2, 0.76);
    const girdle = polar(a, 1);
    const half = polar(a + step / 2, 1);
    const center = { x: 0, y: 0 };
    const inner = polar(a + step / 2, 0.3);
    facets.push(
      [center, polar(a, 0.52), inner],
      [center, inner, nextTable],
      [table, nextTable, inner],
      [table, nextTable, waist],
      [table, previousWaist, girdle, waist],
      [waist, girdle, half],
      [waist, half, polar(a + step, 1)],
    );
  }
  return facets;
}

/** Step cut: nested rectangles with clipped corners. */
function emeraldFacets(): Point[][] {
  const ring = (s: number): Point[] => {
    const w = 0.7 * s;
    const h = 0.94 * s;
    const k = 0.24 * s;
    return [
      { x: -w + k, y: -h }, { x: w - k, y: -h }, { x: w, y: -h + k }, { x: w, y: h - k },
      { x: w - k, y: h }, { x: -w + k, y: h }, { x: -w, y: h - k }, { x: -w, y: -h + k },
    ];
  };
  const rings = [ring(1), ring(0.78), ring(0.55)];
  const facets: Point[][] = [];
  for (let level = 0; level < 2; level += 1) {
    for (let i = 0; i < 8; i += 1) {
      const j = (i + 1) % 8;
      facets.push([rings[level][i], rings[level][j], rings[level + 1][j], rings[level + 1][i]]);
    }
  }
  const table = rings[2];
  const top = { x: 0, y: -0.2 };
  const bottom = { x: 0, y: 0.2 };
  facets.push(
    [table[7], table[0], table[1], table[2], top],
    [table[2], table[3], bottom, top],
    [table[3], table[4], table[5], table[6], bottom],
    [table[6], table[7], top, bottom],
  );
  return facets;
}

function toPear(point: Point): Point {
  const rise = (1 - point.y) / 2;
  return { x: point.x * 0.84 * (1 - 0.72 * rise ** 1.5), y: point.y };
}

/** A cut stone that lights up facet by facet, from the lit side to the far side. */
export class HousekiEffect implements Effect {
  static readonly BUILD_FRAMES = 20;

  facets: Facet[];
  sparkle: Point | null;
  drawn = 0;
  age = 0;
  delFlg = false;

  constructor(public x: number, public y: number, public color: Color, public radius: number, cut: HousekiCut) {
    const params = app.penCustomParams.houseki_pen;
    const sides = Math.max(4, Math.round(Number(params?.sides ?? 8)));
    const tilt = cut === "round" ? Math.random() * Math.PI * 2 : (Math.random() - 0.5) * 1.6;
    const cos = Math.cos(tilt);
    const sin = Math.sin(tilt);

    // Tiny stones cannot show the full cut; fewer facets keep them crisp.
    const detail = radius < 9 ? Math.min(sides, 5) : sides;
    let shapes = cut === "emerald" ? emeraldFacets() : brilliantFacets(detail);
    if (cut === "pear") {
      shapes = shapes.map((shape) => shape.map(toPear));
    }

    const lift = 255 / Math.max(1, color.r, color.g, color.b);
    const vivid = { r: color.r * lift, g: color.g * lift, b: color.b * lift };
    const stone = leanHue(mixColor(color, vivid, 0.8), (Math.random() - 0.5) * 0.3);
    this.facets = shapes
      .map((shape) => {
        const points = shape.map((p) => ({
          x: (p.x * cos - p.y * sin) * radius,
          y: (p.x * sin + p.y * cos) * radius,
        }));
        const mid = centroid(points);
        const distance = Math.hypot(mid.x, mid.y) || 1;
        const facing = (-mid.x - mid.y * 1.3) / (distance * 1.64);
        // The pavilion under the table reflects light from the opposite side.
        const lit = distance < radius * 0.5 ? -facing : facing;
        const brightness = Math.max(0, Math.min(1, 0.4 + lit * 0.36 + (Math.random() - 0.5) * 0.5));
        // Only the brightest facets go white; the others split into nearby hues.
        const hue = leanHue(stone, (Math.random() - 0.5) * 0.7);
        return {
          points: points.map((p) => ({ x: p.x + x, y: p.y + y })),
          color: mixColor(hue, WHITE, Math.max(0, brightness - 0.68) * 2.2),
          alpha: Math.min(1, 0.2 + brightness ** 1.5 * 1.1),
          order: mid.x + mid.y,
        };
      })
      .sort((a, b) => a.order - b.order);

    const chance = Number(params?.sparkle ?? 30) / 100;
    const reach = cut === "pear" ? 0.35 : 0.55;
    this.sparkle = Math.random() < chance ? { x: x - radius * reach * 0.7, y: y - radius * reach } : null;
  }

  move(): void {
    this.age += 1;
    if (this.age >= HousekiEffect.BUILD_FRAMES) {
      this.delete();
    }
  }

  render(): void {
    if (this.age === 1) {
      drawGlow(this.x, this.y, this.radius * 1.7, this.color, 0.26);
    }
    const c = requireMainContext();
    const target = Math.ceil((this.facets.length * this.age) / HousekiEffect.BUILD_FRAMES);
    c.lineWidth = Math.max(0.25, this.radius / 70);
    for (; this.drawn < Math.min(target, this.facets.length); this.drawn += 1) {
      const { points, color, alpha } = this.facets[this.drawn];
      // Light runs off along each facet, so flat areas still look polished.
      const mid = centroid(points);
      const gradient = c.createLinearGradient(points[0].x, points[0].y, 2 * mid.x - points[0].x, 2 * mid.y - points[0].y);
      gradient.addColorStop(0, colorToString(color, alpha));
      gradient.addColorStop(1, colorToString(color, alpha * 0.45));
      c.fillStyle = gradient;
      c.strokeStyle = colorToString(mixColor(color, WHITE, 0.3), 0.16);
      c.beginPath();
      points.forEach((p, i) => (i === 0 ? c.moveTo(p.x, p.y) : c.lineTo(p.x, p.y)));
      c.closePath();
      c.fill();
      c.stroke();
    }
    if (this.delFlg && this.sparkle) {
      this.renderSparkle(c, this.sparkle);
    }
  }

  private renderSparkle(c: CanvasRenderingContext2D, { x, y }: Point): void {
    const long = this.radius * (0.6 + Math.random() * 0.4);
    const waist = long * 0.07;
    drawGlow(x, y, long * 0.6, mixColor(this.color, WHITE, 0.5), 0.45);
    c.fillStyle = colorToString(WHITE, 0.9);
    c.beginPath();
    for (let i = 0; i < 8; i += 1) {
      const p = polar((i * Math.PI) / 4 - Math.PI / 2, i % 2 === 1 ? waist : i % 4 === 0 ? long : long * 0.65);
      if (i === 0) {
        c.moveTo(x + p.x, y + p.y);
      } else {
        c.lineTo(x + p.x, y + p.y);
      }
    }
    c.closePath();
    c.fill();
  }

  delete(): void {
    this.delFlg = true;
  }
}
