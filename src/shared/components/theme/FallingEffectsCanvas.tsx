import { useEffect, useRef } from 'react';
import { useSystemTheme } from '../../contexts/ThemeContext';
import { Eye, EyeOff, Sparkles } from 'lucide-react';

type ParticleKind = 'crystal' | 'orb' | 'star' | 'blossom5' | 'petal';

interface Particle {
    x: number;
    y: number;
    radius: number;
    speedY: number;
    speedX: number;
    opacity: number;
    swayAngle: number;
    swaySpeed: number;
    color: string;
    rotation: number;
    rotationSpeed: number;
    kind: ParticleKind;
    twinklePhase: number;
}

export default function FallingEffectsCanvas() {
    const {
        activeTheme,
        themeConfig,
        isUserEffectDisabled,
        toggleUserEffect,
        isBannerDismissed,
        restoreBanner
    } = useSystemTheme();
    const canvasRef = useRef<HTMLCanvasElement | null>(null);

    // Xác định xem có hiệu ứng rơi không
    const effectType = themeConfig.falling_effect;
    const isEffectActive = !isUserEffectDisabled && activeTheme !== 'DEFAULT' && effectType !== 'NONE';

    useEffect(() => {
        if (!isEffectActive) return;

        const canvas = canvasRef.current;
        if (!canvas) return;
        const ctx = canvas.getContext('2d');
        if (!ctx) return;

        let animationFrameId: number;
        let width = (canvas.width = window.innerWidth);
        let height = (canvas.height = window.innerHeight);

        const handleResize = () => {
            if (!canvas) return;
            width = canvas.width = window.innerWidth;
            height = canvas.height = window.innerHeight;
        };

        window.addEventListener('resize', handleResize);

        const particleCount = width < 640 ? 28 : 48;
        const particles: Particle[] = [];

        const isBlossoms = activeTheme === 'TET_LUNAR_NEW_YEAR' || effectType === 'BLOSSOMS';

        const blossomColors = [
            '#F59E0B', // Vàng hoa mai
            '#FBBF24', // Vàng hoàng yến
            '#F472B6', // Hồng hoa đào
            '#FB7185', // Đỏ hồng đào phai
            '#FDE047'  // Vàng tươi
        ];

        for (let i = 0; i < particleCount; i++) {
            const roll = Math.random();
            let kind: ParticleKind;
            let color = '#FFFFFF';
            let radius = 3;

            if (isBlossoms) {
                if (roll < 0.35) {
                    kind = 'blossom5';
                    color = blossomColors[Math.floor(Math.random() * blossomColors.length)];
                    radius = Math.random() * 3.5 + 5.5;
                } else if (roll < 0.78) {
                    kind = 'petal';
                    color = blossomColors[Math.floor(Math.random() * blossomColors.length)];
                    radius = Math.random() * 3.5 + 3.5;
                } else {
                    kind = 'star';
                    color = '#FDE047';
                    radius = Math.random() * 3 + 3.5;
                }
            } else {
                if (roll < 0.28) {
                    kind = 'crystal';
                    color = '#E0F2FE';
                    radius = Math.random() * 4 + 5.5;
                } else if (roll < 0.8) {
                    kind = 'orb';
                    color = '#FFFFFF';
                    radius = Math.random() * 2.5 + 1.5;
                } else {
                    kind = 'star';
                    color = '#FDE68A';
                    radius = Math.random() * 3 + 3.5;
                }
            }

            particles.push({
                x: Math.random() * width,
                y: Math.random() * height,
                radius,
                speedY: isBlossoms ? Math.random() * 0.9 + 0.55 : Math.random() * 0.85 + 0.4,
                speedX: (Math.random() - 0.5) * 0.6,
                opacity: Math.random() * 0.45 + 0.45,
                swayAngle: Math.random() * Math.PI * 2,
                swaySpeed: Math.random() * 0.02 + 0.01,
                color,
                rotation: Math.random() * Math.PI * 2,
                rotationSpeed: (Math.random() - 0.5) * 0.03,
                kind,
                twinklePhase: Math.random() * Math.PI * 2
            });
        }

        // Vẽ 1 cánh hoa đào/mai
        const drawPetal = (x: number, y: number, radius: number, rotation: number, color: string, opacity: number) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rotation);
            ctx.globalAlpha = opacity;
            ctx.fillStyle = color;

            ctx.beginPath();
            ctx.moveTo(0, 0);
            ctx.bezierCurveTo(-radius, -radius * 1.3, -radius * 1.5, radius * 0.8, 0, radius * 1.8);
            ctx.bezierCurveTo(radius * 1.5, radius * 0.8, radius, -radius * 1.3, 0, 0);
            ctx.fill();

            ctx.beginPath();
            ctx.arc(0, radius * 0.3, radius * 0.25, 0, Math.PI * 2);
            ctx.fillStyle = '#DC2626';
            ctx.globalAlpha = opacity * 0.7;
            ctx.fill();

            ctx.restore();
        };

        // Vẽ bông hoa mai/đào 5 cánh lung linh
        const drawFivePetalBlossom = (x: number, y: number, radius: number, rotation: number, color: string, opacity: number) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rotation);
            ctx.globalAlpha = opacity;
            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 4;

            for (let p = 0; p < 5; p++) {
                ctx.rotate((Math.PI * 2) / 5);
                ctx.beginPath();
                ctx.ellipse(0, -radius * 0.58, radius * 0.36, radius * 0.52, 0, 0, Math.PI * 2);
                ctx.fill();
            }

            // Nhụy hoa đỏ vàng
            ctx.beginPath();
            ctx.arc(0, 0, radius * 0.24, 0, Math.PI * 2);
            ctx.fillStyle = '#DC2626';
            ctx.fill();

            ctx.restore();
        };

        // Vẽ tinh thể tuyết 6 nhánh sắc nét
        const drawCrystalSnowflake = (x: number, y: number, radius: number, rotation: number, opacity: number) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rotation);
            ctx.globalAlpha = opacity;
            ctx.strokeStyle = '#FFFFFF';
            ctx.lineWidth = 1.2;
            ctx.lineCap = 'round';
            ctx.shadowColor = 'rgba(186, 230, 253, 0.9)';
            ctx.shadowBlur = 5;

            for (let i = 0; i < 6; i++) {
                ctx.rotate(Math.PI / 3);
                ctx.beginPath();
                ctx.moveTo(0, 0);
                ctx.lineTo(0, -radius);
                ctx.moveTo(0, -radius * 0.55);
                ctx.lineTo(-radius * 0.28, -radius * 0.78);
                ctx.moveTo(0, -radius * 0.55);
                ctx.lineTo(radius * 0.28, -radius * 0.78);
                ctx.stroke();
            }

            ctx.restore();
        };

        // Vẽ ngôi sao lấp lánh 4 cánh
        const drawSparkleStar = (x: number, y: number, radius: number, rotation: number, color: string, opacity: number) => {
            ctx.save();
            ctx.translate(x, y);
            ctx.rotate(rotation);
            ctx.globalAlpha = opacity;
            ctx.fillStyle = color;
            ctx.shadowColor = color;
            ctx.shadowBlur = 8;

            ctx.beginPath();
            for (let i = 0; i < 4; i++) {
                const angle = (i * Math.PI) / 2;
                const outerX = Math.cos(angle) * radius;
                const outerY = Math.sin(angle) * radius;
                const innerAngle = angle + Math.PI / 4;
                const innerX = Math.cos(innerAngle) * (radius * 0.28);
                const innerY = Math.sin(innerAngle) * (radius * 0.28);
                if (i === 0) ctx.moveTo(outerX, outerY);
                else ctx.lineTo(outerX, outerY);
                ctx.lineTo(innerX, innerY);
            }
            ctx.closePath();
            ctx.fill();

            ctx.restore();
        };

        // Vẽ hạt tuyết mềm
        const drawSnowflake = (x: number, y: number, radius: number, opacity: number) => {
            ctx.save();
            ctx.globalAlpha = opacity;
            ctx.fillStyle = '#FFFFFF';
            ctx.shadowColor = 'rgba(255, 255, 255, 0.85)';
            ctx.shadowBlur = 5;

            ctx.beginPath();
            ctx.arc(x, y, radius, 0, Math.PI * 2);
            ctx.fill();

            ctx.restore();
        };

        let lastTime = performance.now();

        const render = (now: number) => {
            const dt = Math.min((now - lastTime) / 16.67, 2); // Chuẩn hóa theo 60fps
            lastTime = now;

            ctx.clearRect(0, 0, width, height);

            for (let i = 0; i < particles.length; i++) {
                const p = particles[i];

                p.swayAngle += p.swaySpeed * dt;
                p.twinklePhase += 0.05 * dt;
                p.x += (p.speedX + Math.sin(p.swayAngle) * 0.6) * dt;
                p.y += p.speedY * dt;
                p.rotation += p.rotationSpeed * dt;

                if (p.y > height + 14) {
                    p.y = -14;
                    p.x = Math.random() * width;
                }
                if (p.x > width + 14) {
                    p.x = -14;
                } else if (p.x < -14) {
                    p.x = width + 14;
                }

                if (p.kind === 'blossom5') {
                    drawFivePetalBlossom(p.x, p.y, p.radius, p.rotation, p.color, p.opacity);
                } else if (p.kind === 'petal') {
                    drawPetal(p.x, p.y, p.radius, p.rotation, p.color, p.opacity);
                } else if (p.kind === 'crystal') {
                    drawCrystalSnowflake(p.x, p.y, p.radius, p.rotation, p.opacity);
                } else if (p.kind === 'star') {
                    const twinkleAlpha = p.opacity * (0.55 + 0.45 * Math.sin(p.twinklePhase));
                    drawSparkleStar(p.x, p.y, p.radius, p.rotation, p.color, twinkleAlpha);
                } else {
                    drawSnowflake(p.x, p.y, p.radius, p.opacity);
                }
            }

            animationFrameId = requestAnimationFrame(render);
        };

        animationFrameId = requestAnimationFrame(render);

        return () => {
            window.removeEventListener('resize', handleResize);
            cancelAnimationFrame(animationFrameId);
        };
    }, [isEffectActive, activeTheme, effectType]);

    // Nếu chủ đề Mặc định, không hiển thị gì cả
    if (activeTheme === 'DEFAULT') {
        return null;
    }

    const buttonLabel = activeTheme === 'CHRISTMAS'
        ? (isUserEffectDisabled ? 'Bật tuyết ❄️' : 'Tắt tuyết ❄️')
        : (isUserEffectDisabled ? 'Bật hoa 🌸' : 'Tắt hoa 🌸');

    return (
        <>
            {/* Lớp Canvas rơi hiệu ứng */}
            {isEffectActive && (
                <canvas
                    ref={canvasRef}
                    className="fixed inset-0 pointer-events-none z-30 select-none print:hidden"
                    aria-hidden="true"
                />
            )}

            {/* Cụm nút điều khiển lễ hội ở góc dưới phải (mở lại lời chúc + bật/tắt hiệu ứng rơi) */}
            <div className="fixed bottom-3 right-3 sm:bottom-4 sm:right-4 z-40 select-none flex items-center gap-1.5 print:hidden">
                {themeConfig.banner_enabled && isBannerDismissed && (
                    <button
                        type="button"
                        onClick={restoreBanner}
                        className={`px-2.5 py-1.5 rounded-full text-[11px] font-black flex items-center gap-1.5 shadow-md border transition-all cursor-pointer backdrop-blur-md text-white ${
                            activeTheme === 'CHRISTMAS'
                                ? 'bg-emerald-700/90 hover:bg-emerald-700 border-emerald-400/60'
                                : 'bg-red-700/90 hover:bg-red-700 border-amber-400/60'
                        }`}
                        title="Mở lại dải banner thông điệp chúc mừng trên đầu trang"
                        aria-label="Mở lại dải thông điệp lễ hội"
                    >
                        <Sparkles className="w-3.5 h-3.5 text-yellow-300 animate-pulse shrink-0" aria-hidden="true" />
                        <span>Hiện lời chúc</span>
                    </button>
                )}

                <button
                    type="button"
                    onClick={toggleUserEffect}
                    className={`px-2.5 py-1.5 rounded-full text-[11px] font-black flex items-center gap-1.5 shadow-md border transition-all cursor-pointer backdrop-blur-md ${
                        isUserEffectDisabled
                            ? 'bg-slate-900/80 text-slate-300 border-slate-700 hover:text-white'
                            : activeTheme === 'CHRISTMAS'
                            ? 'bg-red-700/85 hover:bg-red-700 text-white border-red-500/60 shadow-red-900/20'
                            : 'bg-amber-600/85 hover:bg-amber-600 text-white border-amber-400/60 shadow-amber-900/20'
                    }`}
                    title={isUserEffectDisabled ? 'Bấm để bật lại hiệu ứng rơi' : 'Bấm để tắt hiệu ứng rơi trên thiết bị của bạn'}
                    aria-label={buttonLabel}
                >
                    {isUserEffectDisabled ? (
                        <>
                            <EyeOff className="w-3.5 h-3.5" aria-hidden="true" />
                            <span className="hidden sm:inline">{buttonLabel}</span>
                        </>
                    ) : (
                        <>
                            <Eye className="w-3.5 h-3.5 animate-pulse" aria-hidden="true" />
                            <span className="hidden sm:inline">{buttonLabel}</span>
                            <span className="sm:hidden">{activeTheme === 'CHRISTMAS' ? '❄️' : '🌸'}</span>
                        </>
                    )}
                </button>
            </div>
        </>
    );
}
