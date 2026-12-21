import type { UserProfile } from '../../../core/lib/authService';

export type LoginFrequencyTier = 'TODAY' | 'RECENT' | 'OCCASIONAL' | 'INACTIVE' | 'NEVER';

export interface UserLoginTrackingInfo {
    lastLoginAt: string | null;
    lastLoginMs: number | null;
    daysSince: number | null;
    relativeLabel: string;
    formattedDateTime: string | null;
    tier: LoginFrequencyTier;
    loginCount: number;
}

export function getUserLoginTrackingInfo(u: UserProfile): UserLoginTrackingInfo {
    const candidates: string[] = [];
    if (u.last_login_at) candidates.push(u.last_login_at);
    if (u.active_sessions?.mobile?.last_active_at) candidates.push(u.active_sessions.mobile.last_active_at);
    if (u.active_sessions?.mobile?.logged_in_at) candidates.push(u.active_sessions.mobile.logged_in_at);
    if (u.active_sessions?.desktop?.last_active_at) candidates.push(u.active_sessions.desktop.last_active_at);
    if (u.active_sessions?.desktop?.logged_in_at) candidates.push(u.active_sessions.desktop.logged_in_at);

    let latestIso: string | null = null;
    let latestMs: number | null = null;

    for (const iso of candidates) {
        const ms = new Date(iso).getTime();
        if (!Number.isNaN(ms) && (latestMs === null || ms > latestMs)) {
            latestMs = ms;
            latestIso = iso;
        }
    }

    const loginCount = typeof u.login_count === 'number' ? u.login_count : (Number(u.login_count) || 0);

    if (latestMs === null || !latestIso) {
        return {
            lastLoginAt: null,
            lastLoginMs: null,
            daysSince: null,
            relativeLabel: 'Chưa đăng nhập',
            formattedDateTime: null,
            tier: 'NEVER',
            loginCount
        };
    }

    const now = new Date();
    const lastDate = new Date(latestMs);
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
    const lastDayStart = new Date(lastDate.getFullYear(), lastDate.getMonth(), lastDate.getDate()).getTime();
    const daysSince = Math.max(0, Math.round((todayStart - lastDayStart) / 86400000));

    let relativeLabel = '';
    let tier: LoginFrequencyTier = 'TODAY';

    if (daysSince === 0) {
        const diffMins = Math.max(0, Math.floor((now.getTime() - latestMs) / 60000));
        if (diffMins < 5) relativeLabel = 'Vừa xong';
        else if (diffMins < 60) relativeLabel = `${diffMins} phút trước`;
        else relativeLabel = 'Hôm nay';
        tier = 'TODAY';
    } else if (daysSince === 1) {
        relativeLabel = 'Hôm qua';
        tier = 'RECENT';
    } else {
        relativeLabel = `${daysSince} ngày trước`;
        if (daysSince <= 3) tier = 'RECENT';
        else if (daysSince <= 7) tier = 'OCCASIONAL';
        else tier = 'INACTIVE';
    }

    const dd = String(lastDate.getDate()).padStart(2, '0');
    const mm = String(lastDate.getMonth() + 1).padStart(2, '0');
    const yyyy = lastDate.getFullYear();
    const hh = String(lastDate.getHours()).padStart(2, '0');
    const min = String(lastDate.getMinutes()).padStart(2, '0');

    return {
        lastLoginAt: latestIso,
        lastLoginMs: latestMs,
        daysSince,
        relativeLabel,
        formattedDateTime: `${dd}/${mm}/${yyyy} ${hh}:${min}`,
        tier,
        loginCount
    };
}

export function getLoginTierStyles(tier: LoginFrequencyTier): string {
    switch (tier) {
        case 'TODAY':
            return 'bg-emerald-50 text-emerald-700 border-emerald-200/80';
        case 'RECENT':
            return 'bg-blue-50 text-blue-700 border-blue-200/80';
        case 'OCCASIONAL':
            return 'bg-amber-50 text-amber-800 border-amber-200/80';
        case 'INACTIVE':
            return 'bg-rose-50 text-rose-700 border-rose-200/80';
        default:
            return 'bg-slate-100 text-slate-600 border-slate-200/80';
    }
}
