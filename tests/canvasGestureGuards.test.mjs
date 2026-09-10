import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
import test from "node:test";
import ts from "typescript";

const source = await readFile(new URL("../src/ui/canvasGestureGuards.ts", import.meta.url), "utf8");
const { outputText } = ts.transpileModule(source, {
  compilerOptions: { target: ts.ScriptTarget.ES2020, module: ts.ModuleKind.ESNext },
});
const { bindCanvasGestureGuards } = await import(`data:text/javascript;base64,${Buffer.from(outputText).toString("base64")}`);

test("consecutive contacts cancel native gestures without suppressing drawing listeners", () => {
  const canvas = new EventTarget();
  bindCanvasGestureGuards(canvas);
  let dots = 0;
  canvas.addEventListener("pointerdown", () => { dots += 1; });
  for (let tap = 0; tap < 6; tap += 1) {
    const down = new Event("pointerdown", { cancelable: true });
    Object.assign(down, { button: 0, pointerType: "pen" });
    canvas.dispatchEvent(down);
    assert.equal(down.defaultPrevented, true);
    for (const type of ["touchstart", "touchmove", "touchend"]) {
      const event = new Event(type, { cancelable: true });
      canvas.dispatchEvent(event);
      assert.equal(event.defaultPrevented, true, type);
    }
    canvas.dispatchEvent(new Event("pointerup"));
    assert.equal(dots, tap + 1);
  }
  const doubleTap = new Event("dblclick", { cancelable: true });
  canvas.dispatchEvent(doubleTap);
  assert.equal(doubleTap.defaultPrevented, true);
  assert.equal(dots, 6);
});

test("UI taps and secondary buttons retain their default behavior", () => {
  const canvas = new EventTarget();
  const ui = new EventTarget();
  bindCanvasGestureGuards(canvas);
  const tap = new Event("touchstart", { cancelable: true });
  ui.dispatchEvent(tap);
  assert.equal(tap.defaultPrevented, false);
  const secondary = new Event("pointerdown", { cancelable: true });
  Object.assign(secondary, { button: 2 });
  canvas.dispatchEvent(secondary);
  assert.equal(secondary.defaultPrevented, false);
  const nonCancelable = new Event("touchend");
  canvas.dispatchEvent(nonCancelable);
  assert.equal(nonCancelable.defaultPrevented, false);
});
