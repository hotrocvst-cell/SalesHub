import React from 'react';
import { Filter } from 'lucide-react';
import type { AssessmentGroupKey } from '../utils/dailyRemainingUtils';

interface AssessmentGroupFilterBarProps {
    selectedGroups: AssessmentGroupKey[];
    onChange: (groups: AssessmentGroupKey[]) => void;
    counts: Record<AssessmentGroupKey, number>;
    filterHint?: string;
}

const GROUP_OPTIONS: Array<{
    key: AssessmentGroupKey;
    label: string;
    activeClass: string;
    idleClass: string;
}> = [
    {
        key: 'NEAR',
        label: '⚡ Cận đích (80-99%)',
        activeClass: 'bg-amber-700 text-white border-amber-800 shadow-sm',
        idleClass: 'bg-amber-50 text-amber-900 border-amber-200 hover:bg-amber-100',
    },
    {
        key: 'SPEED',
        label: '🔥 Tăng tốc (50-79%)',
        activeClass: 'bg-orange-700 text-white border-orange-800 shadow-sm',
        idleClass: 'bg-orange-50 text-orange-900 border-orange-200 hover:bg-orange-100',
    },
    {
        key: 'ALERT',
        label: '🚨 Chậm (<50%)',
        activeClass: 'bg-rose-700 text-white border-rose-800 shadow-sm',
        idleClass: 'bg-rose-50 text-rose-900 border-rose-200 hover:bg-rose-100',
    },
    {
        key: 'PASS',
        label: '✅ Đạt (≥100%)',
        activeClass: 'bg-emerald-700 text-white border-emerald-800 shadow-sm',
        idleClass: 'bg-emerald-50 text-emerald-900 border-emerald-200 hover:bg-emerald-100',
    },
];

export default function AssessmentGroupFilterBar({
    selectedGroups,
    onChange,
    counts,
    filterHint,
}: AssessmentGroupFilterBarProps) {
    const isAll = selectedGroups.length === 0;
    const isChanceOnly =
        selectedGroups.length === 2 &&
        selectedGroups.includes('NEAR') &&
        selectedGroups.includes('SPEED');

    const toggleGroup = (key: AssessmentGroupKey) => {
        if (selectedGroups.includes(key)) {
            onChange(selectedGroups.filter((g) => g !== key));
        } else {
            onChange([...selectedGroups, key]);
        }
    };

    return (
        <div
            className="flex flex-wrap items-center gap-1.5 px-1 pt-0.5 text-[11px]"
            data-html2canvas-ignore="true"
            data-export-ignore="true"
        >
            <span className="inline-flex items-center gap-1 font-bold text-slate-600 mr-0.5">
                <Filter className="w-3 h-3 text-slate-500" aria-hidden="true" />
                <span>Lọc nhóm{filterHint ? ` (${filterHint})` : ''}:</span>
            </span>

            <button
                type="button"
                aria-pressed={isAll}
                onClick={() => onChange([])}
                className={`px-2 py-1 rounded-lg border font-bold transition cursor-pointer ${
                    isAll
                        ? 'bg-slate-900 text-white border-slate-900 shadow-sm'
                        : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-100'
                }`}
            >
                Tất cả ({counts.PASS + counts.NEAR + counts.SPEED + counts.ALERT})
            </button>

            <button
                type="button"
                aria-pressed={isChanceOnly}
                onClick={() => onChange(isChanceOnly ? [] : ['NEAR', 'SPEED'])}
                className={`px-2 py-1 rounded-lg border font-bold transition cursor-pointer ${
                    isChanceOnly
                        ? 'bg-indigo-700 text-white border-indigo-800 shadow-sm'
                        : 'bg-indigo-50 text-indigo-900 border-indigo-200 hover:bg-indigo-100'
                }`}
                title="Tập trung các ngành hàng còn cơ hội về đích (50% - 99%), bỏ qua nhóm <50% và đã đạt"
            >
                🎯 Còn cơ hội (50-99%) ({counts.NEAR + counts.SPEED})
            </button>

            {GROUP_OPTIONS.map((opt) => {
                const active = selectedGroups.includes(opt.key);
                return (
                    <button
                        key={opt.key}
                        type="button"
                        aria-pressed={active}
                        onClick={() => toggleGroup(opt.key)}
                        className={`px-2 py-1 rounded-lg border font-bold transition cursor-pointer ${
                            active ? opt.activeClass : opt.idleClass
                        }`}
                    >
                        {opt.label} ({counts[opt.key]})
                    </button>
                );
            })}
        </div>
    );
}
