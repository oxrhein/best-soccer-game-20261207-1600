// input.js — keyboard and mouse, read once per frame. The game never asks the
// browser for anything else: no pointer lock, no gamepad, no network.

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, clicked: false, rightClicked: false, down: false };

  function keyName(e) {
    return e.key.length === 1 ? e.key.toLowerCase() : e.key;
  }

  window.addEventListener('keydown', (e) => {
    const k = keyName(e);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', ' '].includes(e.key)) e.preventDefault();
    if (!keys.has(k)) pressed.add(k);
    keys.add(k);
  });
  window.addEventListener('keyup', (e) => keys.delete(keyName(e)));
  window.addEventListener('blur', () => { keys.clear(); pressed.clear(); });

  canvas.addEventListener('mousemove', (e) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = (e.clientX - rect.left) * (canvas.width / rect.width);
    mouse.y = (e.clientY - rect.top) * (canvas.height / rect.height);
  });
  canvas.addEventListener('mousedown', (e) => {
    mouse.down = true;
    if (e.button === 0) mouse.clicked = true;
    if (e.button === 2) mouse.rightClicked = true;
  });
  window.addEventListener('mouseup', () => { mouse.down = false; });
  canvas.addEventListener('contextmenu', (e) => e.preventDefault());

  return {
    /** Held keys, as a Set of lowercase names. */
    keys,
    mouse,
    /** True once for the frame a key went down; cleared by endFrame(). */
    wasPressed(name) { return pressed.has(name); },
    /** Movement vector from WASD or the arrow keys, normalised. */
    moveVector() {
      let x = 0;
      let y = 0;
      if (keys.has('a') || keys.has('ArrowLeft')) x -= 1;
      if (keys.has('d') || keys.has('ArrowRight')) x += 1;
      if (keys.has('w') || keys.has('ArrowUp')) y -= 1;
      if (keys.has('s') || keys.has('ArrowDown')) y += 1;
      if (x !== 0 && y !== 0) { x *= 0.7071; y *= 0.7071; }
      return { x, y };
    },
    sprinting() { return keys.has('Shift') || keys.has('shift'); },
    endFrame() {
      pressed.clear();
      mouse.clicked = false;
      mouse.rightClicked = false;
    },
  };
}
