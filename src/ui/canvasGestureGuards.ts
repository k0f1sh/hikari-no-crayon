/** Keep native tap gestures from competing with drawing on the canvas. */
export function bindCanvasGestureGuards(canvas: HTMLCanvasElement): void {
  const preventGesture = (event: Event) => {
    if (event.cancelable) {
      event.preventDefault();
    }
  };

  // touch-action alone does not cover every native tap recognizer on iPad.
  // Cancel from the first contact, before a second tap can form a gesture.
  // Drawing remains exclusively in the pointer handlers to avoid duplicate dots.
  for (const type of ["touchstart", "touchmove", "touchend", "dblclick"]) {
    canvas.addEventListener(type, preventGesture, { passive: false });
  }
  canvas.addEventListener("pointerdown", (event) => {
    if (event.button === 0) {
      preventGesture(event);
    }
  }, { passive: false });
}
