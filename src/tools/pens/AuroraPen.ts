import { app } from "../../core/state";
import { AuroraEffect } from "../../effects";
import type { PenTool } from "../../types";

export class AuroraPen implements PenTool {
  draw(x: number, y: number): void {
    app.effects.push(new AuroraEffect(x, y, app.penColor));
  }
}
