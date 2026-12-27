import { useState, useEffect, useCallback, useRef } from 'react';
import {
    Music,
    Pause,
    Play,
    SkipBack,
    SkipForward,
    ListMusic,
    X,
    Volume2,
    VolumeX
} from 'lucide-react';
import { useSystemTheme } from '../../contexts/ThemeContext';

const MUSIC_PREF_KEY = 'saleshub_tet_music_enabled_v1';
const TRACK_INDEX_KEY = 'saleshub_tet_music_track_v1';
const DEFAULT_VOLUME = 0.5;

interface TetTrack {
    id: string;
    title: string;
    src: string;
}

const TET_PLAYLIST: TetTrack[] = [
    { id: 'tet-oi-tet-a', title: 'Tết Ơi Tết À', src: '/audio/tet/tet-oi-tet-a.mp3' },
    { id: 'tet-dong-day', title: 'Tết Đong Đầy', src: '/audio/tet/tet-dong-day.mp3' },
    { id: 'van-su-nhu-y', title: 'Vạn Sự Như Ý', src: '/audio/tet/van-su-nhu-y.mp3' },
    { id: 'tet-nay-con-se-ve', title: 'Tết Này Con Sẽ Về', src: '/audio/tet/tet-nay-con-se-ve.mp3' },
    { id: 'tet-on-roi', title: 'Tết Ổn Rồi', src: '/audio/tet/tet-on-roi.mp3' }
];

function getInitialTrackIndex(): number {
    try {
        const saved = Number(localStorage.getItem(TRACK_INDEX_KEY));
        if (Number.isInteger(saved) && saved >= 0 && saved < TET_PLAYLIST.length) {
            return saved;
        }
    } catch {
        // Ignore
    }
    return 0;
}

function getInitialAutoPlay(): boolean {
    try {
        const saved = localStorage.getItem(MUSIC_PREF_KEY);
        return saved === null ? true : saved === 'true';
    } catch {
        return true;
    }
}

