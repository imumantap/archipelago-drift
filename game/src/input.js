// Keyboard and mouse, gathered into one controls object the world steps
// with. Keys: W/Up thrust, A/D or Left/Right turn, S/Down brake, E scan or
// dock, M chart, 1-6 station shop, Enter start/restart. Mouse: click sets a
// waypoint; clicking shop rows buys (handled through the same buy keys).

export function createInput(canvas) {
  const keys = new Set();
  const pressed = new Set();
  const mouse = { x: 0, y: 0, down: false, clicked: false };

  window.addEventListener('keydown', (event) => {
    const key = event.key.toLowerCase();
    if (!keys.has(key)) pressed.add(key);
    keys.add(key);
    if (['arrowup', 'arrowdown', 'arrowleft', 'arrowright', ' '].includes(key)) event.preventDefault();
  });
  window.addEventListener('keyup', (event) => keys.delete(event.key.toLowerCase()));
  canvas.addEventListener('mousemove', (event) => {
    const rect = canvas.getBoundingClientRect();
    mouse.x = event.clientX - rect.left;
    mouse.y = event.clientY - rect.top;
  });
  canvas.addEventListener('mousedown', () => { mouse.down = true; mouse.clicked = true; });
  window.addEventListener('mouseup', () => { mouse.down = false; });

  const held = (...names) => names.some((n) => keys.has(n));
  const tapped = (...names) => names.some((n) => pressed.has(n));

  return {
    mouse,
    /** Read this frame's controls and clear one-shot presses. */
    readControls() {
      const controls = {
        thrust: held('w', 'arrowup'),
        rotate: (held('a', 'arrowleft') ? -1 : 0) + (held('d', 'arrowright') ? 1 : 0),
        brake: held('s', 'arrowdown'),
        scanHeld: held('e'),
        dockPressed: tapped('e'),
        mapPressed: tapped('m'),
        startPressed: tapped('enter', ' '),
        buyKey: null,
      };
      const shopKeys = { 1: 'fuel', 2: 'repair', 3: 'tank', 4: 'hull', 5: 'scanner', 6: 'cargo' };
      for (const [digit, key] of Object.entries(shopKeys)) {
        if (pressed.has(digit)) controls.buyKey = key;
      }
      pressed.clear();
      return controls;
    },
    takeClick() {
      const was = mouse.clicked;
      mouse.clicked = false;
      return was;
    },
  };
}
