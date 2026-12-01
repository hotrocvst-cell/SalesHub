/**
 * Bộ tổng hợp Piano & Chuông Giáng Sinh tươi vui (Web Audio API - 100% Free-First)
 * Hai bản nhạc tiết tấu rộn ràng, âm sắc sáng ấm:
 *  1. We Wish You a Merry Christmas (C trưởng, 3/4 rộn ràng 138 BPM)
 *  2. Jingle Bells (C trưởng, 4/4 vui tươi 152 BPM)
 */

export interface PianoNoteEvent {
    notes: string[];      // Giai điệu + hợp âm đệm
    beats: number;        // Độ dài tính theo phách
    melodyCount?: number; // Số nốt đầu tiên là giai điệu
    staccato?: boolean;   // Ngắt nhẹ tạo độ nảy vui tươi
}

export type ChristmasInstrument = 'kalimba' | 'piano';

export interface ChristmasTrack {
    id: 'we_wish_you' | 'jingle_bells';
    title: string;
    bpm: number;
    events: PianoNoteEvent[];
}

const NOTE_FREQS: Record<string, number> = {
    C3: 130.81, D3: 146.83, E3: 164.81, F3: 174.61, 'F#3': 185.00,
    G3: 196.00, A3: 220.00, B3: 246.94,
    C4: 261.63, D4: 293.66, E4: 329.63, F4: 349.23, 'F#4': 369.99,
    G4: 392.00, A4: 440.00, B4: 493.88,
    C5: 523.25, 'C#5': 554.37, D5: 587.33, 'D#5': 622.25, E5: 659.25, F5: 698.46, 'F#5': 739.99,
    G5: 783.99, A5: 880.00, B5: 987.77,
    C6: 1046.50
};

