export const GAME_CONFIG = Object.freeze({
  totalQuestionsPerChest: 3,
  playerRadius: 0.52,
  playerSpeed: 9,
  cameraOffset: Object.freeze({ x: 0, y: 6.4, z: -14.6 }),
  interactionDistance: Object.freeze({
    chest: 5.2,
    npc: 4.5,
    dog: 4.2,
    cat: 4.2,
    mtr: 8.0,
    ferry: 10.5,
    bell: 6.2,
    gate: 4.8,
  }),
});

export const STORAGE_KEYS = Object.freeze({
  tutorial: 'dg-treasure-hunt-tutorial-v1',
  settings: 'dg-treasure-hunt-settings-v1',
  character: 'dg-treasure-hunt-character-v1',
});