export default function TetMusicPlayer() {
    const { activeTheme } = useSystemTheme();
    const audioRef = useRef<HTMLAudioElement | null>(null);
    const panelRef = useRef<HTMLDivElement | null>(null);
    const shouldResumeRef = useRef<boolean>(false);

    const [trackIndex, setTrackIndex] = useState<number>(getInitialTrackIndex);
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [isMuted, setIsMuted] = useState<boolean>(false);
    const [isPanelOpen, setIsPanelOpen] = useState<boolean>(false);
    const [wantsAutoPlay, setWantsAutoPlay] = useState<boolean>(getInitialAutoPlay);
    const [hasError, setHasError] = useState<boolean>(false);

    const isTet = activeTheme === 'TET_LUNAR_NEW_YEAR';
    const currentTrack = TET_PLAYLIST[trackIndex] ?? TET_PLAYLIST[0];

    const persistAutoPlay = useCallback((enabled: boolean) => {
        setWantsAutoPlay(enabled);
        try {
            localStorage.setItem(MUSIC_PREF_KEY, String(enabled));
        } catch {
            // Ignore
        }
    }, []);

    const persistTrackIndex = useCallback((index: number) => {
        try {
            localStorage.setItem(TRACK_INDEX_KEY, String(index));
        } catch {
            // Ignore
        }
    }, []);

    const safePlay = useCallback(async () => {
        const audio = audioRef.current;
        if (!audio) return;
        try {
            setHasError(false);
            audio.volume = DEFAULT_VOLUME;
            await audio.play();
            setIsPlaying(true);
        } catch {
            setIsPlaying(false);
        }
    }, []);

    // Dừng nhạc nếu rời khỏi chủ đề Tết Âm Lịch
    useEffect(() => {
        if (!isTet) {
            const audio = audioRef.current;
            if (audio) {
                audio.pause();
            }
            setIsPlaying(false);
            setIsPanelOpen(false);
        }
    }, [isTet]);

    // Cập nhật trạng thái mute trên thẻ audio
    useEffect(() => {
        if (audioRef.current) {
            audioRef.current.muted = isMuted;
        }
    }, [isMuted]);

    // Khi đổi bài, tự phát tiếp nếu đang trong trạng thái phát
    useEffect(() => {
        if (!isTet) return;
        const audio = audioRef.current;
        if (!audio) return;
        setHasError(false);
        audio.load();
        if (shouldResumeRef.current) {
            void safePlay();
        }
    }, [trackIndex, isTet, safePlay]);

    // Tự động phát nhạc nền khi người dùng chạm/nhấn phím lần đầu nếu đang bật
    useEffect(() => {
        if (!isTet || !wantsAutoPlay || isPlaying) return;

        const handleFirstGesture = () => {
            shouldResumeRef.current = true;
            void safePlay();
            window.removeEventListener('pointerdown', handleFirstGesture);
            window.removeEventListener('keydown', handleFirstGesture);
        };

        window.addEventListener('pointerdown', handleFirstGesture, { passive: true });
        window.addEventListener('keydown', handleFirstGesture, { passive: true });
        return () => {
            window.removeEventListener('pointerdown', handleFirstGesture);
            window.removeEventListener('keydown', handleFirstGesture);
        };
    }, [isTet, wantsAutoPlay, isPlaying, safePlay]);

    // Đóng popover danh sách nhạc khi nhấn ra ngoài hoặc bấm Escape
    useEffect(() => {
        if (!isPanelOpen) return;
        const handleClickOutside = (event: MouseEvent) => {
            if (panelRef.current && !panelRef.current.contains(event.target as Node)) {
                setIsPanelOpen(false);
            }
        };
        const handleKeyDown = (event: KeyboardEvent) => {
            if (event.key === 'Escape') {
                setIsPanelOpen(false);
            }
        };
        document.addEventListener('mousedown', handleClickOutside);
        document.addEventListener('keydown', handleKeyDown);
        return () => {
            document.removeEventListener('mousedown', handleClickOutside);
            document.removeEventListener('keydown', handleKeyDown);
        };
    }, [isPanelOpen]);

    const handleToggleMusic = useCallback(() => {
        const audio = audioRef.current;
        if (!audio) return;
        if (isPlaying) {
            shouldResumeRef.current = false;
            audio.pause();
            setIsPlaying(false);
            persistAutoPlay(false);
        } else {
            shouldResumeRef.current = true;
            persistAutoPlay(true);
            void safePlay();
        }
    }, [isPlaying, persistAutoPlay, safePlay]);

    const handleSelectTrack = useCallback((index: number) => {
        const normalized = ((index % TET_PLAYLIST.length) + TET_PLAYLIST.length) % TET_PLAYLIST.length;
        shouldResumeRef.current = true;
        persistAutoPlay(true);
        persistTrackIndex(normalized);
        if (normalized === trackIndex) {
            void safePlay();
        } else {
            setTrackIndex(normalized);
        }
    }, [trackIndex, persistAutoPlay, persistTrackIndex, safePlay]);

    const handleNext = useCallback(() => {
        handleSelectTrack(trackIndex + 1);
    }, [handleSelectTrack, trackIndex]);

    const handlePrev = useCallback(() => {
        handleSelectTrack(trackIndex - 1);
    }, [handleSelectTrack, trackIndex]);

    const handleEnded = useCallback(() => {
        const nextIndex = (trackIndex + 1) % TET_PLAYLIST.length;
        shouldResumeRef.current = true;
        persistTrackIndex(nextIndex);
        setTrackIndex(nextIndex);
    }, [trackIndex, persistTrackIndex]);

    if (!isTet) return null;

    return (
        <div
            ref={panelRef}
            data-html2canvas-ignore="true"
            data-export-ignore="true"
            className="fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-40 flex flex-col items-start gap-2 print:hidden"
        >
            <audio
                ref={audioRef}
                src={currentTrack.src}
                preload="none"
                onEnded={handleEnded}
                onPlay={() => setIsPlaying(true)}
                onPause={() => setIsPlaying(false)}
                onError={() => {
                    setHasError(true);
                    setIsPlaying(false);
                }}
            />

            {isPanelOpen && (
                <div
                    role="dialog"
                    aria-label="Danh sách nhạc nền Tết Âm Lịch"
                    className="w-[260px] max-w-[calc(100vw-24px)] rounded-2xl bg-red-950/95 backdrop-blur-md border border-amber-400/50 shadow-2xl text-amber-50 overflow-hidden"
                >
                    <div className="flex items-center justify-between gap-2 px-3 py-2 border-b border-amber-400/25 bg-red-900/70">
                        <div className="min-w-0">
                            <p className="text-[11px] font-bold uppercase tracking-wider text-amber-300">
                                Nhạc Xuân
                            </p>
                            <p className="text-xs font-bold truncate text-white">
                                {currentTrack.title}
                            </p>
                        </div>
                        <button
                            type="button"
                            onClick={() => setIsPanelOpen(false)}
                            aria-label="Đóng danh sách nhạc"
                            className="p-1 rounded-lg text-amber-200 hover:bg-red-800/80 transition cursor-pointer shrink-0"
                        >
                            <X className="w-4 h-4" aria-hidden="true" />
                        </button>
                    </div>

                    <div className="flex items-center justify-center gap-2 px-3 py-2 border-b border-amber-400/20">
                        <button
                            type="button"
                            onClick={handlePrev}
                            aria-label="Bài trước"
                            className="p-1.5 rounded-full hover:bg-red-800/80 text-amber-200 transition cursor-pointer"
                        >
                            <SkipBack className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={handleToggleMusic}
                            aria-label={isPlaying ? 'Tạm dừng nhạc nền' : 'Phát nhạc nền'}
                            className="w-9 h-9 rounded-full bg-amber-400 hover:bg-amber-300 text-red-950 flex items-center justify-center shadow transition cursor-pointer active:scale-95"
                        >
                            {isPlaying ? (
                                <Pause className="w-4 h-4" aria-hidden="true" />
                            ) : (
                                <Play className="w-4 h-4 ml-0.5" aria-hidden="true" />
                            )}
                        </button>
                        <button
                            type="button"
                            onClick={handleNext}
                            aria-label="Bài tiếp theo"
                            className="p-1.5 rounded-full hover:bg-red-800/80 text-amber-200 transition cursor-pointer"
                        >
                            <SkipForward className="w-4 h-4" aria-hidden="true" />
                        </button>
                        <button
                            type="button"
                            onClick={() => setIsMuted(prev => !prev)}
                            aria-label={isMuted ? 'Bật âm lượng' : 'Tắt tiếng'}
                            aria-pressed={isMuted}
                            className="p-1.5 rounded-full hover:bg-red-800/80 text-amber-200 transition cursor-pointer ml-1"
                        >
                            {isMuted ? (
                                <VolumeX className="w-4 h-4 text-rose-300" aria-hidden="true" />
                            ) : (
                                <Volume2 className="w-4 h-4" aria-hidden="true" />
                            )}
                        </button>
                    </div>

                    {hasError && (
                        <p className="px-3 py-1.5 text-[11px] bg-rose-900/70 text-rose-100 border-b border-amber-400/20">
                            Không tải được tệp nhạc hiện tại. Thử chuyển bài khác.
                        </p>
                    )}

                    <ul className="py-1 max-h-52 overflow-y-auto" role="listbox" aria-label="Chọn bài hát">
                        {TET_PLAYLIST.map((track, idx) => {
                            const active = idx === trackIndex;
                            return (
                                <li key={track.id}>
                                    <button
                                        type="button"
                                        role="option"
                                        aria-selected={active}
                                        onClick={() => handleSelectTrack(idx)}
                                        className={`w-full flex items-center gap-2 px-3 py-2 text-left text-xs transition cursor-pointer ${
                                            active
                                                ? 'bg-amber-400/20 text-amber-200 font-bold'
                                                : 'text-amber-50/90 hover:bg-red-900/70'
                                        }`}
                                    >
                                        <span className="w-4 text-center tabular-nums text-[11px] opacity-75 shrink-0">
                                            {idx + 1}
                                        </span>
                                        <span className="flex-1 truncate">{track.title}</span>
                                        {active && isPlaying && (
                                            <Music className="w-3.5 h-3.5 text-amber-300 animate-pulse shrink-0" aria-hidden="true" />
                                        )}
                                    </button>
                                </li>
                            );
                        })}
                    </ul>
                </div>
            )}

            <div className="flex items-center gap-1.5">
                <button
                    type="button"
                    onClick={handleToggleMusic}
                    aria-pressed={isPlaying}
                    aria-label={isPlaying ? 'Tắt nhạc nền Tết Âm Lịch' : 'Bật nhạc nền Tết Âm Lịch'}
                    title={
                        isPlaying
                            ? `Đang phát: ${currentTrack.title} (bấm để tắt)`
                            : `Đang tắt nhạc Tết (bấm để phát: ${currentTrack.title})`
                    }
                    className={`w-10 h-10 rounded-full border-2 shadow-lg flex items-center justify-center cursor-pointer transition active:scale-95 ${
                        isPlaying
                            ? 'bg-red-800 hover:bg-red-900 text-amber-300 border-amber-400'
                            : 'bg-slate-100/95 hover:bg-slate-200 text-slate-400 border-slate-300'
                    }`}
                >
                    <Music
                        className={`w-5 h-5 ${isPlaying ? 'animate-pulse' : ''}`}
                        aria-hidden="true"
                    />
                </button>

                <button
                    type="button"
                    onClick={() => setIsPanelOpen(prev => !prev)}
                    aria-expanded={isPanelOpen}
                    aria-label="Mở danh sách bài hát Tết"
                    title="Chọn bài hát Tết"
                    className={`h-8 px-2 rounded-full border shadow-md flex items-center gap-1 text-[11px] font-bold cursor-pointer transition active:scale-95 ${
                        isPanelOpen || isPlaying
                            ? 'bg-red-900/90 hover:bg-red-900 text-amber-200 border-amber-400/70'
                            : 'bg-white/95 hover:bg-slate-100 text-slate-600 border-slate-300'
                    }`}
                >
                    <ListMusic className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                    <span className="max-w-[110px] truncate hidden sm:inline">
                        {currentTrack.title}
                    </span>
                </button>
            </div>
        </div>
    );
}
