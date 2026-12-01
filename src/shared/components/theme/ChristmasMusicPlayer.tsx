import { useState, useEffect, useCallback } from 'react';
import { Music, Play, Pause, SkipForward, Volume2, VolumeX, ChevronDown } from 'lucide-react';
import { useSystemTheme } from '../../contexts/ThemeContext';
import {
    christmasPianoPlayer,
    CHRISTMAS_PIANO_TRACKS,
    type ChristmasInstrument
} from '../../utils/christmasPianoAudio';

const MUSIC_PREF_KEY = 'saleshub_xmas_music_enabled_v1';

export default function ChristmasMusicPlayer() {
    const { activeTheme } = useSystemTheme();
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [trackIndex, setTrackIndex] = useState<number>(() => christmasPianoPlayer.getCurrentTrackIndex());
    const [instrument, setInstrument] = useState<ChristmasInstrument>(() => christmasPianoPlayer.getInstrument());
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [isCollapsed, setIsCollapsed] = useState<boolean>(false);
    const [wantsAutoPlay, setWantsAutoPlay] = useState<boolean>(() => {
        try {
            const saved = localStorage.getItem(MUSIC_PREF_KEY);
            return saved === null ? true : saved === 'true';
        } catch {
            return true;
        }
    });

    const isChristmas = activeTheme === 'CHRISTMAS';

    useEffect(() => {
        christmasPianoPlayer.setOnTrackChange((idx) => {
            setTrackIndex(idx);
        });
        return () => {
            christmasPianoPlayer.setOnTrackChange(undefined);
        };
    }, []);

    // Tạm dừng khi rời chủ đề Giáng Sinh
    useEffect(() => {
        if (!isChristmas) {
            christmasPianoPlayer.pause();
            setIsPlaying(false);
        }
    }, [isChristmas]);

    // Tự động phát nhạc nền nhẹ nhàng khi người dùng có thao tác đầu tiên (tuân thủ chính sách Audio trình duyệt)
    useEffect(() => {
        if (!isChristmas || !wantsAutoPlay || isPlaying) return;

        const handleFirstGesture = () => {
            christmasPianoPlayer.play();
            setIsPlaying(true);
            window.removeEventListener('pointerdown', handleFirstGesture);
            window.removeEventListener('keydown', handleFirstGesture);
        };

        window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
        window.addEventListener('keydown', handleFirstGesture, { passive: true });
        return () => {
            window.removeEventListener('pointerdown', handleFirstGesture);
            window.removeEventListener('keydown', handleFirstGesture);
        };
    }, [isChristmas, wantsAutoPlay, isPlaying]);

    const savePref = useCallback((enabled: boolean) => {
        setWantsAutoPlay(enabled);
        try {
            localStorage.setItem(MUSIC_PREF_KEY, String(enabled));
        } catch {
            // Ignore
        }
    }, []);

    const handleTogglePlay = () => {
        if (isPlaying) {
            christmasPianoPlayer.pause();
            setIsPlaying(false);
            savePref(false);
        } else {
            christmasPianoPlayer.play();
            setIsPlaying(true);
            savePref(true);
        }
    };

    const handleNextTrack = () => {
        const nextIdx = (trackIndex + 1) % CHRISTMAS_PIANO_TRACKS.length;
        christmasPianoPlayer.selectTrack(nextIdx);
        setTrackIndex(nextIdx);
        if (!isPlaying) {
            christmasPianoPlayer.play(nextIdx);
            setIsPlaying(true);
            savePref(true);
        }
    };

    const handleToggleMute = () => {
        const nextMuted = !isMuted;
        setIsMuted(nextMuted);
        christmasPianoPlayer.setVolume(nextMuted ? 0 : 0.5);
    };

    const handleToggleInstrument = () => {
        const nextInst: ChristmasInstrument = instrument === 'kalimba' ? 'piano' : 'kalimba';
        setInstrument(nextInst);
        christmasPianoPlayer.setInstrument(nextInst);
    };

    if (!isChristmas) return null;

    const currentTrack = CHRISTMAS_PIANO_TRACKS[trackIndex] || CHRISTMAS_PIANO_TRACKS[0];

    if (isCollapsed) {
        return (
            <button
                type="button"
                onClick={() => setIsCollapsed(false)}
                aria-label="Mở trình phát nhạc Giáng Sinh"
                title={`Nhạc Piano Giáng Sinh: ${currentTrack.title}`}
                className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-40 w-10 h-10 rounded-full bg-red-700 hover:bg-red-800 text-white border-2 border-amber-300 shadow-lg flex items-center justify-center cursor-pointer transition active:scale-95"
            >
                <Music className={`w-4 h-4 text-amber-200 ${isPlaying ? 'animate-pulse' : ''}`} aria-hidden="true" />
            </button>
        );
    }

    return (
        <div
            data-html2canvas-ignore="true"
            data-export-ignore="true"
            className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-40 flex items-center gap-1.5 bg-red-900/95 text-white border border-amber-300/60 rounded-full px-2.5 py-1.5 shadow-lg max-w-[calc(100vw-24px)]"
            role="region"
            aria-label="Trình phát nhạc nền Piano Giáng Sinh"
        >
            <button
                type="button"
                onClick={handleTogglePlay}
                aria-label={isPlaying ? 'Tạm dừng nhạc Giáng Sinh' : 'Phát nhạc Giáng Sinh'}
                title={isPlaying ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền Piano Giáng Sinh'}
                className="w-7 h-7 rounded-full bg-amber-400 hover:bg-amber-300 text-slate-950 flex items-center justify-center shrink-0 cursor-pointer transition active:scale-95"
            >
                {isPlaying ? (
                    <Pause className="w-3.5 h-3.5 fill-current" aria-hidden="true" />
                ) : (
                    <Play className="w-3.5 h-3.5 fill-current ml-0.5" aria-hidden="true" />
                )}
            </button>

            <div className="min-w-0 px-1">
                <div className="text-[11px] font-black text-amber-200 truncate max-w-[130px] sm:max-w-[200px] leading-tight">
                    {instrument === 'kalimba' ? '🪵' : '🎹'} {currentTrack.title}
                </div>
                <div className="text-[9.5px] text-red-100 font-semibold leading-tight">
                    {isPlaying
                        ? isMuted
                            ? 'Đang tắt tiếng'
                            : `Nhạc nền ${instrument === 'kalimba' ? 'Kalimba' : 'Piano'}`
                        : `Chạm ▶ nghe ${instrument === 'kalimba' ? 'Kalimba' : 'Piano'}`}
                </div>
            </div>

            <button
                type="button"
                onClick={handleToggleInstrument}
                aria-label="Đổi âm sắc Kalimba hoặc Piano"
                title={instrument === 'kalimba' ? 'Đang dùng âm sắc Kalimba (bấm để đổi sang Piano)' : 'Đang dùng âm sắc Piano (bấm để đổi sang Kalimba)'}
                className="px-2 py-0.5 rounded-full bg-red-800 hover:bg-red-700 border border-amber-300/40 text-[10px] font-black text-amber-200 transition cursor-pointer shrink-0"
            >
                {instrument === 'kalimba' ? 'Kalimba' : 'Piano'}
            </button>

            <button
                type="button"
                onClick={handleNextTrack}
                aria-label="Chuyển bài hát tiếp theo"
                title="Đổi bài: We Wish You a Merry Christmas / Jingle Bells"
                className="p-1.5 rounded-full hover:bg-white/15 text-amber-200 hover:text-white transition cursor-pointer shrink-0"
            >
                <SkipForward className="w-3.5 h-3.5" aria-hidden="true" />
            </button>

            <button
                type="button"
                onClick={handleToggleMute}
                aria-label={isMuted ? 'Bật tiếng nhạc nền' : 'Tắt tiếng nhạc nền'}
                title={isMuted ? 'Bật tiếng' : 'Tắt tiếng'}
                className="p-1.5 rounded-full hover:bg-white/15 text-red-100 hover:text-white transition cursor-pointer shrink-0"
            >
                {isMuted ? (
                    <VolumeX className="w-3.5 h-3.5 text-rose-300" aria-hidden="true" />
                ) : (
                    <Volume2 className="w-3.5 h-3.5" aria-hidden="true" />
                )}
            </button>

            <button
                type="button"
                onClick={() => setIsCollapsed(true)}
                aria-label="Thu gọn trình phát nhạc"
                title="Thu gọn"
                className="p-1 rounded-full hover:bg-white/15 text-red-200 hover:text-white transition cursor-pointer shrink-0"
            >
                <ChevronDown className="w-3.5 h-3.5" aria-hidden="true" />
            </button>
        </div>
    );
}
