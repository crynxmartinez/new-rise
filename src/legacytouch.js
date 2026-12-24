// iOS 12 Safari exposes touch events, not Pointer Events.
export function legacyTouch(canvas) {
  if (window.PointerEvent) return;
  const active = new Set();
  let primary = null;
  for (const [touch, pointer] of [
    ["touchstart", "pointerdown"],
    ["touchmove", "pointermove"],
    ["touchend", "pointerup"],
    ["touchcancel", "pointercancel"],
  ]) {
    canvas.addEventListener(
      touch,
      (event) => {
        event.preventDefault(); // avoid viewport scroll and synthetic mouse clicks
        for (const finger of Array.from(event.changedTouches)) {
          if (touch === "touchstart") {
            if (!active.size) primary = finger.identifier;
            active.add(finger.identifier);
          }
          const released = touch === "touchend" || touch === "touchcancel";
          const signal = new MouseEvent(pointer, {
            bubbles: true,
            cancelable: true,
            clientX: finger.clientX,
            clientY: finger.clientY,
            button: 0,
            buttons: released ? 0 : 1,
          });
          Object.defineProperties(signal, {
            pointerId: { value: finger.identifier },
            pointerType: { value: "touch" },
            isPrimary: { value: primary === finger.identifier },
          });
          canvas.dispatchEvent(signal);
          if (released) active.delete(finger.identifier);
        }
        if (!active.size) primary = null;
      },
      { passive: false },
    );
  }
}
