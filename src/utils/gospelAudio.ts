export interface GospelSyllable {
  midi: number;
  vowel: 'a' | 'e' | 'i' | 'o' | 'u';
  text: string;
}

export interface GospelTrack {
  id: string;
  title: string;
  artist: string;
  tempoBpm: number;
  lyrics: string[];
  syllables: GospelSyllable[];
  chordsMidi: number[][];
}

// Formant frequencies [F1, F2, F3] modeling real sung Portuguese vowels
const VOWEL_FORMANTS: Record<'a' | 'e' | 'i' | 'o' | 'u', [number, number, number]> = {
  a: [730, 1120, 2450],
  e: [510, 1820, 2500],
  i: [290, 2240, 2850],
  o: [520, 860, 2350],
  u: [320, 820, 2250],
};

export const BUILTIN_GOSPEL_TRACKS: GospelTrack[] = [
  {
    id: 'porque-ele-vive',
    title: 'Porque Ele Vive (Coral Cantando)',
    artist: 'Cantores Gospel · Loja Linda Lajes',
    tempoBpm: 76,
    lyrics: [
      'Porque Ele vive, posso crer no amanhã,',
      'Porque Ele vive, temor não há,',
      'Mas eu bem sei, eu sei, que a minha vida,',
      'Está nas mãos do meu Jesus, que vivo está.',
    ],
    syllables: [
      { midi: 60, vowel: 'o', text: 'Por-' },
      { midi: 64, vowel: 'e', text: 'que E-' },
      { midi: 67, vowel: 'e', text: 'le ' },
      { midi: 69, vowel: 'i', text: 'vi-' },
      { midi: 67, vowel: 'e', text: 've, ' },
      { midi: 64, vowel: 'o', text: 'pos-' },
      { midi: 60, vowel: 'o', text: 'so ' },
      { midi: 62, vowel: 'e', text: 'crer ' },
      { midi: 65, vowel: 'o', text: 'no a-' },
      { midi: 69, vowel: 'a', text: 'ma-' },
      { midi: 67, vowel: 'a', text: 'nhã, ' },
      { midi: 64, vowel: 'o', text: 'Por-' },
      { midi: 62, vowel: 'e', text: 'que E-' },
      { midi: 60, vowel: 'e', text: 'le ' },
      { midi: 62, vowel: 'i', text: 'vi-' },
      { midi: 64, vowel: 'e', text: 've, ' },
      { midi: 67, vowel: 'e', text: 'te-' },
      { midi: 72, vowel: 'o', text: 'mor ' },
      { midi: 71, vowel: 'a', text: 'não ' },
      { midi: 69, vowel: 'a', text: 'há, ' },
      { midi: 67, vowel: 'a', text: 'Mas ' },
      { midi: 64, vowel: 'u', text: 'eu ' },
      { midi: 65, vowel: 'e', text: 'bem ' },
      { midi: 64, vowel: 'e', text: 'sei, ' },
      { midi: 62, vowel: 'i', text: 'mi-' },
      { midi: 64, vowel: 'a', text: 'nha ' },
      { midi: 65, vowel: 'i', text: 'vi-' },
      { midi: 64, vowel: 'a', text: 'da es-' },
      { midi: 62, vowel: 'a', text: 'tá ' },
      { midi: 60, vowel: 'u', text: 'em Je-' },
      { midi: 60, vowel: 'u', text: 'sus ' },
      { midi: 60, vowel: 'a', text: 'está!' },
    ],
    chordsMidi: [
      [48, 52, 55, 60],
      [48, 55, 60, 64],
      [53, 57, 60, 65],
      [53, 57, 60, 65],
      [48, 52, 55, 60],
      [45, 52, 57, 60],
      [50, 53, 57, 62],
      [43, 47, 50, 55],
    ],
  },
  {
    id: 'quao-grande',
    title: 'Quão Grande é o Meu Deus (Coral)',
    artist: 'Cantores Gospel · Loja Linda Lajes',
    tempoBpm: 72,
    lyrics: [
      'Quão grande é o meu Deus, cantarei quão grande é o meu Deus,',
      'E todos hão de ver, quão grande é o meu Deus.',
      'Com esplendor de um Rei, em majestade e luz,',
      'Faz a terra se alegrar, faz a terra se alegrar.',
    ],
    syllables: [
      { midi: 67, vowel: 'a', text: 'Quão ' },
      { midi: 67, vowel: 'a', text: 'gran-' },
      { midi: 69, vowel: 'e', text: 'de é o ' },
      { midi: 71, vowel: 'e', text: 'meu ' },
      { midi: 67, vowel: 'u', text: 'Deus, ' },
      { midi: 64, vowel: 'a', text: 'can-' },
      { midi: 67, vowel: 'a', text: 'ta-' },
      { midi: 69, vowel: 'e', text: 'rei ' },
      { midi: 67, vowel: 'a', text: 'quão ' },
      { midi: 64, vowel: 'a', text: 'gran-' },
      { midi: 62, vowel: 'e', text: 'de é o ' },
      { midi: 64, vowel: 'e', text: 'meu ' },
      { midi: 67, vowel: 'u', text: 'Deus, ' },
      { midi: 67, vowel: 'o', text: 'to-' },
      { midi: 64, vowel: 'o', text: 'dos ' },
      { midi: 62, vowel: 'e', text: 'hão de ver!' },
      { midi: 67, vowel: 'o', text: 'Com ' },
      { midi: 71, vowel: 'e', text: 'es-' },
      { midi: 74, vowel: 'o', text: 'plen-' },
      { midi: 72, vowel: 'o', text: 'dor ' },
      { midi: 71, vowel: 'e', text: 'de um ' },
      { midi: 69, vowel: 'e', text: 'Rei, ' },
      { midi: 67, vowel: 'a', text: 'ma-' },
      { midi: 69, vowel: 'e', text: 'jes-' },
      { midi: 71, vowel: 'a', text: 'ta-' },
      { midi: 69, vowel: 'e', text: 'de e ' },
      { midi: 67, vowel: 'u', text: 'luz, ' },
      { midi: 64, vowel: 'a', text: 'faz ' },
      { midi: 62, vowel: 'a', text: 'a ' },
      { midi: 67, vowel: 'e', text: 'ter-' },
      { midi: 67, vowel: 'a', text: 'ra a-' },
      { midi: 67, vowel: 'a', text: 'legrar!' },
    ],
    chordsMidi: [
      [43, 47, 50, 55],
      [43, 47, 50, 55],
      [40, 47, 52, 55],
      [40, 47, 52, 55],
      [48, 52, 55, 60],
      [48, 52, 55, 60],
      [50, 54, 57, 62],
      [43, 47, 50, 55],
    ],
  },
  {
    id: 'bencao-obra',
    title: 'Tua Graça Me Basta (Louvor)',
    artist: 'Cantores Gospel · Loja Linda Lajes',
    tempoBpm: 84,
    lyrics: [
      'Deus abençoa cada lar e cada construção,',
      'Firma a rocha sobre a fé com paz no coração.',
      'Tua graça me basta, Senhor, força no caminhar,',
      'Cantando louvores a Ti, vamos edificar!',
    ],
    syllables: [
      { midi: 65, vowel: 'e', text: 'Deus ' },
      { midi: 69, vowel: 'a', text: 'a-' },
      { midi: 72, vowel: 'e', text: 'ben-' },
      { midi: 70, vowel: 'o', text: 'ço-' },
      { midi: 69, vowel: 'a', text: 'a ' },
      { midi: 65, vowel: 'a', text: 'ca-' },
      { midi: 67, vowel: 'a', text: 'da ' },
      { midi: 65, vowel: 'a', text: 'lar, ' },
      { midi: 64, vowel: 'i', text: 'Fir-' },
      { midi: 67, vowel: 'a', text: 'ma ' },
      { midi: 72, vowel: 'o', text: 'ro-' },
      { midi: 70, vowel: 'a', text: 'cha ' },
      { midi: 69, vowel: 'e', text: 'na ' },
      { midi: 67, vowel: 'e', text: 'fé ' },
      { midi: 65, vowel: 'o', text: 'com ' },
      { midi: 67, vowel: 'a', text: 'paz, ' },
      { midi: 69, vowel: 'u', text: 'Tu-' },
      { midi: 70, vowel: 'a', text: 'a ' },
      { midi: 72, vowel: 'a', text: 'gra-' },
      { midi: 74, vowel: 'a', text: 'ça ' },
      { midi: 72, vowel: 'e', text: 'me ' },
      { midi: 70, vowel: 'a', text: 'bas-' },
      { midi: 69, vowel: 'a', text: 'ta, ' },
      { midi: 67, vowel: 'o', text: 'Se-' },
      { midi: 65, vowel: 'o', text: 'nhor, ' },
      { midi: 67, vowel: 'a', text: 'can-' },
      { midi: 69, vowel: 'a', text: 'tan-' },
      { midi: 67, vowel: 'o', text: 'do a ' },
      { midi: 65, vowel: 'i', text: 'Ti ' },
      { midi: 64, vowel: 'a', text: 'e-' },
      { midi: 65, vowel: 'i', text: 'di-' },
      { midi: 65, vowel: 'a', text: 'ficar!' },
    ],
    chordsMidi: [
      [41, 45, 48, 53],
      [48, 52, 55, 60],
      [50, 53, 57, 62],
      [46, 50, 53, 58],
      [41, 45, 48, 53],
      [48, 52, 55, 60],
      [46, 50, 53, 58],
      [41, 45, 48, 53],
    ],
  },
];

