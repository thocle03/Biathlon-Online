import clsx from 'clsx';
import { Lock, CheckCircle2, Sparkles, X, Target } from 'lucide-react';
import {
    BADGE_CATEGORY_META,
    type AthleteBadgeProgress,
    type BadgeDefinition,
    type BadgeTier,
} from '../utils/cardsAndBadges';

export const BADGE_TIER_STYLE: Record<
    BadgeTier,
    {
        label: string;
        shortLabel: string;
        icon: string;
        outerBorder: string;
        innerBg: string;
        ribbonBg: string;
        medallionRing: string;
        valueColor: string;
        barFill: string;
        pipColor: string;
        glow: string;
    }
> = {
    legend: {
        label: 'LÉGENDE',
        shortLabel: 'Légende',
        icon: '💎',
        outerBorder: 'from-cyan-300 via-fuchsia-400 to-indigo-400',
        innerBg: 'from-cyan-950/95 via-indigo-950/95 to-slate-950',
        ribbonBg: 'bg-gradient-to-r from-cyan-400/25 via-fuchsia-400/25 to-indigo-400/25 text-cyan-200 border-cyan-300/50',
        medallionRing: 'border-cyan-300/70 bg-gradient-to-br from-cyan-500/25 via-fuchsia-500/20 to-indigo-500/25 shadow-[0_0_22px_rgba(34,211,238,0.35)]',
        valueColor: 'text-cyan-200',
        barFill: 'from-cyan-400 via-fuchsia-400 to-indigo-400',
        pipColor: 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.8)]',
        glow: 'hover:shadow-[0_10px_30px_-8px_rgba(56,189,248,0.45)]',
    },
    gold: {
        label: 'OR',
        shortLabel: 'Or',
        icon: '🥇',
        outerBorder: 'from-yellow-300 via-amber-400 to-yellow-600',
        innerBg: 'from-amber-950/90 via-yellow-950/75 to-slate-950',
        ribbonBg: 'bg-amber-400/20 text-yellow-200 border-yellow-400/50',
        medallionRing: 'border-yellow-400/70 bg-gradient-to-br from-yellow-400/25 to-amber-600/20 shadow-[0_0_18px_rgba(250,204,21,0.3)]',
        valueColor: 'text-yellow-300',
        barFill: 'from-yellow-400 to-amber-500',
        pipColor: 'bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.75)]',
        glow: 'hover:shadow-[0_10px_28px_-8px_rgba(245,158,11,0.4)]',
    },
    bronze: {
        label: 'BRONZE',
        shortLabel: 'Bronze',
        icon: '🥉',
        outerBorder: 'from-amber-600 via-orange-600 to-amber-900',
        innerBg: 'from-orange-950/85 via-stone-900/95 to-slate-950',
        ribbonBg: 'bg-orange-500/20 text-orange-200 border-orange-500/45',
        medallionRing: 'border-orange-500/60 bg-gradient-to-br from-orange-500/20 to-amber-800/20 shadow-[0_0_14px_rgba(234,88,12,0.25)]',
        valueColor: 'text-orange-200',
        barFill: 'from-orange-400 to-amber-600',
        pipColor: 'bg-orange-400 shadow-[0_0_6px_rgba(251,146,60,0.7)]',
        glow: 'hover:shadow-[0_10px_24px_-8px_rgba(234,88,12,0.35)]',
    },
    locked: {
        label: 'VERROUILLÉ',
        shortLabel: 'Verrouillé',
        icon: '🔒',
        outerBorder: 'from-slate-700/70 via-slate-800/80 to-slate-700/70',
        innerBg: 'from-slate-900/95 via-slate-950/95 to-slate-950',
        ribbonBg: 'bg-slate-800/80 text-slate-400 border-slate-700',
        medallionRing: 'border-slate-700/80 bg-slate-900/80',
        valueColor: 'text-slate-400',
        barFill: 'from-slate-500 to-slate-400',
        pipColor: 'bg-slate-600',
        glow: 'hover:shadow-[0_8px_20px_-8px_rgba(148,163,184,0.25)]',
    },
};

const TIER_RANK: Record<BadgeTier, number> = {
    locked: 0,
    bronze: 1,
    gold: 2,
    legend: 3,
};

