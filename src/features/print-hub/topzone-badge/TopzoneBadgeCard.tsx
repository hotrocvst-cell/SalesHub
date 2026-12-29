import React, { useRef, useState } from 'react';
import { Move } from 'lucide-react';
import { TOPZONE_BADGE_BG_SRC, type BadgeDraft } from './types';

interface TopzoneBadgeCardProps {
    badge: BadgeDraft;
    /** Cho phép kéo thả trực tiếp ảnh Memoji trên thẻ */
    interactive?: boolean;
    onChangePosition?: (x: number, y: number) => void;
    /** Dùng cho xuất ảnh cố định hoặc hiển thị xem trước */
    fixedWidthPx?: number;
    className?: string;
}

/**
 * Thẻ bảng tên TopZone chuẩn tỷ lệ dọc 54 x 86mm.
 * Hỗ trợ kéo thả Memoji trực tiếp bằng chuột hoặc cảm ứng (Pointer Events).
 */
export const TopzoneBadgeCard: React.FC<TopzoneBadgeCardProps> = ({
    badge,
    interactive = false,
    onChangePosition,
    fixedWidthPx,
    className = '',
}) => {
    const cardRef = useRef<HTMLDivElement>(null);
    const dragStateRef = useRef<{
        startX: number;
        startY: number;
        originX: number;
        originY: number;
        width: number;
        height: number;
    } | null>(null);
    const [isDragging, setIsDragging] = useState(false);

    const displayName = (badge.fullName || '').trim().toUpperCase() || 'HỌ VÀ TÊN';
    const displayUser = (badge.userCode || '').trim().toUpperCase() || 'USER';

    // Tự động co nhẹ cỡ chữ nếu tên dài để luôn vừa đẹp trong khung 54mm
    const autoNameFactor =
        displayName.length > 22
            ? 0.72
            : displayName.length > 16
              ? 0.84
              : displayName.length > 12
                ? 0.94
                : 1;

    const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!interactive || !onChangePosition || !cardRef.current) return;
        e.preventDefault();
        e.stopPropagation();

        const rect = cardRef.current.getBoundingClientRect();
        dragStateRef.current = {
            startX: e.clientX,
            startY: e.clientY,
            originX: badge.memojiX,
            originY: badge.memojiY,
            width: Math.max(rect.width, 1),
            height: Math.max(rect.height, 1),
        };
        setIsDragging(true);
        e.currentTarget.setPointerCapture(e.pointerId);
    };

    const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
        const state = dragStateRef.current;
        if (!state || !onChangePosition) return;
        e.preventDefault();

        const dxPct = ((e.clientX - state.startX) / state.width) * 100;
        const dyPct = ((e.clientY - state.startY) / state.height) * 100;

        const nextX = Math.max(-45, Math.min(45, Number((state.originX + dxPct).toFixed(1))));
        const nextY = Math.max(-45, Math.min(35, Number((state.originY + dyPct).toFixed(1))));
        onChangePosition(nextX, nextY);
    };

    const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
        if (!dragStateRef.current) return;
        dragStateRef.current = null;
        setIsDragging(false);
        try {
            e.currentTarget.releasePointerCapture(e.pointerId);
        } catch {
            // Bỏ qua nếu pointer đã được giải phóng
        }
    };

    const wrapperStyle: React.CSSProperties = fixedWidthPx
        ? {
              width: `${fixedWidthPx}px`,
              height: `${Math.round((fixedWidthPx * 86) / 54)}px`,
          }
        : {
              aspectRatio: '54 / 86',
              containerType: 'inline-size',
          };

    // Dùng đơn vị tỷ lệ theo chiều rộng thẻ (px cố định khi export, cqw khi preview responsive)
    const unit = (ratio: number) =>
        fixedWidthPx ? `${(fixedWidthPx * ratio) / 100}px` : `${ratio}cqw`;

    return (
        <div
            ref={cardRef}
            style={{
                ...wrapperStyle,
                backgroundColor: '#221f1f',
            }}
            className={`relative overflow-hidden select-none text-white ${className}`}
        >
            {/* Hình nền bảng tên TopZone (đã gồm logo chính thức & vùng sáng nền) */}
            <img
                src={TOPZONE_BADGE_BG_SRC}
                alt=""
                aria-hidden="true"
                draggable={false}
                crossOrigin="anonymous"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center"
            />

            {/* Tăng sáng mờ bổ sung nếu người dùng bật */}
            {badge.showGlow && (
                <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 bottom-[6%] mx-auto h-[52%] w-[90%] rounded-full"
                    style={{
                        background:
                            'radial-gradient(circle at 50% 52%, rgba(255,255,255,0.14) 0%, rgba(255,255,255,0.04) 40%, rgba(34,31,31,0) 72%)',
                    }}
                />
            )}

            {/* Khối Họ tên & User - nằm ngay dưới logo TopZone trên ảnh nền, tách rõ 2 tầng */}
            <div
                className="pointer-events-none relative z-20 flex flex-col items-center px-[7%] text-center"
                style={{
                    paddingTop: unit(47),
                    gap: unit(2.2),
                }}
            >
                <div
                    className="font-black uppercase leading-[1.12] tracking-[0.01em] text-white"
                    style={{
                        fontFamily: 'Roboto, sans-serif',
                        fontSize: unit(10.8 * badge.nameScale * autoNameFactor),
                        wordBreak: 'break-word',
                        maxWidth: '100%',
                    }}
                >
                    {displayName}
                </div>
                <div
                    className="font-extrabold uppercase leading-none tracking-[0.04em] text-white/95"
                    style={{
                        fontFamily: 'Roboto, sans-serif',
                        fontSize: unit(6.8 * badge.userScale),
                    }}
                >
                    {displayUser}
                </div>
            </div>

            {/* Vùng ảnh Memoji có thể kéo thả (drag & drop) */}
            {badge.memojiSrc && (
                <div
                    onPointerDown={handlePointerDown}
                    onPointerMove={handlePointerMove}
                    onPointerUp={handlePointerUp}
                    onPointerCancel={handlePointerUp}
                    className={`absolute inset-x-0 bottom-0 z-10 flex items-end justify-center ${
                        interactive
                            ? isDragging
                                ? 'cursor-grabbing'
                                : 'cursor-grab hover:outline hover:outline-1 hover:outline-dashed hover:outline-sky-300/60'
                            : 'pointer-events-none'
                    }`}
                    style={{
                        height: '58%',
                        touchAction: interactive ? 'none' : 'auto',
                        transform: `translate(${badge.memojiX}%, ${badge.memojiY}%) scale(${badge.memojiScale})`,
                        transformOrigin: 'center bottom',
                    }}
                    title={interactive ? 'Kéo thả để chỉnh vị trí ảnh Memoji' : undefined}
                >
                    <img
                        src={badge.memojiSrc}
                        alt={displayName}
                        draggable={false}
                        crossOrigin="anonymous"
                        className="max-h-full max-w-[96%] object-contain object-bottom pointer-events-none"
                    />
                </div>
            )}

            {/* Gợi ý kéo thả nhỏ khi rê chuột/tương tác */}
            {interactive && (
                <div
                    data-html2canvas-ignore="true"
                    className="pointer-events-none absolute right-2 bottom-2 z-30 flex items-center gap-1 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium text-white/90 backdrop-blur-sm"
                >
                    <Move className="h-3 w-3" aria-hidden="true" />
                    <span>{isDragging ? `X: ${badge.memojiX}% · Y: ${badge.memojiY}%` : 'Kéo thả ảnh'}</span>
                </div>
            )}
        </div>
    );
};
