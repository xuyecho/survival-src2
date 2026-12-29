// input.js — raw keyboard and mouse capture. The bootstrap in main.js turns
// this state into game commands; this file only listens.

export function createInput(canvas) {
  const input = {
    keys: new Set(),
    presses: [],
    clicks: [],
    mouse: { x: 0, y: 0, down: false },
  };
  window.addEventListener('keydown', (e) => {
    if (!input.keys.has(e.code)) input.presses.push(e.code);
    input.keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) e.preventDefault();
  });
  window.addEventListener('keyup', (e) => input.keys.delete(e.code));
  window.addEventListener('blur', () => input.keys.clear());
  const toLocal = (e) => {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((e.clientX - rect.left) / rect.width) * canvas.width,
      y: ((e.clientY - rect.top) / rect.height) * canvas.height,
    };
  };
  canvas.addEventListener('mousemove', (e) => {
    const p = toLocal(e);
    input.mouse.x = p.x;
    input.mouse.y = p.y;
  });
  canvas.addEventListener('mousedown', (e) => {
    const p = toLocal(e);
    input.mouse.down = true;
    input.clicks.push({ x: p.x, y: p.y, button: e.button });
  });
  window.addEventListener('mouseup', () => {
    input.mouse.down = false;
  });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());
  return input;
}
