import type {CatName} from '../art-style';
import {createPurrSamples} from './purr';

/** Гучнасць мурчання. */
const PURR_LEVEL = 0.1;

export type Noise = 'clink' | 'thud' | 'bell' | 'smash' | 'crack' | 'chew' | 'zap' | 'cloth' | 'whoosh' | 'splash' | 'coo' | 'flap' | 'doorbell' | 'lap' | 'crunch' | 'scratch' | 'type' | 'chirp' | 'boom' | 'pop' | 'jingle' | 'toot' | 'zoom' | 'grunt' | 'hiss' | 'squeak' | 'yelp' | 'fire';

/** Мелодыя снежнага шара: па фразе за раз, частоты і доўгасці ў долях. */
const E5 = 659, G5 = 784, C5 = 523, D5 = 587, F5 = 698;
const TUNE: readonly (readonly (readonly [number, number])[])[] = [
  [[E5, 1], [E5, 1], [E5, 2], [E5, 1], [E5, 1], [E5, 2]], [[E5, 1], [G5, 1], [C5, 1.5], [D5, 0.5], [E5, 3]],
  [[F5, 1], [F5, 1], [F5, 1.5], [F5, 0.5], [F5, 1], [E5, 1], [E5, 1], [E5, 1]], [[E5, 1], [D5, 1], [D5, 1], [E5, 1], [D5, 2], [G5, 2]],
];

