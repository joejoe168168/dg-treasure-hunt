// Use the primary pointer for defaults, not the presence of an unused touchscreen.
export const IS_TOUCH = matchMedia('(pointer: coarse)').matches ||
  (!matchMedia('(pointer: fine)').matches && 'ontouchstart' in window);
