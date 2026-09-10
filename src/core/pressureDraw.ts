import { app } from "./state";

export function withPressureSize(scale: number, draw: () => void): void {
  const baseSize = app.penSize;
  const effects = app.effects;
  const start = effects.length;
  app.penSize = baseSize * scale;
  try {
    draw();
  } finally {
    app.penSize = baseSize;
    // Animated pens keep the originating stroke's pressure, including children.
    if (scale !== 1) {
      for (let i = start; i < effects.length; i += 1) {
        effects[i].pressureSizeScale = scale;
      }
    }
  }
}
