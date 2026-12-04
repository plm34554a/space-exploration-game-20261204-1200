// STARFALL PROSPECT — input. Keyboard thrust/steering plus mouse
// waypoints, kept in one small state object the loop reads each frame.
// No game logic lives here, only what the player is pressing or clicking.
export function createInput(canvas) {
  const input = {
    keys: new Set(),
    // World-space point the player clicked, or null. The loop turns it
    // into a waypoint marker and a steering hint.
    clickPoint: null,
    // Edge-triggered actions survive a quick tap between frames.
    scanPressed: false,
    confirmPressed: false,
    // True while the pointer is over the canvas.
    pointerInside: false,
    pointer: { x: 0, y: 0 },
  };

  const KEYMAP = {
    KeyW: 'thrust', ArrowUp: 'thrust',
    KeyS: 'brake', ArrowDown: 'brake',
    KeyA: 'left', ArrowLeft: 'left',
    KeyD: 'right', ArrowRight: 'right',
    KeyE: 'scan', Space: 'scan',
    KeyP: 'pause', Escape: 'pause',
    KeyR: 'restart', Enter: 'confirm',
    KeyM: 'mute',
  };

  window.addEventListener('keydown', (event) => {
    const action = KEYMAP[event.code];
    if (!action) return;
    if (action === 'scan' && !input.keys.has('scan')) input.scanPressed = true;
    if (action === 'confirm' && !input.keys.has('confirm')) input.confirmPressed = true;
    input.keys.add(action);
    if (['thrust', 'brake', 'left', 'right', 'scan'].includes(action)) {
      event.preventDefault();
    }
  });
  window.addEventListener('keyup', (event) => {
    const action = KEYMAP[event.code];
    if (action) input.keys.delete(action);
  });
  window.addEventListener('blur', () => input.keys.clear());

  canvas.addEventListener('pointermove', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.pointer.x = event.clientX - rect.left;
    input.pointer.y = event.clientY - rect.top;
    input.pointerInside = true;
  });
  canvas.addEventListener('pointerleave', () => {
    input.pointerInside = false;
  });
  canvas.addEventListener('pointerdown', (event) => {
    const rect = canvas.getBoundingClientRect();
    input.clickPoint = {
      x: event.clientX - rect.left,
      y: event.clientY - rect.top,
    };
    // A click is also a scan request when it lands on a site; the loop
    // decides that from the world position.
    input.scanPressed = true;
  });

  input.isDown = (action) => input.keys.has(action);
  input.consumeScan = () => {
    const pressed = input.scanPressed;
    input.scanPressed = false;
    return pressed;
  };
  input.consumeConfirm = () => {
    const pressed = input.confirmPressed;
    input.confirmPressed = false;
    return pressed;
  };
  input.consumeClick = () => {
    const point = input.clickPoint;
    input.clickPoint = null;
    return point;
  };
  return input;
}
