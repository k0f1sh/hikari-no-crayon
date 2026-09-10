import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import vm from "node:vm";
import ts from "typescript";

async function loadModule(path, dependencies = {}) {
  const source = await readFile(new URL(path, import.meta.url), "utf8");
  const { outputText } = ts.transpileModule(source, {
    compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.CommonJS },
  });
  const exports = {};
  vm.runInNewContext(outputText, { exports, require: (name) => {
    assert.ok(name in dependencies, `Unexpected dependency: ${name}`);
    return dependencies[name];
  } });
  return exports;
}
const { pressureSizeScale, updatePressure, renderPressureScale } = await loadModule("../src/core/pressure.ts");

test("pressure curve is monotonic, bounded to ±20%, and flat in the middle", () => {
  assert.equal(pressureSizeScale(0), 0.8);
  assert.equal(pressureSizeScale(1), 1.2);
  for (const p of [0.43, 0.48, 0.5, 0.52, 0.57]) assert.equal(pressureSizeScale(p), 1);
  let previous = 0.8;
  for (let i = 0; i <= 100; i++) {
    const scale = pressureSizeScale(i / 100);
    assert.ok(scale >= previous && scale >= 0.8 && scale <= 1.2);
    previous = scale;
  }
});

test("small fluctuations remain unchanged even away from the middle", () => {
  let state = updatePressure(undefined, "pen", 0.8, 0);
  const initial = state.scale;
  for (let i = 1; i < 100; i++) {
    state = updatePressure(state, "pen", i % 2 ? 0.78 : 0.82, i * 8);
    assert.equal(state.scale, initial);
  }
});

test("large changes ease toward the target at the same rate across event frequencies", () => {
  const initial = updatePressure(undefined, "pen", 0.5, 0);
  const next = updatePressure(initial, "pen", 1, 16);
  assert.ok(next.scale > 1 && next.scale < 1.2);
  let frequent = initial;
  for (let t = 10; t <= 100; t += 10) frequent = updatePressure(frequent, "pen", 1, t);
  const sparse = updatePressure(initial, "pen", 1, 100);
  assert.ok(Math.abs(frequent.scale - sparse.scale) < 1e-10);
  const settled = updatePressure(frequent, "pen", 1, 1000);
  assert.equal(renderPressureScale(settled), 1.2);
});

test("non-pen input, missing samples, and new strokes have safe independent defaults", () => {
  const strong = updatePressure(undefined, "pen", 1, 0);
  for (const type of ["touch", "mouse", ""]) assert.equal(updatePressure(strong, type, 1, 10).scale, 1);
  for (const p of [0, NaN, undefined, -1, 2]) {
    assert.equal(updatePressure(undefined, "pen", p, 0).scale, 1);
    assert.equal(updatePressure(strong, "pen", p, 10).scale, strong.scale);
  }
  assert.equal(updatePressure(undefined, "pen", 0.5, 10).scale, 1);
  assert.equal(renderPressureScale(updatePressure(undefined, "pen", 0.001, 10)), 0.8);
});

test("drawing restores the selected size and animated children inherit their stroke's pressure", async () => {
  const app = { penSize: 40, effects: [] };
  const drawing = await loadModule("../src/core/pressureDraw.ts", { "./state": { app } });
  const { stepEffectsInPlace } = await loadModule("../src/core/effects.ts", { "./pressureDraw": drawing });
  const sizes = [];
  const child = { delFlg: false, move() { sizes.push(app.penSize); }, render() {} };
  drawing.withPressureSize(1.2, () => {
    assert.equal(app.penSize, 48);
    app.effects.push({ delFlg: true, move() { sizes.push(app.penSize); app.effects.push(child); }, render() {} });
  });
  assert.equal(app.penSize, 40);
  stepEffectsInPlace(app.effects);
  assert.equal(app.penSize, 40);
  assert.equal(app.effects.length, 1);
  stepEffectsInPlace(app.effects);
  assert.deepEqual(sizes, [48, 48]);
  assert.equal(app.penSize, 40);
  assert.throws(() => drawing.withPressureSize(0.8, () => { throw new Error("failed draw"); }));
  assert.equal(app.penSize, 40);
});
