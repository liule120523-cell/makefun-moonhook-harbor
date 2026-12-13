// input.js — keyboard and mouse, translated into plain game intents.
// It owns no rules: it reports "the player pressed / released / clicked at
// (x, y) in logical 1440x800 coordinates" and main.js decides what that
// means for the current phase. Hold state is polled each frame for the
// charge-the-cast and reel-the-fish mechanics.

export function createInput(canvas, view, handlers) {
  const input = { hold: false, mouseX: view.w / 2, mouseY: view.h / 2, keys: new Set() };

  const toLogical = (event) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: (event.clientX - rect.left) / rect.width * view.w,
      y: (event.clientY - rect.top) / rect.height * view.h,
    };
  };

  canvas.addEventListener('mousemove', (event) => {
    const p = toLogical(event);
    input.mouseX = p.x; input.mouseY = p.y;
    handlers.onAim?.(p.x, p.y);
  });
  canvas.addEventListener('mousedown', (event) => {
    const p = toLogical(event);
    input.hold = true;
    handlers.onPress?.(p.x, p.y);
  });
  window.addEventListener('mouseup', () => {
    if (!input.hold) return;
    input.hold = false;
    handlers.onRelease?.();
  });
  canvas.addEventListener('touchstart', (event) => {
    event.preventDefault();
    const p = toLogical(event.touches[0]);
    input.mouseX = p.x; input.hold = true;
    handlers.onAim?.(p.x, p.y);
    handlers.onPress?.(p.x, p.y);
  }, { passive: false });
  canvas.addEventListener('touchend', (event) => {
    event.preventDefault();
    input.hold = false;
    handlers.onRelease?.();
  }, { passive: false });

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const key = event.key.toLowerCase();
    input.keys.add(key);
    if (key === ' ' || key.startsWith('arrow')) event.preventDefault();
    if (key === ' ') {
      input.hold = true;
      handlers.onPress?.(input.mouseX, input.mouseY);
    } else {
      handlers.onKey?.(key);
    }
  });
  window.addEventListener('keyup', (event) => {
    const key = event.key.toLowerCase();
    input.keys.delete(key);
    if (key === ' ') {
      input.hold = false;
      handlers.onRelease?.();
    }
  });
  return input;
}
