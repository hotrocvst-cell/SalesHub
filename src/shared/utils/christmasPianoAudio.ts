/**
 * Nhạc nền Giáng Sinh sôi động, vui vẻ (Web Audio API - 100% Free-First)
 * Tự động phát nối tiếp 3 giai điệu Noel rộn ràng:
 *  1. Jingle Bells (158 BPM, 4/4)
 *  2. Deck the Halls (148 BPM, 4/4)
 *  3. We Wish You a Merry Christmas (144 BPM, 3/4)
 */

export interface NoteEvent {
    notes: string[];
    beats: number;
    melodyCount?: number;
    staccato?: boolean;
    bell?: boolean;
}

export interface ChristmasTrack {
    id: 'jingle_bells' | 'deck_the_halls' | 'we_wish_you';
    title: string;
    bpm: number;
    events: NoteEvent[];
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

// 1. Jingle Bells (Sôi động 158 BPM)
const JINGLE_BELLS_EVENTS: NoteEvent[] = [
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true, bell: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1, bell: true },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true, bell: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1, bell: true },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['G5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'C4', 'E4', 'G4'], beats: 3, melodyCount: 1, bell: true },
    { notes: ['G4', 'B4'], beats: 1, melodyCount: 0, staccato: true },
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true, bell: true },
    { notes: ['F5', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['F5', 'C4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'D3', 'A3', 'F#4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['D5', 'A3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'F#4', 'A4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['E5', 'D4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'G3', 'B3', 'D4'], beats: 2, melodyCount: 1, bell: true },
    { notes: ['G5', 'G3', 'B3', 'F4'], beats: 2, melodyCount: 1, bell: true },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true, bell: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1, bell: true },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, staccato: true, bell: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4', 'C5'], beats: 2, melodyCount: 1, bell: true },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['G5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'C4', 'E4', 'G4'], beats: 3, melodyCount: 1, bell: true },
    { notes: ['G4', 'B4'], beats: 1, melodyCount: 0, staccato: true },
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true, bell: true },
    { notes: ['F5', 'C4', 'A4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['F5', 'F3', 'C4', 'A4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['F5', 'C4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['G5', 'G3', 'B3', 'D4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['G5', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['F5', 'G3', 'D4', 'F4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['D5', 'G3', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4', 'C6'], beats: 4, melodyCount: 1, bell: true }
];

// 2. Deck the Halls (Rộn ràng, tươi vui 148 BPM)
const DECK_THE_HALLS_EVENTS: NoteEvent[] = [
    { notes: ['G5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['D5'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['D5', 'G4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'E4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['C5'], beats: 1, melodyCount: 1 },
    { notes: ['D5', 'F3', 'A3', 'C4'], beats: 0.5, melodyCount: 1, staccato: true, bell: true },
    { notes: ['E5'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['F5', 'A3', 'C4'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['D5'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['C5', 'G3', 'B3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['B4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 2, melodyCount: 1, bell: true },
    // Fa la la la la...
    { notes: ['D5', 'G3', 'B3', 'D4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['F5', 'B3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['D5'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['E5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1 },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['G5', 'E4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['D5'], beats: 1, melodyCount: 1 },
    { notes: ['E5', 'A3', 'C4', 'E4'], beats: 0.5, melodyCount: 1, staccato: true, bell: true },
    { notes: ['F#5'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['G5', 'D4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['A5', 'D3', 'A3', 'F#4'], beats: 0.5, melodyCount: 1, staccato: true, bell: true },
    { notes: ['B5'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['C6', 'G3', 'B3', 'D4'], beats: 1, melodyCount: 1 },
    { notes: ['B5'], beats: 1, melodyCount: 1 },
    { notes: ['A5', 'D4', 'F#4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['G5', 'G3', 'B3', 'D4'], beats: 2, melodyCount: 1 },
    // Outro quay về C trưởng rộn ràng
    { notes: ['G5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['D5'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1, melodyCount: 1, staccato: true, bell: true },
    { notes: ['D5'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'E4', 'G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5'], beats: 1, melodyCount: 1 },
    { notes: ['A5', 'F3', 'C4', 'A4'], beats: 0.5, melodyCount: 1, staccato: true, bell: true },
    { notes: ['A5'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['A5'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['A5'], beats: 0.5, melodyCount: 1, staccato: true },
    { notes: ['G5', 'C4', 'E4', 'G4'], beats: 1.5, melodyCount: 1, bell: true },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'G3', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['D5'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4', 'C6'], beats: 3, melodyCount: 1, bell: true }
];

// 3. We Wish You a Merry Christmas (144 BPM)
const WE_WISH_YOU_EVENTS: NoteEvent[] = [
    { notes: ['G4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['C5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['C5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['B4'], beats: 0.5, melodyCount: 1 },
    { notes: ['A4', 'F3', 'C4', 'F4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['A4', 'C4', 'F4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['A4', 'C4', 'F4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['D5', 'D3', 'A3', 'D4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['D5', 'F#4', 'A4'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5'], beats: 0.5, melodyCount: 1 },
    { notes: ['D5', 'F#4', 'A4'], beats: 0.5, melodyCount: 1 },
    { notes: ['C5'], beats: 0.5, melodyCount: 1 },
    { notes: ['B4', 'G3', 'D4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['G4', 'B3', 'D4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['G4', 'B3', 'D4'], beats: 1, melodyCount: 1, staccato: true },
    { notes: ['E5', 'C4', 'G4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['E5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['F5'], beats: 0.5, melodyCount: 1 },
    { notes: ['E5', 'E4', 'G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['D5'], beats: 0.5, melodyCount: 1 },
    { notes: ['C5', 'A3', 'E4', 'A4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['A4', 'E4', 'A4'], beats: 1, melodyCount: 1 },
    { notes: ['G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['G4'], beats: 0.5, melodyCount: 1 },
    { notes: ['A4', 'F3', 'C4', 'F4'], beats: 1, melodyCount: 1, bell: true },
    { notes: ['D5', 'G3', 'B3', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['B4', 'G3', 'D4', 'F4'], beats: 1, melodyCount: 1 },
    { notes: ['C5', 'C4', 'E4', 'G4', 'C6'], beats: 2.5, melodyCount: 1, bell: true }
];

export const CHRISTMAS_TRACKS: ChristmasTrack[] = [
    { id: 'jingle_bells', title: 'Jingle Bells', bpm: 158, events: JINGLE_BELLS_EVENTS },
    { id: 'deck_the_halls', title: 'Deck the Halls', bpm: 148, events: DECK_THE_HALLS_EVENTS },
    { id: 'we_wish_you', title: 'We Wish You a Merry Christmas', bpm: 144, events: WE_WISH_YOU_EVENTS },
];

class ChristmasMusicPlayer {
    private ctx: AudioContext | null = null;
    private masterGain: GainNode | null = null;
    private noiseBuffer: AudioBuffer | null = null;
    private isPlayingState = false;
    private currentTrackIndex = 0;
    private eventIndex = 0;
    private nextNoteTime = 0;
    private timerId: number | null = null;
    private volume = 0.42;

    private ensureContext(): AudioContext | null {
        if (typeof window === 'undefined') return null;
        if (!this.ctx) {
            const AudioCtx =
                window.AudioContext ||
                (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!AudioCtx) return null;
            this.ctx = new AudioCtx();
            this.masterGain = this.ctx.createGain();
            this.masterGain.gain.value = this.volume;
            this.masterGain.connect(this.ctx.destination);
            this.noiseBuffer = this.createSleighBellNoiseBuffer(this.ctx);
        }
        if (this.ctx.state === 'suspended') {
            this.ctx.resume().catch(() => {});
        }
        if (this.masterGain) {
            this.masterGain.gain.setTargetAtTime(this.volume, this.ctx.currentTime, 0.02);
        }
        return this.ctx;
    }

    private createSleighBellNoiseBuffer(ctx: AudioContext): AudioBuffer {
        const sampleRate = ctx.sampleRate;
        const length = Math.floor(sampleRate * 0.09);
        const buffer = ctx.createBuffer(1, length, sampleRate);
        const data = buffer.getChannelData(0);
        for (let i = 0; i < length; i++) {
            data[i] = (Math.random() * 2 - 1) * Math.exp(-i / (sampleRate * 0.025));
        }
        return buffer;
    }

    private playSleighBell(startTime: number) {
        if (!this.ctx || !this.masterGain || !this.noiseBuffer) return;
        const now = Math.max(startTime, this.ctx.currentTime);
        const src = this.ctx.createBufferSource();
        src.buffer = this.noiseBuffer;

        const bandpass = this.ctx.createBiquadFilter();
        bandpass.type = 'bandpass';
        bandpass.frequency.setValueAtTime(6800, now);
        bandpass.Q.setValueAtTime(3.2, now);

        const gain = this.ctx.createGain();
        gain.gain.setValueAtTime(0.065, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.085);

        src.connect(bandpass);
        bandpass.connect(gain);
        gain.connect(this.masterGain);
        src.start(now);
    }

    private playFestiveNote(
        freq: number,
        startTime: number,
        durationSec: number,
        isMelody: boolean,
        staccato = false
    ) {
        if (!this.ctx || !this.masterGain) return;
        const now = Math.max(startTime, this.ctx.currentTime);
        const effectiveDur = staccato ? Math.min(durationSec * 0.62, 0.24) : durationSec;

        const filter = this.ctx.createBiquadFilter();
        filter.type = 'lowpass';
        filter.frequency.setValueAtTime(isMelody ? 4600 : 1800, now);
        filter.frequency.exponentialRampToValueAtTime(isMelody ? 1700 : 720, now + Math.max(0.18, effectiveDur));

        // Âm chính sáng rõ
        const osc1 = this.ctx.createOscillator();
        osc1.type = isMelody ? 'triangle' : 'sine';
        osc1.frequency.setValueAtTime(freq, now);

        // Bồi âm quãng tám tạo độ rộn ràng
        const osc2 = this.ctx.createOscillator();
        osc2.type = 'sine';
        osc2.frequency.setValueAtTime(freq * 2, now);
        const osc2Gain = this.ctx.createGain();
        osc2Gain.gain.setValueAtTime(isMelody ? 0.28 : 0.12, now);

        const noteGain = this.ctx.createGain();
        const peak = isMelody ? 0.26 : 0.10;
        noteGain.gain.setValueAtTime(0.0001, now);
        noteGain.gain.linearRampToValueAtTime(peak, now + 0.008);
        noteGain.gain.exponentialRampToValueAtTime(peak * 0.42, now + Math.min(0.18, effectiveDur * 0.45));
        noteGain.gain.exponentialRampToValueAtTime(0.0001, now + effectiveDur + 0.22);

        osc1.connect(filter);
        osc2.connect(osc2Gain);
        osc2Gain.connect(filter);
        filter.connect(noteGain);
        noteGain.connect(this.masterGain);

        const stopTime = now + effectiveDur + 0.26;
        osc1.start(now);
        osc2.start(now);
        osc1.stop(stopTime);
        osc2.stop(stopTime);
    }

    private scheduleTick = () => {
        if (!this.isPlayingState || !this.ctx) return;

        const lookaheadSec = 0.18;
        while (this.nextNoteTime < this.ctx.currentTime + lookaheadSec) {
            const track = CHRISTMAS_TRACKS[this.currentTrackIndex];
            if (this.eventIndex >= track.events.length) {
                this.eventIndex = 0;
                this.currentTrackIndex = (this.currentTrackIndex + 1) % CHRISTMAS_TRACKS.length;
                this.nextNoteTime += 0.35;
                continue;
            }

            const evt = track.events[this.eventIndex];
            const secPerBeat = 60 / track.bpm;
            const durationSec = evt.beats * secPerBeat;
            const melodyCount = evt.melodyCount ?? 1;

            evt.notes.forEach((noteName, idx) => {
                const freq = NOTE_FREQS[noteName];
                if (freq) {
                    this.playFestiveNote(freq, this.nextNoteTime, durationSec, idx < melodyCount, Boolean(evt.staccato));
                }
            });

            if (evt.bell) {
                this.playSleighBell(this.nextNoteTime);
            }

            this.nextNoteTime += durationSec;
            this.eventIndex += 1;
        }
    };

    public play() {
        const ctx = this.ensureContext();
        if (!ctx) return;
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
        if (this.masterGain && this.ctx) {
            this.masterGain.gain.setTargetAtTime(0, this.ctx.currentTime, 0.02);
        }
    }

    public getIsPlaying() {
        return this.isPlayingState;
    }
}

export const christmasMusicPlayer = new ChristmasMusicPlayer();
