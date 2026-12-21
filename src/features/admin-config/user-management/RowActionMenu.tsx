import { useEffect, useRef, useState } from 'react';
import { Lock, LogOut, MoreVertical, Trash2, Unlock } from 'lucide-react';
import type { UserProfile } from '../../../core/lib/authService';

interface RowActionMenuProps {
    user: UserProfile;
    hasSessions: boolean;
    canDelete: boolean;
    onRevokeSessions: (user: UserProfile) => void;
    onToggleLock: (user: UserProfile) => void;
    onDelete: (user: UserProfile) => void;
}

export function RowActionMenu({
    user,
    hasSessions,
    canDelete,
    onRevokeSessions,
    onToggleLock,
    onDelete
}: RowActionMenuProps) {
    const [open, setOpen] = useState(false);
    const [pos, setPos] = useState<{ top: number; left: number }>({ top: 0, left: 0 });
    const btnRef = useRef<HTMLButtonElement>(null);
    const menuRef = useRef<HTMLDivElement>(null);

    const toggleMenu = () => {
        if (open) {
            setOpen(false);
            return;
        }
        const rect = btnRef.current?.getBoundingClientRect();
        if (rect) {
            const menuWidth = 196;
            const estimatedHeight = (hasSessions ? 36 : 0) + 36 + (canDelete ? 44 : 0) + 12;
            const openUp = rect.bottom + estimatedHeight > window.innerHeight - 12;
            const top = openUp ? Math.max(8, rect.top - estimatedHeight - 4) : rect.bottom + 4;
            const left = Math.min(
                window.innerWidth - menuWidth - 8,
                Math.max(8, rect.right - menuWidth)
            );
            setPos({ top, left });
        }
        setOpen(true);
    };

    useEffect(() => {
        if (!open) return;

        const handleOutside = (e: MouseEvent) => {
            const target = e.target as Node;
            if (
                menuRef.current &&
                !menuRef.current.contains(target) &&
                btnRef.current &&
                !btnRef.current.contains(target)
            ) {
                setOpen(false);
            }
        };
        const handleKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') {
                setOpen(false);
                btnRef.current?.focus();
            }
        };
        const handleScrollOrResize = () => setOpen(false);

        document.addEventListener('mousedown', handleOutside);
        document.addEventListener('keydown', handleKey);
        window.addEventListener('scroll', handleScrollOrResize, true);
        window.addEventListener('resize', handleScrollOrResize);
        return () => {
            document.removeEventListener('mousedown', handleOutside);
            document.removeEventListener('keydown', handleKey);
            window.removeEventListener('scroll', handleScrollOrResize, true);
            window.removeEventListener('resize', handleScrollOrResize);
        };
    }, [open]);

    return (
        <>
            <button
                ref={btnRef}
                type="button"
                onClick={toggleMenu}
                aria-haspopup="menu"
                aria-expanded={open}
                aria-label={`Thêm thao tác cho ${user.full_name}`}
                title="Thêm thao tác"
                className={`p-1.5 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/30 ${
                    open
                        ? 'bg-slate-100 border-slate-300 text-slate-900'
                        : 'bg-white border-slate-200 text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`}
            >
                <MoreVertical className="w-3.5 h-3.5" />
            </button>

            {open && (
                <div
                    ref={menuRef}
                    role="menu"
                    style={{ top: pos.top, left: pos.left, width: 196 }}
                    className="fixed z-50 bg-white border border-slate-200 rounded-xl shadow-lg py-1 text-xs font-medium text-slate-700"
                >
                    {hasSessions && (
                        <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                                setOpen(false);
                                onRevokeSessions(user);
                            }}
                            className="w-full px-3 py-2 text-left flex items-center gap-2 hover:bg-amber-50 hover:text-amber-800 transition-colors"
                        >
                            <LogOut className="w-3.5 h-3.5 text-amber-600 shrink-0" aria-hidden="true" />
                            <span>Thu hồi phiên đăng nhập</span>
                        </button>
                    )}

                    <button
                        type="button"
                        role="menuitem"
                        onClick={() => {
                            setOpen(false);
                            onToggleLock(user);
                        }}
                        className={`w-full px-3 py-2 text-left flex items-center gap-2 transition-colors ${
                            user.status === 'ACTIVE'
                                ? 'hover:bg-rose-50 hover:text-rose-700'
                                : 'hover:bg-emerald-50 hover:text-emerald-700'
                        }`}
                    >
                        {user.status === 'ACTIVE' ? (
                            <>
                                <Lock className="w-3.5 h-3.5 text-slate-500 shrink-0" aria-hidden="true" />
                                <span>Tạm khóa tài khoản</span>
                            </>
                        ) : (
                            <>
                                <Unlock className="w-3.5 h-3.5 text-emerald-600 shrink-0" aria-hidden="true" />
                                <span>Mở khóa tài khoản</span>
                            </>
                        )}
                    </button>

                    {canDelete && (
                        <>
                            <div className="my-1 border-t border-slate-100" />
                            <button
                                type="button"
                                role="menuitem"
                                onClick={() => {
                                    setOpen(false);
                                    onDelete(user);
                                }}
                                className="w-full px-3 py-2 text-left flex items-center gap-2 text-rose-700 hover:bg-rose-50 transition-colors"
                            >
                                <Trash2 className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
                                <span>Xóa tài khoản</span>
                            </button>
                        </>
                    )}
                </div>
            )}
        </>
    );
}