export const BadgeMiniCard = ({
    badge,
    onClick,
    compact = false,
}: {
    badge: AthleteBadgeProgress;
    onClick?: () => void;
    compact?: boolean;
}) => {
    const st = BADGE_TIER_STYLE[badge.tier];
    const isLocked = badge.tier === 'locked';
    const levelNum = TIER_RANK[badge.tier];
    const cat = BADGE_CATEGORY_META[badge.category];

    return (
        <div className="relative group">
            <button
                type="button"
                onClick={onClick}
                className={clsx(
                    'w-full text-left relative rounded-2xl p-[1.5px] bg-gradient-to-br transition-all duration-300 cursor-pointer',
                    'hover:-translate-y-1 active:scale-[0.98]',
                    st.outerBorder,
                    st.glow,
                    isLocked && 'opacity-70 hover:opacity-100'
                )}
            >
                <div
                    className={clsx(
                        'relative rounded-[14.5px] bg-gradient-to-b overflow-hidden flex flex-col justify-between h-full',
                        st.innerBg,
                        compact ? 'p-3 gap-2.5' : 'p-4 gap-3'
                    )}
                >
                    {/* Prismatic corner aura for Legend / Gold */}
                    {badge.tier === 'legend' && (
                        <>
                            <div className="pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full bg-cyan-400/20 blur-2xl" />
                            <div className="pointer-events-none absolute -bottom-10 -left-10 w-24 h-24 rounded-full bg-fuchsia-500/20 blur-2xl" />
                        </>
                    )}
                    {badge.tier === 'gold' && (
                        <div className="pointer-events-none absolute -top-10 -right-10 w-24 h-24 rounded-full bg-yellow-400/15 blur-2xl" />
                    )}

                    {/* Top Tier Ribbon & Category */}
                    <div className="relative flex items-center justify-between gap-1.5">
                        <span
                            className={clsx(
                                'inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border',
                                st.ribbonBg
                            )}
                        >
                            <span>{st.icon}</span>
                            <span>{st.label}</span>
                        </span>
                        <span className="text-[10px] text-slate-400 font-bold" title={cat.label}>
                            {cat.emoji}
                        </span>
                    </div>

                    {/* Center Emblem Medallion */}
                    <div className="relative flex flex-col items-center text-center py-1">
                        <div
                            className={clsx(
                                'relative rounded-2xl border-2 flex items-center justify-center transition-transform duration-300 group-hover:scale-110',
                                compact ? 'w-12 h-12 text-2xl' : 'w-14 h-14 text-3xl',
                                st.medallionRing
                            )}
                        >
                            <span className={clsx(isLocked && 'grayscale opacity-45 group-hover:opacity-75 transition-opacity')}>
                                {badge.emoji}
                            </span>
                            {isLocked && (
                                <span className="absolute -bottom-1.5 -right-1.5 w-5 h-5 rounded-full bg-slate-900 border border-slate-600 flex items-center justify-center text-slate-300">
                                    <Lock className="w-2.5 h-2.5" />
                                </span>
                            )}
                        </div>

                        <div
                            className={clsx(
                                'font-black tracking-tight mt-2.5 leading-tight line-clamp-1',
                                compact ? 'text-xs' : 'text-sm',
                                isLocked ? 'text-slate-300' : 'text-white'
                            )}
                        >
                            {badge.title}
                        </div>
                        <div className={clsx('text-[11px] font-bold mt-0.5 truncate max-w-full', st.valueColor)}>
                            {badge.detail && !isLocked ? badge.detail : badge.currentLabel}
                        </div>
                    </div>

                    {/* Bottom 3-Tier NBA 2K Progress Pips + Mini Progress Bar */}
                    <div className="relative space-y-1.5 pt-2 border-t border-white/[0.08]">
                        <div className="flex items-center justify-between gap-1.5">
                            <div className="flex items-center gap-1.5">
                                {(['bronze', 'gold', 'legend'] as const).map((t, idx) => {
                                    const lit = levelNum >= idx + 1;
                                    const pipCls =
                                        t === 'legend'
                                            ? 'bg-cyan-300 shadow-[0_0_8px_rgba(34,211,238,0.85)]'
                                            : t === 'gold'
                                                ? 'bg-yellow-400 shadow-[0_0_8px_rgba(250,204,21,0.8)]'
                                                : 'bg-orange-400 shadow-[0_0_6px_rgba(251,146,60,0.7)]';
                                    return (
                                        <span
                                            key={t}
                                            className={clsx(
                                                'w-2.5 h-2.5 rotate-45 rounded-[2px] transition-all',
                                                lit ? pipCls : 'bg-slate-700/80 border border-slate-600/60'
                                            )}
                                        />
                                    );
                                })}
                            </div>
                            <span className="text-[10px] font-mono font-bold text-slate-400">
                                {badge.tier === 'legend' ? 'MAX' : `${badge.progressPct}%`}
                            </span>
                        </div>
                        <div className="h-1 w-full rounded-full bg-slate-800/90 overflow-hidden">
                            <div
                                className={clsx('h-full rounded-full bg-gradient-to-r transition-all', st.barFill)}
                                style={{ width: `${badge.progressPct}%` }}
                            />
                        </div>
                    </div>
                </div>
            </button>

            {/* Quick Hover Tooltip (desktop) */}
            <div className="pointer-events-none hidden md:block absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 w-64 z-50 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                <div className="rounded-2xl bg-slate-950/95 border border-white/15 shadow-2xl p-3.5 text-left space-y-2 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-xs text-white truncate">
                            {badge.emoji} {badge.title}
                        </span>
                        <span className={clsx('text-[9px] font-black uppercase px-1.5 py-0.5 rounded border', st.ribbonBg)}>
                            {st.shortLabel}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">{badge.description}</p>
                    <div className="pt-1.5 border-t border-white/10 text-[11px]">
                        {badge.nextTier && badge.nextRequirement ? (
                            <div className="text-amber-300 font-semibold leading-snug">
                                Prochain rang ({BADGE_TIER_STYLE[badge.nextTier].shortLabel}) :{' '}
                                <span className="text-white">{badge.nextRequirement}</span>
                            </div>
                        ) : (
                            <div className="text-cyan-300 font-bold">✨ Rang Légende maximal atteint !</div>
                        )}
                    </div>
                    <div className="text-[10px] text-slate-500 font-semibold">
                        Cliquer pour voir les 3 paliers en détail →
                    </div>
                </div>
            </div>
        </div>
    );
};

