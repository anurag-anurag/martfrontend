const note = (frequency, at, duration, level, wave = 'sine') => ({ frequency, at, duration, level, wave });

const tap = (at, pitch = 240) => [
  note(pitch, at, .048, .48, 'triangle'),
  note(pitch * 3.1, at, .022, .16),
];

const bell = (pitch, at, duration = .22) => [
  note(pitch, at, duration, .54),
  note(pitch * 2.01, at, duration * .52, .2),
  note(pitch * 2.76, at, duration * .25, .08),
];

const sounds = {
  information: [note(540, 0, .13, .48)],
  success: [note(587, 0, .14, .53, 'triangle'), note(784, .09, .20, .52)],
  warning: [note(435, 0, .13, .53, 'triangle'), note(392, .15, .17, .48, 'triangle')],
  error: [note(330, 0, .11, .54, 'triangle'), note(220, .11, .20, .56, 'triangle')],
  critical: [note(494, 0, .105, .58, 'triangle'), note(349, .13, .105, .56, 'triangle'), note(494, .26, .16, .58, 'triangle')],
  'product-added': [...tap(0, 190), note(620, .045, .10, .40)],
  'favourite-added': [...bell(740, 0, .14), ...bell(988, .075, .18)],
  'qr-created': [note(520, 0, .08, .39), note(780, .085, .09, .45), note(1040, .17, .12, .49)],
  'qr-scan': [note(1140, 0, .09, .62, 'triangle'), note(1710, 0, .052, .13)],
  'shopping-request': [...bell(659, 0), ...bell(523, .17)],
  payment: [...tap(0, 470), ...bell(1568, .03, .18), ...bell(1047, .13, .25)],
  'low-stock': [note(392, 0, .15, .40), note(392, .19, .13, .35)],
  'out-of-stock': [...tap(0, 210), note(266, .06, .13, .46, 'triangle'), note(186, .19, .16, .47, 'triangle')],
  billing: [...tap(0, 300), ...tap(.054, 360), note(698, .12, .21, .51)],
};

export function playFeedbackSound(context, profile, volume) {
  const sound = Object.hasOwn(sounds, profile) ? sounds[profile] : sounds.information;
  const master = Math.max(0, Math.min(100, volume)) * .0016;
  if (!master) return;

  const start = context.currentTime;
  for (const { frequency, at, duration, level, wave } of sound) {
    const begin = start + at;
    const end = begin + duration;
    const oscillator = context.createOscillator();
    const envelope = context.createGain();
    oscillator.type = wave;
    oscillator.frequency.value = frequency;
    envelope.gain.setValueAtTime(0.0001, begin);
    envelope.gain.exponentialRampToValueAtTime(Math.max(0.0001, master * level), begin + .006);
    envelope.gain.exponentialRampToValueAtTime(0.0001, end);
    oscillator.connect(envelope);
    envelope.connect(context.destination);
    oscillator.onended = () => {
      oscillator.disconnect();
      envelope.disconnect();
    };
    oscillator.start(begin);
    oscillator.stop(end);
  }
}
