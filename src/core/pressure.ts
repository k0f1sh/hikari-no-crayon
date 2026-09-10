export interface PressureState {
  pressure: number;
  scale: number;
  time: number;
}

// A flat middle and eased shoulders keep ordinary pressure near the chosen size.
export function pressureSizeScale(pressure: number): number {
  const offset = Math.max(-0.5, Math.min(0.5, pressure - 0.5));
  const t = Math.max(0, (Math.abs(offset) - 0.08) / 0.42);
  return 1 + Math.sign(offset) * 0.2 * t * t * (3 - 2 * t);
}

export function updatePressure(
  previous: PressureState | undefined,
  pointerType: string,
  pressure: number,
  time: number,
): PressureState {
  if (pointerType !== "pen") {
    return { pressure: 0.5, scale: 1, time };
  }
  // Zero at initial contact can mean an unavailable sample, not minimum force.
  if (!Number.isFinite(pressure) || pressure <= 0 || pressure > 1) {
    return previous ? { ...previous, time } : { pressure: 0.5, scale: 1, time };
  }
  const accepted = previous && Math.abs(pressure - previous.pressure) < 0.03
    ? previous.pressure : pressure;
  const target = pressureSizeScale(accepted);
  const blend = previous ? 1 - Math.exp(-Math.max(0, time - previous.time) / 45) : 1;
  const scale = previous ? previous.scale + (target - previous.scale) * blend : target;
  return { pressure: accepted, scale, time };
}

// Limit brush-cache churn from tiny floating-point size changes (1% steps).
export function renderPressureScale(state: PressureState): number {
  return Math.round(state.scale * 100) / 100;
}