// 1. We Wish You a Merry Christmas (Giọng C trưởng sáng, đệm điệu Waltz nảy vui)
const WE_WISH_YOU_EVENTS: PianoNoteEvent[] = [
    // We
    { notes: ['G4'], beats: 1, melodyCount: 1 },
    // wish you a mer-ry Christ-mas
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['C5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['B4'], beats: 0.5, melodyCount: 1 },
    { notes: ['A4', 'F3', 'C4', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['A4', 'C4', 'F4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['A4', 'C4', 'F4'], beats: 1, melodyCount: 1, staccato: true },
    // We wish you a mer-ry Christ-mas
    { notes: ['D5', 'D3', 'A3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'F#4', 'A4'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['D5', 'F#4', 'A4'], beats: 0.5, melodyCount: 1 },
    { notes: ['C5'], beats: 0.5, melodyCount: 1 },
    { notes: ['B4', 'G3', 'D4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['G4', 'B3', 'D4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['G4', 'B3', 'D4'], beats: 1, melodyCount: 1, staccato: true },
    // We wish you a mer-ry Christ-mas
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['C5', 'A3', 'E4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['A4', 'E4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['G4'], beats: 0.5, melodyCount: 1 },
    // And a hap-py New Year!
    { notes: ['A4', 'F3', 'C4', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'G3', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['B4', 'G3', 'D4', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 2, melodyCount: 1 },
    // Good ti-dings we bring...
    { notes: ['G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['C5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['B4', 'G3', 'D4', 'G4'], beats: 2, melodyCount: 1 },
    { notes: ['B4', 'D4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'A3', 'E4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['B4', 'E4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['A4', 'E4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['G4', 'G3', 'D4', 'G4'], beats: 2, melodyCount: 1 },
    // Good ti-dings for Christ-mas and a hap-py New Year!
    { notes: ['D5'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['G5', 'G3', 'D4', 'B4'], beats: 1, melodyCount: 1 },
    { notes: ['G4', 'B3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['A4', 'F3', 'C4', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'G3', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['B4', 'G3', 'D4', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4', 'C6'], beats: 3, melodyCount: 1 }
];

// 2. Jingle Bells (Quãng tám cao sáng rực rỡ, 4/4 rộn ràng 152 BPM)
const JINGLE_BELLS_EVENTS: PianoNoteEvent[] = [
    // Jin-gle bells, jin-gle bells
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1 },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1 },
    // Jin-gle all the way!
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['G5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1 },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'C4', 'E4', 'G4'], beats: 3, melodyCount: 1 },
    { notes: ['G4', 'B4'], beats: 1, melodyCount: 0, staccato: true },
    // Oh what fun it is to ride
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['F5', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1.5, melodyCount: 1 },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['F5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    // In a one-horse o-pen sleigh!
    { notes: ['E5', 'D3', 'A3', 'F#4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'A3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'F#4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'D4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'G3', 'B3', 'D4'], beats: 2, melodyCount: 1 },
    { notes: ['G5', 'G3', 'B3', 'F4'], beats: 2, melodyCount: 1 },
    // Jin-gle bells, jin-gle bells
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1 },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1 },
    // Jin-gle all the way!
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['G5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1 },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'C4', 'E4', 'G4'], beats: 3, melodyCount: 1 },
    { notes: ['G4', 'B4'], beats: 1, melodyCount: 0, staccato: true },
    // Oh what fun it is to ride
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['F5', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1.5, melodyCount: 1 },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['F5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    // In a one-horse o-pen sleigh!
    { notes: ['G5', 'G3', 'B3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['G5', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['F5', 'G3', 'D4', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'G3', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4', 'C6'], beats: 4, melodyCount: 1 }
];

export const CHRISTMAS_PIANO_TRACKS: ChristmasTrack[] = [
    {
        id: 'we_wish_you',
        title: 'We Wish You a Merry Christmas',
        bpm: 138,
        events: WE_WISH_YOU_EVENTS
    },
    {
        id: 'jingle_bells',
        title: 'Jingle Bells',
        bpm: 152,
        events: JINGLE_BELLS_EVENTS
    }
];

class ChristmasPianoPlayer {
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private isPlayingState = false;
    private currentTrackIndex = 0;
    private eventIndex = 0;
    private nextNoteTime = 0;
    private timerId: number | null = null;
    private volume = 0.5;
    private instrument: ChristmasInstrument = 'kalimba';
    private onTrackChangeCb?: (trackIndex: number) => void;

    private ensureContext(): AudioContext | null {
        if (typeof window === 'undefined') return null;
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!AudioCtx) return null;
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.volume;
            this.masterGain.connect(this.ctx.destination);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        return this.ctx;
    }

    private playKalimbaNote(freq: number, startTime: number, durationSec: number, isMelody: boolean, staccato = false) {
        if (!this.ctx || !this.masterGain) return;

        const now = Math.max(startTime, this.ctx.currentTime);
        const ringDur = staccato ? Math.min(durationSec * 0.75, 0.35) : Math.max(durationSec, 0.75);

        // Bộ lọc cộng hưởng hộp gỗ ấm áp của Kalimba
        const bodyFilter = this.ctx.createBiquadFilter();
        bodyFilter.type = 'lowpass';
        bodyFilter.frequency.setValueAtTime(isMelody ? 2400 : 1400, now);
        bodyFilter.Q.setValueAtTime(1.8, now);

        // 1. Âm cơ bản tròn ấm (sine) - đặc trưng thanh thép rung trên hộp gỗ Kalimba
        const mainOsc = this.ctx.createOscillator();
        mainOsc.type = 'sine';
        mainOsc.frequency.setValueAtTime(freq, now);

        const mainGain = this.ctx.createGain();
        const peak = isMelody ? 0.32 : 0.12;
        mainGain.gain.setValueAtTime(0.0001, now);
        mainGain.gain.linearRampToValueAtTime(peak, now + 0.004);
        mainGain.gain.exponentialRampToValueAtTime(peak * 0.42, now + Math.min(0.22, ringDur * 0.35));
        mainGain.gain.exponentialRampToValueAtTime(0.0001, now + ringDur + 0.35);

        // 2. Tiếng gảy thanh kim loại ngắn (pluck transient ~45ms) tạo chất Kalimba đặc trưng
        const pluckOsc = this.ctx.createOscillator();
        pluckOsc.type = 'triangle';
        pluckOsc.frequency.setValueAtTime(freq * 2.75, now);

        const pluckGain = this.ctx.createGain();
        pluckGain.gain.setValueAtTime(0.0001, now);
        pluckGain.gain.linearRampToValueAtTime(isMelody ? 0.14 : 0.04, now + 0.002);
        pluckGain.gain.exponentialRampToValueAtTime(0.0001, now + 0.055);

        // 3. Bồi âm quãng tám nhẹ tạo độ ngân long lanh
        const chimeOsc = this.ctx.createOscillator();
        chimeOsc.type = 'sine';
        chimeOsc.frequency.setValueAtTime(freq * 2, now);

        const chimeGain = this.ctx.createGain();
        chimeGain.gain.setValueAtTime(0.0001, now);
        chimeGain.gain.linearRampToValueAtTime(isMelody ? 0.075 : 0.025, now + 0.005);
        chimeGain.gain.exponentialRampToValueAtTime(0.0001, now + Math.min(0.32, ringDur * 0.5));

        mainOsc.connect(mainGain);
        mainGain.connect(bodyFilter);
        pluckOsc.connect(pluckGain);
        pluckGain.connect(bodyFilter);
        chimeOsc.connect(chimeGain);
        chimeGain.connect(bodyFilter);
        bodyFilter.connect(this.masterGain);

        const stopTime = now + ringDur + 0.4;
        mainOsc.start(now);
        pluckOsc.start(now);
        chimeOsc.start(now);
        mainOsc.stop(stopTime);
        pluckOsc.stop(now + 0.07);
        chimeOsc.stop(stopTime);
    }

    private playPianoNote(freq: number, startTime: number, durationSec: number, isMelody: boolean, staccato = false) {
        if (!this.ctx || !this.masterGain) return;

        const now = Math.max(startTime, this.ctx.currentTime);
        const effectiveDur = staccato ? Math.min(durationSec * 0.65, 0.28) : durationSec;

        const noteGain = this.ctx.createGain();
        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(isMelody ? 4200 : 1900, now);
        filter.frequency.exponentialRampToValueAtTime(isMelody ? 1400 : 680, now + Math.max(0.2, effectiveDur));

        // 1. Fundamental (sáng rõ)
        const osc1 = this.ctx.createOscillator();
        osc1.type = 'triangle';
        osc1.frequency.setValueAtTime(freq, now);

        // 2. 2nd harmonic (độ vang piano sáng)
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, now);
        const osc2Gain = this.ctx.createGain();
        osc2Gain.gain.setValueAtTime(isMelody ? 0.30 : 0.16, now);

        // 3. 3rd harmonic nhẹ (ánh chuông Noel vui tươi cho nốt giai điệu)
        const osc3 = this.ctx.createOscillator();
        osc3.type = 'sine';
        osc3.frequency.setValueAtTime(freq * 3, now);
        const osc3Gain = this.ctx.createGain();
        osc3Gain.gain.setValueAtTime(isMelody ? 0.08 : 0.02, now);

        const peak = isMelody ? 0.25 : 0.11;
        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.linearRampToValueAtTime(peak, now + 0.01);
        noteGain.gain.exponentialRampToValueAtTime(peak * 0.4, now + Math.min(0.22, effectiveDur * 0.45));
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + effectiveDur + 0.25);

        osc1.connect(filter);
        osc2.connect(osc2Gain);
        osc2Gain.connect(filter);
        osc3.connect(osc3Gain);
        osc3Gain.connect(filter);
        filter.connect(noteGain);
        noteGain.connect(this.masterGain);

        const stopTime = now + effectiveDur + 0.3;
        osc1.start(now);
        osc2.start(now);
        osc3.start(now);
        osc1.stop(stopTime);
        osc2.stop(stopTime);
        osc3.stop(stopTime);
    }

    private scheduleTick = () => {
        if (!this.isPlayingState || !this.ctx) return;

        const lookaheadSec = 0.18;
        while (this.nextNoteTime < this.ctx.currentTime + lookaheadSec) {
            const track = CHRISTMAS_PIANO_TRACKS[this.currentTrackIndex];
            if (this.eventIndex >= track.events.length) {
                this.eventIndex = 0;
                this.currentTrackIndex = (this.currentTrackIndex + 1) % CHRISTMAS_PIANO_TRACKS.length;
                this.nextNoteTime += 0.35;
                this.onTrackChangeCb?.(this.currentTrackIndex);
                continue;
            }

            const evt = track.events[this.eventIndex];
            const secPerBeat = 60 / track.bpm;
            const durationSec = evt.beats * secPerBeat;
            const melodyCount = evt.melodyCount ?? 1;

            evt.notes.forEach((noteName, idx) => {
                const freq = NOTE_FREQS[noteName];
                if (freq) {
                    if (this.instrument === 'kalimba') {
                        this.playKalimbaNote(freq, this.nextNoteTime, durationSec, idx < melodyCount, Boolean(evt.staccato));
                    } else {
                        this.playPianoNote(freq, this.nextNoteTime, durationSec, idx < melodyCount, Boolean(evt.staccato));
                    }
                }
            });

            this.nextNoteTime += durationSec;
            this.eventIndex += 1;
        }
    };

    public play(trackIndex?: number) {
        const ctx = this.ensureContext();
        if (!ctx) return;

        if (typeof trackIndex === 'number' && trackIndex >= 0 && trackIndex < CHRISTMAS_PIANO_TRACKS.length) {
            this.currentTrackIndex = trackIndex;
            this.eventIndex = 0;
            this.onTrackChangeCb?.(this.currentTrackIndex);
        }

        if (this.isPlayingState) return;
        this.isPlayingState = true;
        this.nextNoteTime = ctx.currentTime + 0.05;

        if (this.timerId !== null) {
            window.clearInterval(this.timerId);
        }
        this.timerId = window.setInterval(this.scheduleTick, 60);
        this.scheduleTick();
    }

    public pause() {
        this.isPlayingState = false;
        if (this.timerId !== null) {
            window.clearInterval(this.timerId);
            this.timerId = null;
        }
    }

    public selectTrack(trackIndex: number) {
        const wasPlaying = this.isPlayingState;
        this.pause();
        this.currentTrackIndex = ((trackIndex % CHRISTMAS_PIANO_TRACKS.length) + CHRISTMAS_PIANO_TRACKS.length) % CHRISTMAS_PIANO_TRACKS.length;
        this.eventIndex = 0;
        this.onTrackChangeCb?.(this.currentTrackIndex);
        if (wasPlaying) {
            this.play();
        }
    }

    public setVolume(vol: number) {
        this.volume = Math.max(0, Math.min(1, vol));
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
        }
    }

    public getIsPlaying() {
        return this.isPlayingState;
    }

    public getCurrentTrackIndex() {
        return this.currentTrackIndex;
    }

    public setOnTrackChange(cb?: (trackIndex: number) => void) {
        this.onTrackChangeCb = cb;
    }

    public setInstrument(inst: ChristmasInstrument) {
        this.instrument = inst;
    }

    public getInstrument(): ChristmasInstrument {
        return this.instrument;
    }
}

export const christmasPianoPlayer = new ChristmasPianoPlayer();
