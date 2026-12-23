import { useState, useEffect, useCallback } from 'react';
import { Music } from 'lucide-react';
import { useSystemTheme } from '../../contexts/ThemeContext';
import { christmasMusicPlayer } from '../../utils/christmasPianoAudio';

const MUSIC_PREF_KEY = 'saleshub_xmas_music_enabled_v1';

export default function ChristmasMusicPlayer() {
    const { activeTheme } = useSystemTheme();
    const [isPlaying, setIsPlaying] = useState<boolean>(false);
    const [wantsAutoPlay, setWantsAutoPlay] = useState<boolean>(() => {
        try {
            const saved = localStorage.getItem(MUSIC_PREF_KEY);
            return saved === null ? true : saved === 'true';
        } catch {
            return true;
        }
    });

    const isChristmas = activeTheme === 'CHRISTMAS';

    // Tự động dừng nhạc nếu chuyển khỏi chủ đề Giáng Sinh
    useEffect(() => {
        if (!isChristmas) {
            christmasMusicPlayer.pause();
            setIsPlaying(false);
        }
    }, [isChristmas]);

    // Tự động phát nhạc nền khi người dùng chạm/nhấn phím lần đầu nếu đang bật
    useEffect(() => {
        if (!isChristmas || !wantsAutoPlay || isPlaying) return;

        const handleFirstGesture = () => {
            christmasMusicPlayer.play();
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

    const handleToggleMusic = useCallback(() => {
        if (isPlaying) {
            christmasMusicPlayer.pause();
            setIsPlaying(false);
            setWantsAutoPlay(false);
            try {
                localStorage.setItem(MUSIC_PREF_KEY, 'false');
            } catch {
                // Ignore
            }
        } else {
            christmasMusicPlayer.play();
            setIsPlaying(true);
            setWantsAutoPlay(true);
            try {
                localStorage.setItem(MUSIC_PREF_KEY, 'true');
            } catch {
                // Ignore
            }
        }
    }, [isPlaying]);

    if (!isChristmas) return null;

    return (
        <button
            type="button"
            onClick={handleToggleMusic}
            data-html2canvas-ignore="true"
            data-export-ignore="true"
            aria-pressed={isPlaying}
            aria-label={isPlaying ? 'Tắt nhạc nền Giáng Sinh' : 'Bật nhạc nền Giáng Sinh'}
            title={isPlaying ? 'Đang bật nhạc nền (bấm để tắt)' : 'Đang tắt nhạc nền (bấm để bật)'}
            className={`fixed bottom-3 left-3 sm:bottom-4 sm:left-4 z-40 w-10 h-10 rounded-full border-2 shadow-lg flex items-center justify-center cursor-pointer transition active:scale-95 print:hidden ${
                isPlaying
                    ? 'bg-red-700 hover:bg-red-800 text-amber-300 border-amber-300'
                    : 'bg-slate-100/95 hover:bg-slate-200 text-slate-400 border-slate-300'
            }`}
        >
            <Music
                className={`w-5 h-5 ${isPlaying ? 'animate-pulse' : ''}`}
                aria-hidden="true"
            />
        </button>
    );
}
