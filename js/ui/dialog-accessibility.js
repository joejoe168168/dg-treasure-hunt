const FOCUSABLE = [
  'button:not([disabled])', 'input:not([disabled])', 'select:not([disabled])',
  'textarea:not([disabled])', 'a[href]', '[tabindex]:not([tabindex="-1"])',
].join(',');

export class DialogAccessibility {
  constructor(document, { allowInitialTextFocus = true, fallbackFocus = null } = {}) {
    this.document = document;
    this.allowInitialTextFocus = allowInitialTextFocus;
    this.fallbackFocus = fallbackFocus;
    this.activeDialog = null;
    this.previousFocus = null;
    this.dialogs = [...document.querySelectorAll('[role="dialog"]')];
    this.background = [...document.querySelectorAll('[data-dialog-background]')];
    this.onKeyDown = this.onKeyDown.bind(this);
    document.addEventListener('keydown', this.onKeyDown);
    this.observer = new MutationObserver(records => {
      const latestShown = [...records].reverse().find(({ target, oldValue }) =>
        oldValue?.split(/\s+/).includes('hidden') && !target.classList.contains('hidden'));
      this.sync(latestShown?.target);
    });
    this.dialogs.forEach(dialog => {
      // Programmatic focus only, for an empty dialog or a mobile dialog with a text field first.
      dialog.tabIndex = -1;
      this.observer.observe(dialog, { attributes: true, attributeOldValue: true, attributeFilter: ['class'] });
    });
    // These opted-in stages replace their controls without opening a new dialog.
    // Only watch direct children; score or timer text updates must never reset focus.
    this.stageObserver = new MutationObserver(records => {
      const dialog = this.activeDialog;
      if (!dialog || dialog.contains(this.document.activeElement)) return;
      const stage = records.find(({ target }) => dialog.contains(target))?.target;
      if (stage) this.scheduleInitialFocus(dialog, stage);
    });
    for (const stage of document.querySelectorAll('[data-dialog-refresh-focus]')) {
      this.stageObserver.observe(stage, { childList: true });
    }
    this.sync();
  }

  focusable(dialog = this.activeDialog) {
    if (!dialog) return [];
    return [...dialog.querySelectorAll(FOCUSABLE)].filter(element =>
      !element.closest('[inert], [aria-hidden="true"]') && element.getClientRects().length > 0 &&
      getComputedStyle(element).visibility === 'visible');
  }

  sync(preferred) {
    const visible = this.dialogs.filter(dialog => !dialog.classList.contains('hidden'));
    const next = preferred ?? (visible.includes(this.activeDialog) ? this.activeDialog : visible.at(-1)) ?? null;
    if (next === this.activeDialog) return;
    const previous = this.activeDialog;
    if (next && !previous) this.previousFocus = this.document.activeElement;
    this.activeDialog = next;
    for (const element of this.background) element.inert = Boolean(next);
    for (const dialog of this.dialogs) dialog.inert = Boolean(next) && dialog !== next;

    if (!next) {
      const saved = this.previousFocus;
      const target = saved && saved !== this.document.body && saved.getClientRects().length &&
        !saved.closest('[inert], [disabled]') ? saved : this.fallbackFocus;
      this.previousFocus = null;
      target?.focus({ preventScroll: true });
      return;
    }
    this.scheduleInitialFocus(next);
  }

  scheduleInitialFocus(dialog, stage = dialog.querySelector('[data-dialog-refresh-focus]')) {
    requestAnimationFrame(() => {
      if (this.activeDialog !== dialog || dialog.classList.contains('hidden') ||
          dialog.contains(this.document.activeElement)) return;
      const scrollPanel = stage?.closest('[data-dialog-scroll]');
      if (scrollPanel) scrollPanel.scrollTop = 0;
      const focusable = this.focusable(dialog);
      const first = focusable[0];
      const desktopPreferred = this.allowInitialTextFocus && dialog.querySelector('[data-desktop-initial-focus]');
      const primary = focusable.find(element => !element.hidden && element.matches('[data-arcade-start]'));
      const target = desktopPreferred || primary || (!this.allowInitialTextFocus &&
        first?.matches('input[type="text"], input[type="search"], textarea') ? dialog : first) || dialog;
      target.focus({ preventScroll: !scrollPanel });
    });
  }

  onKeyDown(event) {
    if (event.key !== 'Tab' || !this.activeDialog) return;
    const elements = this.focusable();
    if (!elements.length) { event.preventDefault(); return; }
    const first = elements[0], last = elements.at(-1);
    const current = this.document.activeElement;
    const outside = !elements.includes(current);
    if (event.shiftKey && (outside || current === first)) {
      event.preventDefault(); last.focus();
    } else if (!event.shiftKey && (outside || current === last)) {
      event.preventDefault(); first.focus();
    }
  }

  dispose() {
    this.observer.disconnect();
    this.stageObserver.disconnect();
    this.document.removeEventListener('keydown', this.onKeyDown);
    for (const element of [...this.background, ...this.dialogs]) element.inert = false;
  }
}
