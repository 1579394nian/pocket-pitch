// Keyboard and mouse, read as one input. The same moves work both ways: arrows or
// WASD to run, Space to shoot, X to pass, Shift to sprint; or hold the left mouse
// button and the player runs toward the cursor, left-click passes, right-click
// shoots. Enter or a click confirms on the title and full-time screens, P pauses.
export const ACTION_CONFIRM = 1;
export const ACTION_PAUSE = 2;
export const ACTION_PASS = 4;
export const ACTION_SHOOT = 8;

const KEYMAP = {
  ArrowUp: 'up', KeyW: 'up',
  ArrowDown: 'down', KeyS: 'down',
  ArrowLeft: 'left', KeyA: 'left',
  ArrowRight: 'right', KeyD: 'right',
};

export function createInput(canvas) {
  const keys = { up: false, down: false, left: false, right: false, sprint: false };
  const mouse = { x: 0, y: 0, down: false, downAt: 0, downX: 0, downY: 0, moved: false };
  let actions = 0;
  let confirmUsed = false;

  function press(action) {
    actions |= action;
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    const dir = KEYMAP[event.code];
    if (dir) {
      keys[dir] = true;
      event.preventDefault();
      return;
    }
    if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.sprint = true;
    else if (event.code === 'Space') {
      press(ACTION_SHOOT);
      event.preventDefault();
    } else if (event.code === 'KeyX' || event.code === 'KeyK') press(ACTION_PASS);
    else if (event.code === 'Enter') press(ACTION_CONFIRM);
    else if (event.code === 'KeyP' || event.code === 'Escape') press(ACTION_PAUSE);
  });

  window.addEventListener('keyup', (event) => {
    const dir = KEYMAP[event.code];
    if (dir) keys[dir] = false;
    else if (event.code === 'ShiftLeft' || event.code === 'ShiftRight') keys.sprint = false;
  });

  function canvasPoint(event) {
    const rect = canvas.getBoundingClientRect();
    return {
      x: ((event.clientX - rect.left) / rect.width) * canvas.width,
      y: ((event.clientY - rect.top) / rect.height) * canvas.height,
    };
  }

  canvas.addEventListener('mousedown', (event) => {
    const p = canvasPoint(event);
    mouse.x = p.x;
    mouse.y = p.y;
    if (event.button === 0) {
      mouse.down = true;
      mouse.downAt = performance.now();
      mouse.downX = p.x;
      mouse.downY = p.y;
      mouse.moved = false;
    } else if (event.button === 2) {
      press(ACTION_SHOOT);
    }
    event.preventDefault();
  });

  canvas.addEventListener('mousemove', (event) => {
    const p = canvasPoint(event);
    if (mouse.down && Math.hypot(p.x - mouse.downX, p.y - mouse.downY) > 6) mouse.moved = true;
    mouse.x = p.x;
    mouse.y = p.y;
  });

  canvas.addEventListener('mouseup', (event) => {
    if (event.button !== 0 || !mouse.down) return;
    mouse.down = false;
    // A quick click without dragging is a pass; a drag was steering.
    if (!mouse.moved && performance.now() - mouse.downAt < 250) press(ACTION_PASS);
  });

  canvas.addEventListener('contextmenu', (event) => event.preventDefault());

  // A click anywhere also confirms on the title / full-time screens; the game loop
  // only spends it there, so it never fires a stray pass on kickoff.
  canvas.addEventListener('click', () => {
    if (!confirmUsed) {
      press(ACTION_CONFIRM);
      confirmUsed = true;
      setTimeout(() => {
        confirmUsed = false;
      }, 50);
    }
  });

  window.addEventListener('blur', () => {
    keys.up = keys.down = keys.left = keys.right = keys.sprint = false;
    mouse.down = false;
  });

  return {
    /** The movement vector for this frame: keys, or toward the cursor while held. */
    moveVector(controlled) {
      let x = (keys.right ? 1 : 0) - (keys.left ? 1 : 0);
      let y = (keys.down ? 1 : 0) - (keys.up ? 1 : 0);
      if (x === 0 && y === 0 && mouse.down && controlled) {
        const dx = mouse.x - controlled.x;
        const dy = mouse.y - controlled.y;
        const len = Math.hypot(dx, dy);
        if (len > 8) {
          x = dx / len;
          y = dy / len;
        }
      }
      const len = Math.hypot(x, y);
      if (len > 1) {
        x /= len;
        y /= len;
      }
      return { x, y };
    },
    sprintHeld() {
      return keys.sprint;
    },
    mousePosition() {
      return { x: mouse.x, y: mouse.y };
    },
    takeActions() {
      const taken = actions;
      actions = 0;
      return taken;
    },
  };
}