function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

export class GospelChoirEngine {
  private ctx: AudioContext | null = null;
  private masterGain: GainNode | null = null;
  private timerId: number | null = null;
  private step = 0;
  private isPlaying = false;
  private volume = 0.55;
  private trackIndex = 0;
  private onLyricStep?: (lyricIndex: number) => void;

  public setLyricCallback(cb: (lyricIndex: number) => void) {
    this.onLyricStep = cb;
  }

  public setVolume(v: number) {
    this.volume = Math.max(0, Math.min(1, v));
    if (this.masterGain && this.ctx) {
      this.masterGain.gain.setTargetAtTime(this.volume * 0.5, this.ctx.currentTime, 0.05);
    }
  }

  public setTrackIndex(idx: number) {
    this.trackIndex =
      ((idx % BUILTIN_GOSPEL_TRACKS.length) + BUILTIN_GOSPEL_TRACKS.length) %
      BUILTIN_GOSPEL_TRACKS.length;
    this.step = 0;
    if (this.onLyricStep) {
      this.onLyricStep(0);
    }
  }

  private ensureContext() {
    if (!this.ctx) {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      this.ctx = new AudioCtx();
      this.masterGain = this.ctx.createGain();
      this.masterGain.gain.value = this.volume * 0.5;
      this.masterGain.connect(this.ctx.destination);
    }
    if (this.ctx.state === 'suspended') {
      void this.ctx.resume();
    }
  }