/** Гукі без файлаў: усё сінтэзуе Web Audio. Браўзер дазваляе гук толькі пасля першай клавішы ці кліку. */
export const createSounds = () => {
  let context: AudioContext | null = null;
  let isOn = true;
  const start = () => {
    if (!isOn) return null;
    context ??= new AudioContext();
    if (context.state === 'suspended') void context.resume();
    return context;
  };
  /** Гучнасць хутка вырастае і плаўна гасне. */
  const envelope = (audio: AudioContext, at: number, attack: number, length: number, level: number) => {
    const gain = audio.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(level, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + length);
    gain.connect(audio.destination);
    return gain;
  };
  const tone = (audio: AudioContext, frequency: number, length: number, level: number, type: OscillatorType = 'sine', drop = 1, delay = 0) => {
    const at = audio.currentTime + delay;
    const osc = audio.createOscillator();
    osc.type = type;
    osc.frequency.setValueAtTime(frequency, at);
    osc.frequency.exponentialRampToValueAtTime(frequency * drop, at + length);
    osc.connect(envelope(audio, at, Math.min(0.004 + delay * 0.1, 0.04), length, level));
    osc.start(at);
    osc.stop(at + length);
  };

  /** Шум праз фільтр: звон шкла, шыпенне ката. */
  const rustle = (audio: AudioContext, frequency: number, length: number, level: number, attack = 0.003, delay = 0) => {
    const at = audio.currentTime + delay;
    const source = audio.createBufferSource();
    source.buffer = audio.createBuffer(1, Math.ceil(audio.sampleRate * length), audio.sampleRate);
    const samples = source.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = frequency;
    filter.Q.value = 0.8;
    source.connect(filter).connect(envelope(audio, at, attack, length, level));
    source.start(at);
  };

  const createPurr = (audio: AudioContext) => {
    const samples = createPurrSamples(audio.sampleRate);
    const source = audio.createBufferSource();
    source.buffer = audio.createBuffer(1, samples.length, audio.sampleRate);
    source.buffer.copyToChannel(samples, 0);
    source.loop = true;
    const gain = audio.createGain();
    gain.gain.value = 0;
    source.connect(gain).connect(audio.destination);
    source.start();
    return gain;
  };
  let purring: GainNode | null = null;
  /** Вада з крана: ціхі роўны шум. */
  const createStream = (audio: AudioContext) => {
    const source = audio.createBufferSource();
    source.buffer = audio.createBuffer(1, audio.sampleRate * 3, audio.sampleRate);
    const samples = source.buffer.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;
    source.loop = true;
    const filter = audio.createBiquadFilter();
    filter.type = 'bandpass';
    filter.frequency.value = 1500;
    filter.Q.value = 0.5;
    const gain = audio.createGain();
    gain.gain.value = 0;
    source.connect(filter).connect(gain).connect(audio.destination);
    source.start();
    return gain;
  };
  let streaming: GainNode | null = null;
  let phrase = 0;

  return {
    toggle: () => (isOn = !isOn),
    /** Клікаць кожны кадр: пачынаецца і сціхае плаўна. */
    purr: (isPurring: boolean) => {
      if (!isPurring && !purring) return;
      const audio = isPurring ? start() : context;
      if (audio) purring ??= createPurr(audio);
      if (purring) purring.gain.setTargetAtTime(isPurring && isOn ? PURR_LEVEL : 0, purring.context.currentTime, 0.35);
    },
    /** Клікаць кожны кадр, як і мурчанне. */
    stream: (isRunning: boolean) => {
      if (!isRunning && !streaming) return;
      const audio = isRunning ? start() : context;
      if (audio) streaming ??= createStream(audio);
      if (streaming) streaming.gain.setTargetAtTime(isRunning && isOn ? 0.035 : 0, streaming.context.currentTime, 0.2);
    },
    /** Стук, звон посуду ці цацкі; force — сіла ўдару. */
    hit: (noise: Noise, force: number) => {
      const audio = start();
      if (!audio) return;
      const level = Math.min(0.22, 0.05 * force);
      const pitch = 0.92 + Math.random() * 0.16;
      if (noise === 'smash') {
        rustle(audio, 5200, 0.3, 0.22);
        for (let i = 0; i < 6; i++) tone(audio, 2300 + Math.random() * 4200, 0.12 + Math.random() * 0.4, 0.05);
      } else if (noise === 'crack') {
        rustle(audio, 1500, 0.12, 0.2);
        tone(audio, 240 * pitch, 0.1, 0.16, 'triangle', 0.5);
      } else if (noise === 'chew') {
        rustle(audio, 2600 * pitch, 0.07, 0.12);
        tone(audio, 330 * pitch, 0.05, 0.07, 'triangle', 0.6);
      } else if (noise === 'zap') {
        tone(audio, 118, 0.34, 0.12, 'sawtooth', 0.7);
        rustle(audio, 6200, 0.22, 0.18);
      } else if (noise === 'cloth') rustle(audio, 1900, 0.2, 0.09, 0.05);
      else if (noise === 'splash') {
        rustle(audio, 1100 * pitch, 0.3, 0.09 * force, 0.03);
        tone(audio, 420 * pitch, 0.13, 0.03 * force, 'sine', 1.7);
      } else if (noise === 'chirp') {
        const count = 2 + Math.floor(Math.random() * 3);
        for (let i = 0; i < count; i++) tone(audio, 3300 * pitch + (i % 2) * 500, 0.08, 0.03, 'sine', 1.35, i * 0.13);
      } else if (noise === 'boom') {
        tone(audio, 74 * pitch, 0.7, 0.07, 'sine', 0.5);
        rustle(audio, 420, 0.8, 0.05, 0.02);
        rustle(audio, 5200, 0.7, 0.012, 0.3, 0.25);
      } else if (noise === 'pop') {
        tone(audio, 520, 0.09, 0.2, 'triangle', 0.3);
        rustle(audio, 3600, 0.4, 0.16);
      } else if (noise === 'jingle') {
        let at = 0;
        for (const [f, beats] of TUNE[phrase]) {
          for (const [k, volume] of [[1, 0.05], [3, 0.012]]) tone(audio, f * k, 0.5, volume, 'sine', 1, at);
          at += beats * 0.2;
        }
        phrase = (phrase + 1) % TUNE.length;
      } else if (noise === 'toot') for (const [f, delay] of [[620, 0], [780, 0], [620, 0.26], [780, 0.26]]) tone(audio, f, 0.2, 0.03, 'square', 0.98, delay);
      else if (noise === 'zoom') tone(audio, 240 * pitch, 0.45, 0.06, 'sine', 3.2);
      else if (noise === 'grunt') {
        tone(audio, 112 * pitch, 0.2, 0.1, 'sawtooth', 0.75);
        tone(audio, 96 * pitch, 0.16, 0.09, 'sawtooth', 0.7, 0.2);
      } else if (noise === 'squeak') {
        tone(audio, 2300 * pitch, 0.07, 0.035 * force, 'sine', 1.4);
        tone(audio, 2700 * pitch, 0.09, 0.03 * force, 'sine', 0.8, 0.09);
      } else if (noise === 'yelp') {
        tone(audio, 330 * pitch, 0.2, 0.08, 'sawtooth', 2.3);
        tone(audio, 700 * pitch, 0.42, 0.06, 'sawtooth', 0.45, 0.2);
      } else if (noise === 'fire') {
        rustle(audio, 700, 0.8, 0.16, 0.08);
        rustle(audio, 2600, 0.5, 0.04, 0.05);
      } else if (noise === 'hiss') rustle(audio, 4200, 0.6, 0.16, 0.06);
      else if (noise === 'coo') for (const [f, delay] of [[330, 0], [390, 0.22], [350, 0.5]]) tone(audio, f * pitch, 0.24, 0.035, 'sine', 0.88, delay);
      else if (noise === 'flap') for (const delay of [0, 0.09, 0.18, 0.28, 0.39]) rustle(audio, 800 * pitch, 0.08, 0.08, 0.02, delay);
      else if (noise === 'doorbell') for (const [f, delay] of [[659, 0], [523, 0.45]]) tone(audio, f, 0.9, 0.09, 'sine', 1, delay);
      else if (noise === 'lap') rustle(audio, 1500 * pitch, 0.09, 0.035, 0.03);
      else if (noise === 'crunch') rustle(audio, 2300 * pitch, 0.1, 0.05, 0.02);
      else if (noise === 'scratch') rustle(audio, 2900 * pitch, 0.3, 0.05, 0.1);
      else if (noise === 'type') rustle(audio, 2400 * pitch, 0.04, 0.02, 0.008);
      else if (noise === 'whoosh') rustle(audio, 520, 1.1, 0.22, 0.3);
      else if (noise === 'thud') tone(audio, 170 * pitch, 0.16, level * 1.4, 'triangle', 0.45);
      else if (noise === 'clink') for (const f of [2100, 3370, 4900]) tone(audio, f * pitch, 0.28, level * 0.4);
      else for (const f of [1560, 2480, 3900]) tone(audio, f * pitch, 0.5, level * 0.3);
    },
    /** Злы кот шыпіць і б'е лапай. */
    hiss: () => {
      const audio = start();
      if (audio) rustle(audio, 4200, 0.55, 0.16, 0.06);
    },
    slap: () => {
      const audio = start();
      if (!audio) return;
      tone(audio, 210, 0.1, 0.25, 'triangle', 0.4);
      rustle(audio, 900, 0.09, 0.2);
    },
    /** «Мяў»: голас слізгае ўверх і ўніз, а рот адкрываецца і закрываецца. */
    meow: (cat: CatName) => {
      const audio = start();
      if (!audio) return;
      const at = audio.currentTime + 0.12;
      const base = cat === 'marusia' ? 560 : 430;
      const length = 0.75;
      const voice = audio.createOscillator();
      voice.type = 'sawtooth';
      voice.frequency.setValueAtTime(base * 0.85, at);
      voice.frequency.linearRampToValueAtTime(base * 1.35, at + length * 0.3);
      voice.frequency.linearRampToValueAtTime(base * 0.75, at + length);
      const gain = envelope(audio, at, 0.08, length, 0.2);
      for (const [closed, open, q] of [[500, 1250, 5], [1900, 2700, 7]]) {
        const mouth = audio.createBiquadFilter();
        mouth.type = 'bandpass';
        mouth.Q.value = q;
        mouth.frequency.setValueAtTime(closed, at);
        mouth.frequency.linearRampToValueAtTime(open, at + length * 0.35);
        mouth.frequency.linearRampToValueAtTime(closed * 0.9, at + length);
        voice.connect(mouth).connect(gain);
      }
      voice.start(at);
      voice.stop(at + length);
    },
  };
};
