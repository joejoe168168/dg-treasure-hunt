export const INPUT_ACTIONS = Object.freeze({
  move: 'move', interact: 'interact', cycle: 'cycle', pause: 'pause', cameraReset: 'cameraReset',
});

const KEY_ACTION = new Map([
  ['Enter', INPUT_ACTIONS.interact], ['NumpadEnter', INPUT_ACTIONS.interact],
  ['KeyE', INPUT_ACTIONS.interact], ['KeyT', INPUT_ACTIONS.interact],
  ['KeyQ', INPUT_ACTIONS.cycle], ['Escape', INPUT_ACTIONS.pause], ['KeyR', INPUT_ACTIONS.cameraReset],
]);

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

// Only opt in the quiz grid, shuttle buttons and station list. Other dialogs
// (including music and arcade games) keep their own keyboard semantics.
export function bindChoiceKeys(group, { grid = false } = {}) {
  group.addEventListener('keydown', event => {
    if (!isGameShortcut(event) || !/^(Arrow(Left|Right|Up|Down)|Home|End)$/.test(event.code)) return;
    const choices = [...group.querySelectorAll('button:enabled')];
    const index = choices.indexOf(event.target);
    if (index < 0) return;
    event.preventDefault();
    if (event.repeat) return;
    const size = choices.length;
    const columns = grid ? choices.filter(btn => btn.offsetTop === choices[0].offsetTop).length : 1;
    const offsets = { ArrowRight: 1, ArrowLeft: -1, ArrowDown: columns, ArrowUp: -columns };
    const next = event.code === 'Home' ? 0 : event.code === 'End' ? size - 1
      : (index + offsets[event.code] + size) % size;
    choices[next].focus();
  });
}

export class InputController {
  constructor({ onAction, canAction, playfield, eventWindow = window, eventDocument = document }) {
    this.keys = new Set();
    this.joy = { dx: 0, dy: 0, cx: 0, cy: 0, id: null, moved: false };
    this.onAction = onAction;
    this.canAction = canAction;

    eventWindow.addEventListener('keydown', event => {
      if (!isGameShortcut(event, { allowEscapeFromEditor: true })) return;
      if (MOVE_KEYS.has(event.code)) {
        if (!this.canAction(INPUT_ACTIONS.move)) return;
        if (!event.repeat && playfield && eventDocument.activeElement !== playfield) {
          playfield.focus({ preventScroll: true });
        }
        this.keys.add(event.code);
        event.preventDefault();
        return;
      }
      const enter = event.code === 'Enter' || event.code === 'NumpadEnter';
      const control = event.target?.closest?.('button, a[href], [role="button"], summary');
      if (enter && control) {
        // Preserve native controls, but don't let a held key answer the next
        // question or select a destination as a new dialog receives focus.
        if (event.repeat && control.closest('#hud, [role="dialog"]')) event.preventDefault();
        return;
      }
      const action = KEY_ACTION.get(event.code);
      if (action && this.canAction(action)) {
        event.preventDefault();
        if (!event.repeat) this.onAction(action, event.code);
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