  private playSungSyllable(
    freq: number,
    vowel: 'a' | 'e' | 'i' | 'o' | 'u',
    startTime: number,
    duration: number,
    gainLevel: number,
    vibratoRate: number
  ) {
    if (!this.ctx || !this.masterGain) return;
    const [f1, f2, f3] = VOWEL_FORMANTS[vowel];

    // Glottal pulse excitation (rich saw + soft pulse) with human pitch scoop-in
    const osc1 = this.ctx.createOscillator();
    const osc2 = this.ctx.createOscillator();
    osc1.type = 'sawtooth';
    osc2.type = 'sawtooth';
    osc1.frequency.setValueAtTime(freq * 0.985, startTime);
    osc1.frequency.exponentialRampToValueAtTime(freq, startTime + 0.09);
    osc2.frequency.setValueAtTime(freq * 1.004 * 0.985, startTime);
    osc2.frequency.exponentialRampToValueAtTime(freq * 1.004, startTime + 0.09);

    // Expressive singer vibrato
    const vibrato = this.ctx.createOscillator();
    const vibGain = this.ctx.createGain();
    vibrato.frequency.value = vibratoRate;
    vibGain.gain.setValueAtTime(0, startTime);
    vibGain.gain.linearRampToValueAtTime(freq * 0.011, startTime + 0.22);
    vibrato.connect(vibGain);
    vibGain.connect(osc1.frequency);
    vibGain.connect(osc2.frequency);

    // Parallel triple-formant vocal tract bank
    const filter1 = this.ctx.createBiquadFilter();
    filter1.type = 'bandpass';
    filter1.frequency.setValueAtTime(f1, startTime);
    filter1.Q.value = 5.0;

    const filter2 = this.ctx.createBiquadFilter();
    filter2.type = 'bandpass';
    filter2.frequency.setValueAtTime(f2, startTime);
    filter2.Q.value = 6.5;

    const filter3 = this.ctx.createBiquadFilter();
    filter3.type = 'bandpass';
    filter3.frequency.setValueAtTime(f3, startTime);
    filter3.Q.value = 7.5;

    // Soft vocal breath consonant onset
    const bufLen = Math.floor(this.ctx.sampleRate * 0.045);
    const noiseBuf = this.ctx.createBuffer(1, bufLen, this.ctx.sampleRate);
    const ch = noiseBuf.getChannelData(0);
    for (let i = 0; i < bufLen; i++) {
      ch[i] = (Math.random() * 2 - 1) * (1 - i / bufLen);
    }
    const breath = this.ctx.createBufferSource();
    breath.buffer = noiseBuf;
    const breathFilter = this.ctx.createBiquadFilter();
    breathFilter.type = 'bandpass';
    breathFilter.frequency.value = f2;
    breathFilter.Q.value = 2.0;
    const breathGain = this.ctx.createGain();
    breathGain.gain.value = gainLevel * 0.14;
    breath.connect(breathFilter);
    breathFilter.connect(breathGain);
    breathGain.connect(this.masterGain);

    const env = this.ctx.createGain();
    env.gain.setValueAtTime(0.0001, startTime);
    env.gain.linearRampToValueAtTime(gainLevel, startTime + 0.08);
    env.gain.setValueAtTime(gainLevel * 0.9, startTime + Math.max(0.14, duration - 0.1));
    env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

    osc1.connect(filter1);
    osc2.connect(filter2);
    osc1.connect(filter3);

    const g1 = this.ctx.createGain();
    const g2 = this.ctx.createGain();
    const g3 = this.ctx.createGain();
    g1.gain.value = 0.65;
    g2.gain.value = 0.45;
    g3.gain.value = 0.2;

    filter1.connect(g1);
    filter2.connect(g2);
    filter3.connect(g3);
    g1.connect(env);
    g2.connect(env);
    g3.connect(env);
    env.connect(this.masterGain);

    osc1.start(startTime);
    osc2.start(startTime);
    vibrato.start(startTime);
    breath.start(startTime);

    osc1.stop(startTime + duration + 0.05);
    osc2.stop(startTime + duration + 0.05);
    vibrato.stop(startTime + duration + 0.05);
  }

