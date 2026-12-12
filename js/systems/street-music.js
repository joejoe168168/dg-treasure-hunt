// Original street music. One token per bar: bass degree, then eighth notes.
// 1–7 are degrees above the tonic, 8 is the octave, and a dot is a rest.
// Spare arrangements leave room for answers, footsteps and pickup cues.
const major = [0, 2, 4, 5, 7, 9, 11, 12];
const minor = [0, 2, 3, 5, 7, 8, 10, 12];

export const STREET_TUNES = [
  {
    name: 'Harbour Kites', tonic: 72, scale: major, stepMs: 302, wave: 'triangle', tail: .42,
    bars: [
      '1:3..5.6..', '6:8..6.5..', '4:6.5.3..2', '5:2.......',
      '1:3..5.6..', '3:7...5.3.', '2:4.3.2...', '5:5.....2.',
      '6:3..6..8.', '4:6...4.3.', '1:5..3..1.', '5:2.......',
      '4:6.5.4..3', '1:5...3...', '5:2..5..2.', '1:1.......',
    ],
  },
  {
    name: 'Lantern Lane', tonic: 65, scale: major, stepMs: 258, wave: 'sine', tail: .55,
    bars: [
      '1:5..3.1', '4:4..6..', '2:2.34..', '5:5.....',
      '3:3..5.7', '6:8..6..', '2:4.32..', '5:2.....',
      '4:6..8..', '1:5..3.2', '6:3..6.5', '2:4.....',
      '1:5..3.1', '4:6..4..', '5:2.35..', '1:1.....',
    ],
  },
  {
    name: 'Peak Windows', tonic: 62, scale: minor, stepMs: 334, wave: 'sine', tail: .72,
    bars: [
      '1:5...3..2', '6:1...3...', '3:7..5..3.', '7:4.......',
      '1:5....2.3', '4:6...4...', '7:2..4..2.', '3:3.......',
      '6:6...8..6', '7:7...4...', '3:5..7..5.', '5:2.......',
      '4:4...6...', '6:3..1..3.', '5:2....5..', '1:1.......',
    ],
  },
  {
    name: 'Market Hop', tonic: 67, scale: major, stepMs: 239, wave: 'triangle', tail: .29,
    bars: [
      '1:1.3..5.3', '2:.4.2..4.', '5:5..2.7..', '1:8...5...',
      '6:6.3..1.3', '4:.4.6..8.', '2:6..4.2..', '5:5.......',
      '3:3.5..7..', '6:.8.6..3.', '4:4..6.8..', '5:7...5...',
      '1:1.3..5.3', '4:.4.6..4.', '5:2..7.5..', '1:1.......',
    ],
  },
  {
    name: 'Rain on the Pier', tonic: 69, scale: minor, stepMs: 300, wave: 'triangle', tail: .6,
    bars: [
      '1:3...5.', '7:4..2..', '6:3.1..6', '5:5.....',
      '3:7...5.', '4:6..4..', '6:3.6..8', '7:7.....',
      '3:5...3.', '7:2..4..', '1:3.5..8', '4:6.....',
      '6:3...1.', '4:4..6..', '5:5.2...', '1:1.....',
    ],
  },
];

const hz = midi => 440 * 2 ** ((midi - 69) / 12);

// One pass through every tune before a fresh shuffle. Never repeat the last
// piece at a shuffle boundary, even with a constant RNG. The caller pulls one
// step at a time, so pausing or hiding the tab neither skips nor queues notes.
export function* streetMusic(random = Math.random) {
  let previous;
  for (;;) {
    const bag = [...STREET_TUNES];
    while (bag.length) {
      const choices = bag.filter(tune => tune !== previous);
      const tune = choices[Math.floor(random() * choices.length)];
      bag.splice(bag.indexOf(tune), 1);
      previous = tune;
      const { name, tonic, scale, bars, stepMs, wave, tail } = tune;
      const pitch = digit => tonic + scale[Number(digit) - 1];
      for (const [bar, pattern] of bars.entries()) {
        const [root, notes] = pattern.split(':');
        const bassPitch = pitch(root) - 12;
        for (let i = 0; i < notes.length; i++) {
          const end = bar === bars.length - 1 && i === notes.length - 1;
          yield {
            name, wave, tail, end, delay: stepMs + (end ? 520 : 0),
            melody: notes[i] === '.' ? 0 : hz(pitch(notes[i])),
            bass: i === 0 ? hz(bassPitch > 59 ? bassPitch - 12 : bassPitch) : 0,
            bassTail: Math.min(1.6, stepMs * (notes.length - 1) / 1000),
          };
        }
      }
    }
  }
}