export interface BadgeHolderItem {
    id: number;
    firstName: string;
    tier: 'bronze' | 'gold' | 'legend';
    currentLabel: string;
}

export const BadgeInspectorModal = ({
    badge,
    athleteName,
    holders,
    onClose,
    onNavigateAthlete,
}: {
    badge: AthleteBadgeProgress | (BadgeDefinition & { tier?: BadgeTier; currentLabel?: string; progressPct?: number; nextTier?: 'bronze' | 'gold' | 'legend' | null; nextRequirement?: string | null });
    athleteName?: string;
    holders?: BadgeHolderItem[];
    onClose: () => void;
    onNavigateAthlete?: (id: number) => void;
}) => {
    const tier: BadgeTier = badge.tier || 'locked';
    const st = BADGE_TIER_STYLE[tier];
    const levelNum = TIER_RANK[tier];
    const cat = BADGE_CATEGORY_META[badge.category];

    return (
        <div
            onClick={onClose}
            className="fixed inset-0 z-[200] bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4 overflow-y-auto"
        >
            <div
                onClick={e => e.stopPropagation()}
                className="w-full max-w-xl rounded-3xl p-[2px] bg-gradient-to-br shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
                style={{
                    backgroundImage:
                        tier === 'legend'
                            ? 'linear-gradient(135deg, #67e8f9, #e879f9, #818cf8)'
                            : tier === 'gold'
                                ? 'linear-gradient(135deg, #fde047, #f59e0b, #b45309)'
                                : tier === 'bronze'
                                    ? 'linear-gradient(135deg, #ea580c, #d97706, #78350f)'
                                    : 'linear-gradient(135deg, #475569, #334155)',
                }}
            >
                <div className={clsx('rounded-[22px] bg-gradient-to-b p-6 space-y-5 relative overflow-hidden', st.innerBg)}>
                    <button
                        type="button"
                        onClick={onClose}
                        className="absolute top-4 right-4 p-2 rounded-xl bg-white/10 hover:bg-white/20 text-slate-200 transition-colors cursor-pointer"
                        aria-label="Fermer"
                    >
                        <X className="w-5 h-5" />
                    </button>

                    {/* Hero Header */}
                    <div className="flex items-center gap-4 pr-10">
                        <div
                            className={clsx(
                                'w-20 h-20 rounded-2xl border-2 flex items-center justify-center text-4xl shrink-0 relative',
                                st.medallionRing
                            )}
                        >
                            <span className={clsx(tier === 'locked' && 'grayscale opacity-50')}>{badge.emoji}</span>
                            {tier === 'locked' && (
                                <span className="absolute -bottom-2 -right-2 w-7 h-7 rounded-full bg-slate-900 border border-slate-600 flex items-center justify-center text-slate-300">
                                    <Lock className="w-3.5 h-3.5" />
                                </span>
                            )}
                        </div>
                        <div className="space-y-1.5 min-w-0">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className={clsx('inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border', st.ribbonBg)}>
                                    {st.icon} {st.label}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-300">
                                    {cat.emoji} {cat.label}
                                </span>
                            </div>
                            <h2 className="text-2xl font-black text-white leading-tight">{badge.title}</h2>
                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed">{badge.description}</p>
                        </div>
                    </div>

                    {/* Athlete Current Progress */}
                    {athleteName && badge.currentLabel && (
                        <div className="p-4 rounded-2xl bg-black/35 border border-white/10 space-y-2.5">
                            <div className="flex items-center justify-between gap-2 text-xs">
                                <span className="font-bold text-slate-300">
                                    Progression de <span className="text-white font-black">{athleteName}</span>
                                </span>
                                <span className={clsx('font-mono font-black text-sm', st.valueColor)}>
                                    {badge.currentLabel}
                                </span>
                            </div>
                            <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                                <div
                                    className={clsx('h-full rounded-full bg-gradient-to-r transition-all', st.barFill)}
                                    style={{ width: `${badge.progressPct ?? 0}%` }}
                                />
                            </div>
                            <div className="flex items-center justify-between text-[11px]">
                                {badge.nextTier && badge.nextRequirement ? (
                                    <span className="text-amber-300 font-semibold flex items-center gap-1.5">
                                        <Target className="w-3.5 h-3.5 shrink-0" />
                                        Prochain palier ({BADGE_TIER_STYLE[badge.nextTier].shortLabel}) : {badge.nextRequirement}
                                    </span>
                                ) : (
                                    <span className="text-cyan-300 font-bold flex items-center gap-1.5">
                                        <Sparkles className="w-3.5 h-3.5 shrink-0" />
                                        Palier Légende maximal débloqué !
                                    </span>
                                )}
                                <span className="font-mono font-bold text-slate-400 shrink-0 ml-2">
                                    {badge.progressPct ?? 0}%
                                </span>
                            </div>
                        </div>
                    )}

                    {/* All 3 Tiers Breakdown */}
                    <div className="space-y-2.5">
                        <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                            Les 3 Paliers à Débloquer
                        </div>
                        {badge.tiers.map((rule, idx) => {
                            const rSt = BADGE_TIER_STYLE[rule.tier];
                            const unlocked = athleteName ? levelNum >= idx + 1 : false;
                            const isNext = athleteName ? badge.nextTier === rule.tier : false;

                            return (
                                <div
                                    key={rule.tier}
                                    className={clsx(
                                        'p-3.5 rounded-2xl border flex items-center justify-between gap-3 transition-all',
                                        unlocked
                                            ? 'bg-emerald-500/10 border-emerald-400/40'
                                            : isNext
                                                ? 'bg-amber-500/10 border-amber-400/40'
                                                : 'bg-white/[0.04] border-white/10'
                                    )}
                                >
                                    <div className="flex items-center gap-3 min-w-0">
                                        <span
                                            className={clsx(
                                                'px-2.5 py-1 rounded-xl text-[11px] font-black uppercase tracking-wider border shrink-0',
                                                rSt.ribbonBg
                                            )}
                                        >
                                            {rSt.icon} {rSt.shortLabel}
                                        </span>
                                        <span className={clsx('text-xs sm:text-sm font-semibold leading-snug', unlocked ? 'text-white' : 'text-slate-300')}>
                                            {rule.requirement}
                                        </span>
                                    </div>
                                    {athleteName && (
                                        <div className="shrink-0">
                                            {unlocked ? (
                                                <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-emerald-500/20 text-emerald-300 text-[10px] font-black uppercase">
                                                    <CheckCircle2 className="w-3.5 h-3.5" /> Obtenu
                                                </span>
                                            ) : isNext ? (
                                                <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 text-[10px] font-black uppercase">
                                                    Objectif
                                                </span>
                                            ) : (
                                                <Lock className="w-4 h-4 text-slate-500" />
                                            )}
                                        </div>
                                    )}
                                </div>
                            );
                        })}
                    </div>

                    {/* Optional Holders List (used in Global Catalog on AthleteCards) */}
                    {holders && (
                        <div className="space-y-2.5 pt-2 border-t border-white/10">
                            <div className="text-[11px] font-black uppercase tracking-wider text-slate-400">
                                Détenteurs sur le circuit ({holders.length})
                            </div>
                            {holders.length === 0 ? (
                                <div className="text-xs text-slate-500 italic">Personne ne l&apos;a encore débloqué.</div>
                            ) : (
                                <div className="flex flex-wrap gap-2">
                                    {holders.map(h => {
                                        const hSt = BADGE_TIER_STYLE[h.tier];
                                        return (
                                            <button
                                                key={h.id}
                                                type="button"
                                                onClick={() => onNavigateAthlete?.(h.id)}
                                                className={clsx(
                                                    'px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 hover:scale-105 transition-transform cursor-pointer',
                                                    hSt.ribbonBg
                                                )}
                                                title={h.currentLabel}
                                            >
                                                <span>{hSt.icon}</span>
                                                <span className="text-white">{h.firstName}</span>
                                                <span className="text-[10px] opacity-80 font-mono">({h.currentLabel})</span>
                                            </button>
                                        );
                                    })}
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};