  private playGospelBandChord(midiNotes: number[], startTime: number, duration: number) {
    if (!this.ctx || !this.masterGain) return;
    midiNotes.forEach((m, idx) => {
      if (!this.ctx || !this.masterGain) return;
      const osc = this.ctx.createOscillator();
      osc.type = idx === 0 ? 'sine' : 'triangle';
      osc.frequency.setValueAtTime(midiToFreq(m), startTime);

      const filter = this.ctx.createBiquadFilter();
      filter.type = 'lowpass';
      filter.frequency.value = idx === 0 ? 450 : 1200;

      const env = this.ctx.createGain();
      const level = idx === 0 ? 0.16 : 0.065;
      env.gain.setValueAtTime(0.0001, startTime);
      env.gain.linearRampToValueAtTime(level, startTime + 0.06);
      env.gain.setValueAtTime(level * 0.8, startTime + duration - 0.12);
      env.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

      osc.connect(filter);
      filter.connect(env);
      env.connect(this.masterGain);

      osc.start(startTime);
      osc.stop(startTime + duration + 0.04);
    });
  }

  private playTambourineTick(startTime: number, accent: boolean) {
    if (!this.ctx || !this.masterGain) return;
    const len = Math.floor(this.ctx.sampleRate * 0.06);
    const buf = this.ctx.createBuffer(1, len, this.ctx.sampleRate);
    const data = buf.getChannelData(0);
    for (let i = 0; i < len; i++) {
      data[i] = (Math.random() * 2 - 1) * Math.pow(1 - i / len, 2);
    }
    const src = this.ctx.createBufferSource();
    src.buffer = buf;
    const hp = this.ctx.createBiquadFilter();
    hp.type = 'highpass';
    hp.frequency.value = 5800;
    const gain = this.ctx.createGain();
    gain.gain.value = accent ? 0.06 : 0.028;
    src.connect(hp);
    hp.connect(gain);
    gain.connect(this.masterGain);
    src.start(startTime);
  }

  private scheduleNextStep() {
    if (!this.isPlaying || !this.ctx) return;
    const track = BUILTIN_GOSPEL_TRACKS[this.trackIndex];
    const beatSec = 60 / track.tempoBpm;
    const noteIdx = this.step % track.syllables.length;
    const syl = track.syllables[noteIdx];
    const now = this.ctx.currentTime + 0.03;

    // 3-part Gospel Choir singing in harmony (Soprano lead + Alto + Tenor)
    this.playSungSyllable(midiToFreq(syl.midi), syl.vowel, now, beatSec * 0.94, 0.34, 5.4);
    this.playSungSyllable(midiToFreq(syl.midi - 4), syl.vowel, now, beatSec * 0.94, 0.18, 4.9);
    this.playSungSyllable(midiToFreq(syl.midi - 12), syl.vowel, now, beatSec * 0.94, 0.14, 4.6);

    // Gospel band chord + tambourine groove
    if (noteIdx % 4 === 0) {
      const chordIdx = Math.floor(noteIdx / 4) % track.chordsMidi.length;
      this.playGospelBandChord(track.chordsMidi[chordIdx], now, beatSec * 3.85);
    }
    this.playTambourineTick(now, noteIdx % 2 === 1);

    const lyricIndex = Math.floor(noteIdx / 8) % track.lyrics.length;
    if (this.onLyricStep) {
      this.onLyricStep(lyricIndex);
    }

    this.step += 1;
    this.timerId = window.setTimeout(() => this.scheduleNextStep(), beatSec * 1000);
  }

  public start() {
    if (this.isPlaying) return;
    this.ensureContext();
    this.isPlaying = true;
    this.scheduleNextStep();
  }

  public stop() {
    this.isPlaying = false;
    if (this.timerId !== null) {
      window.clearTimeout(this.timerId);
      this.timerId = null;
    }
  }
}
