// Keyboard and mouse, both first-class: arrows/WASD drive, SPACE drifts,
// E fires the item; holding the left or right half of the screen steers.
export function createInput(canvas, hooks) {
  const input = {
    up: false, down: false, left: false, right: false,
    drift: false, itemPressed: false,
  };
  const keys = new Set();
  function sync() {
    input.up = keys.has('arrowup') || keys.has('w');
    input.down = keys.has('arrowdown') || keys.has('s');
    input.left = keys.has('arrowleft') || keys.has('a') || input.mouseLeft;
    input.right = keys.has('arrowright') || keys.has('d') || input.mouseRight;
    input.drift = keys.has(' ') || keys.has('shift');
  }
  window.addEventListener('keydown', (e) => {
    const k = e.key.toLowerCase();
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(k)) e.preventDefault();
    if (!e.repeat) {
      if (k === 'e' || k === 'x' || k === 'enter' && hooks.phase() === 'racing') input.itemPressed = true;
      if (k === 'enter') hooks.onConfirm();
      if (k === 'r') hooks.onRestart();
      if (k === 'p' || k === 'escape') hooks.onPause();
      if (k === 'm') hooks.onMute();
    }
    keys.add(k);
    sync();
  });
  window.addEventListener('keyup', (e) => {
    keys.delete(e.key.toLowerCase());
    sync();
  });
  function pointerZone(e) {
    const rect = canvas.getBoundingClientRect();
    const x = (e.clientX - rect.left) / rect.width;
    const y = (e.clientY - rect.top) / rect.height;
    return { x, y };
  }
  canvas.addEventListener('pointerdown', (e) => {
    hooks.onConfirm();
    const { x, y } = pointerZone(e);
    if (x > 0.74 && y < 0.24) { input.itemPressed = true; return; }
    if (x < 0.42) input.mouseLeft = true;
    else if (x > 0.58) input.mouseRight = true;
    else input.up = true;
    input.mouseGas = true;
    sync();
    if (input.mouseGas) input.up = true;
  });
  const release = () => {
    input.mouseLeft = false;
    input.mouseRight = false;
    input.mouseGas = false;
    sync();
  };
  canvas.addEventListener('pointerup', release);
  canvas.addEventListener('pointerleave', release);
  canvas.addEventListener('pointercancel', release);
  return input;
}
export function consumeItemPress(input) {
  const pressed = input.itemPressed;
  input.itemPressed = false;
  return pressed;
}
