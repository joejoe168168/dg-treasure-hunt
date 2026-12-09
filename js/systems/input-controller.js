export const INPUT_ACTIONS = Object.freeze({
  move: 'move', interact: 'interact', pause: 'pause', cameraReset: 'cameraReset',
});

const MOVE_KEYS = new Set([
  'KeyW', 'KeyA', 'KeyS', 'KeyD', 'ArrowUp', 'ArrowLeft', 'ArrowDown', 'ArrowRight',
]);
const EDITOR = 'input, textarea, select, [contenteditable]:not([contenteditable="false"]), [role="textbox"], [role="slider"]';

export function isGameShortcut(event, { allowEscapeFromEditor = false } = {}) {
  if (event.defaultPrevented || event.isComposing || event.keyCode === 229 ||
      event.altKey || event.ctrlKey || event.metaKey) return false;
  const target = event.target;
  if (allowEscapeFromEditor && event.code === 'Escape') return true;
  return !target?.isContentEditable && !target?.closest?.(EDITOR);
}

export class InputController {
  constructor({ onAction, canAction, eventWindow = window, eventDocument = document }) {
    this.keys = new Set();
    this.joy = { dx: 0, dy: 0, cx: 0, cy: 0, id: null, moved: false };
    this.onAction = onAction;
    this.canAction = canAction;

    eventWindow.addEventListener('keydown', event => {
      if (!isGameShortcut(event, { allowEscapeFromEditor: true })) return;
      if (MOVE_KEYS.has(event.code)) {
        if (!this.canAction(INPUT_ACTIONS.move)) return;
        this.keys.add(event.code);
        event.preventDefault();
        return;
      }
      const action = event.code === 'KeyE' ? INPUT_ACTIONS.interact
        : event.code === 'Escape' ? INPUT_ACTIONS.pause
          : event.code === 'KeyR' ? INPUT_ACTIONS.cameraReset : null;
      if (action && this.canAction(action)) {
        event.preventDefault();
        if (!event.repeat) this.onAction(action);
      }
    });
    eventWindow.addEventListener('keyup', event => { this.keys.delete(event.code); });
    eventWindow.addEventListener('blur', () => this.clear());
    eventDocument.addEventListener('visibilitychange', () => { if (eventDocument.hidden) this.clear(); });
    eventDocument.addEventListener('focusin', event => {
      if (event.target?.isContentEditable || event.target?.closest?.(EDITOR)) this.keys.clear();
    });
  }

  bindJoystick({ zone, base, knob, onTap }) {
    this.joyElements = { zone, base, knob };

    zone.addEventListener('pointerdown', event => {
      const joy = this.joy;
      if (event.button !== 0 || joy.id !== null || !this.canAction(INPUT_ACTIONS.move)) return;
      event.preventDefault();
      const rect = zone.getBoundingClientRect();
      const radius = base.offsetWidth / 2;
      joy.id = event.pointerId;
      joy.cx = event.clientX;
      joy.cy = event.clientY;
      joy.moved = false;
      // The movement centre follows the thumb, but keep the visible circle within the screen edge.
      const left = Math.max(0, Math.min(event.clientX - rect.left - radius, rect.width - 2 * radius));
      const top = Math.max(0, Math.min(event.clientY - rect.top - radius, rect.height - 2 * radius));
      base.style.left = `${left}px`;
      base.style.top = `${top}px`;
      base.style.bottom = 'auto';
      zone.classList.add('is-moving');
      zone.setPointerCapture(event.pointerId);
    });

    zone.addEventListener('pointermove', event => {
      const joy = this.joy;
      if (event.pointerId !== joy.id) return;
      const dx = event.clientX - joy.cx;
      const dy = event.clientY - joy.cy;
      const length = Math.hypot(dx, dy);
      const deadZone = 9;
      const radius = base.offsetWidth * .33;
      if (length > deadZone) joy.moved = true;
      const strength = Math.min(1, Math.max(0, (length - deadZone) / Math.max(1, radius - deadZone)));
      joy.dx = length ? dx / length * strength : 0;
      joy.dy = length ? dy / length * strength : 0;
      knob.style.transform = `translate(calc(-50% + ${joy.dx * radius}px), calc(-50% + ${joy.dy * radius}px))`;
    });

    const finish = event => {
      const joy = this.joy;
      if (event.pointerId !== joy.id) return;
      const wasTap = event.type === 'pointerup' && !joy.moved &&
        Math.hypot(event.clientX - joy.cx, event.clientY - joy.cy) <= 9;
      this.resetJoystick();
      if (wasTap && this.canAction(INPUT_ACTIONS.interact)) onTap(event.clientX, event.clientY);
    };
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) zone.addEventListener(type, finish);
  }

  resetJoystick() {
    const { id } = this.joy;
    Object.assign(this.joy, { id: null, dx: 0, dy: 0, moved: false });
    if (!this.joyElements) return;
    const { zone, base, knob } = this.joyElements;
    if (id !== null && zone.hasPointerCapture(id)) zone.releasePointerCapture(id);
    zone.classList.remove('is-moving');
    base.style.left = base.style.top = base.style.bottom = knob.style.transform = '';
  }

  clear() {
    this.keys.clear();
    this.resetJoystick();
  }

  movement() {
    if (this.joy.id !== null) return { action: INPUT_ACTIONS.move, x: -this.joy.dx || 0, z: -this.joy.dy || 0 };
    const held = (...keys) => Number(keys.some(key => this.keys.has(key)));
    return {
      action: INPUT_ACTIONS.move,
      x: held('KeyA', 'ArrowLeft') - held('KeyD', 'ArrowRight'),
      z: held('KeyW', 'ArrowUp') - held('KeyS', 'ArrowDown'),
    };
  }
}
