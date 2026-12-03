import { writeFile } from 'node:fs/promises';
import { Buffer } from 'node:buffer';
import { URL } from 'node:url';

// Original eight-bar instrumental loop. PCM needs no audio codec or third-party recording.
const sampleRate = 22050;
const beat = 60 / 72;
const duration = 32 * beat;
const samples = new Float32Array(Math.round(duration * sampleRate));
const chords = [
  [48, 55, 59, 62, 64], [45, 52, 55, 60, 64], [41, 53, 57, 60, 64], [43, 50, 55, 59, 62],
  [48, 55, 59, 62, 64], [40, 52, 55, 59, 62], [41, 53, 57, 60, 64], [43, 50, 55, 57, 62],
];

function note(pitch, start, length, gain, plucked) {
  const frequency = 440 * 2 ** ((pitch - 69) / 12);
  const offset = Math.round(start * beat * sampleRate);
  const frames = Math.round(length * beat * sampleRate);
  for (let index = 0; index < frames; index++) {
    const time = index / sampleRate;
    const tail = (frames - index) / sampleRate;
    const envelope = Math.min(1, time / (plucked ? .018 : .42), tail / (plucked ? .1 : .62));
    const phase = 2 * Math.PI * frequency * time;
    const tone = Math.sin(phase) + .19 * Math.sin(2 * phase) + .065 * Math.sin(3 * phase);
    samples[(offset + index) % samples.length] += gain * envelope * tone * (plucked ? Math.exp(-2.3 * time) : 1);
  }
}
chords.forEach((chord, bar) => {
  chord.forEach((pitch,index) => note(pitch, bar*4, 4.65, index ? .018 : .034, false));
  [2, 4, 3, 4].forEach((index, beatIndex) => note(chord[index] + 12, bar*4 + beatIndex + .35, 1.5, .042, true));
});

const wav = Buffer.alloc(44 + samples.length * 2);
wav.write('RIFF',0);
wav.writeUInt32LE(wav.length - 8,4);
wav.write('WAVEfmt ',8);
wav.writeUInt32LE(16,16);
wav.writeUInt16LE(1,20);
wav.writeUInt16LE(1,22);
wav.writeUInt32LE(sampleRate,24);
wav.writeUInt32LE(sampleRate * 2,28);
wav.writeUInt16LE(2,32);
wav.writeUInt16LE(16,34);
wav.write('data',36);
wav.writeUInt32LE(samples.length * 2,40);
samples.forEach((sample,index) => wav.writeInt16LE(Math.round(sample*32767),44 + index*2));
await writeFile(new URL('../public/media/store-ambience.wav',import.meta.url),wav);
