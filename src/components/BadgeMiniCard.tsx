import { useId } from 'react';
import clsx from 'clsx';
import { Lock, CheckCircle2, Sparkles, X, Target } from 'lucide-react';
import {
    BADGE_CATEGORY_META,
    type AthleteBadgeProgress,
    type BadgeDefinition,
    type BadgeTier,
} from '../utils/cardsAndBadges';
import { BadgeArtwork } from './BadgeArtworks';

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
        artColor: string;
        shieldBorder1: string;
        shieldBorder2: string;
        shieldBorder3: string;
        shieldBgTop: string;
        shieldBgBot: string;
        shieldGlow: string;
    }
> = {
    legend: {
        label: 'LÉGENDE',
        shortLabel: 'Légende',
        icon: '💎',
        outerBorder: 'from-cyan-300 via-fuchsia-400 to-indigo-400',
        innerBg: 'from-cyan-950/95 via-indigo-950/95 to-slate-950',
        ribbonBg: 'bg-gradient-to-r from-cyan-400/25 via-fuchsia-400/25 to-indigo-400/25 text-cyan-200 border-cyan-300/50',
        medallionRing: 'border-cyan-300/70 bg-gradient-to-br from-cyan-500/25 via-fuchsia-500/20 to-indigo-500/25',
        valueColor: 'text-cyan-200',
        barFill: 'from-cyan-400 via-fuchsia-400 to-indigo-400',
        artColor: 'text-cyan-100 drop-shadow-[0_0_9px_rgba(103,232,249,0.85)]',
        shieldBorder1: '#67e8f9',
        shieldBorder2: '#e879f9',
        shieldBorder3: '#818cf8',
        shieldBgTop: '#164e63',
        shieldBgBot: '#090d24',
        shieldGlow: 'drop-shadow-[0_0_14px_rgba(56,189,248,0.45)] group-hover:drop-shadow-[0_0_20px_rgba(232,121,249,0.65)]',
    },
    gold: {
        label: 'OR',
        shortLabel: 'Or',
        icon: '🥇',
        outerBorder: 'from-yellow-300 via-amber-400 to-yellow-600',
        innerBg: 'from-amber-950/90 via-yellow-950/75 to-slate-950',
        ribbonBg: 'bg-amber-400/20 text-yellow-200 border-yellow-400/50',
        medallionRing: 'border-yellow-400/70 bg-gradient-to-br from-yellow-400/25 to-amber-600/20',
        valueColor: 'text-yellow-300',
        barFill: 'from-yellow-400 to-amber-500',
        artColor: 'text-yellow-100 drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]',
        shieldBorder1: '#fef08a',
        shieldBorder2: '#f59e0b',
        shieldBorder3: '#b45309',
        shieldBgTop: '#5c3409',
        shieldBgBot: '#140c03',
        shieldGlow: 'drop-shadow-[0_0_12px_rgba(245,158,11,0.42)] group-hover:drop-shadow-[0_0_18px_rgba(253,224,71,0.6)]',
    },
    bronze: {
        label: 'BRONZE',
        shortLabel: 'Bronze',
        icon: '🥉',
        outerBorder: 'from-amber-600 via-orange-600 to-amber-900',
        innerBg: 'from-orange-950/85 via-stone-900/95 to-slate-950',
        ribbonBg: 'bg-orange-500/20 text-orange-200 border-orange-500/45',
        medallionRing: 'border-orange-500/60 bg-gradient-to-br from-orange-500/20 to-amber-800/20',
        valueColor: 'text-orange-200',
        barFill: 'from-orange-400 to-amber-600',
        artColor: 'text-orange-200 drop-shadow-[0_0_6px_rgba(234,88,12,0.65)]',
        shieldBorder1: '#fdba74',
        shieldBorder2: '#ea580c',
        shieldBorder3: '#7c2d12',
        shieldBgTop: '#431908',
        shieldBgBot: '#120804',
        shieldGlow: 'drop-shadow-[0_0_10px_rgba(234,88,12,0.35)] group-hover:drop-shadow-[0_0_15px_rgba(251,146,60,0.55)]',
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
        artColor: 'text-slate-500 opacity-55 group-hover:opacity-80',
        shieldBorder1: '#64748b',
        shieldBorder2: '#334155',
        shieldBorder3: '#1e293b',
        shieldBgTop: '#1e293b',
        shieldBgBot: '#090d16',
        shieldGlow: 'drop-shadow-[0_2px_6px_rgba(0,0,0,0.6)]',
    },
};

const TIER_RANK: Record<BadgeTier, number> = {
    locked: 0,
    bronze: 1,
    gold: 2,
    legend: 3,
};

/**
 * Pure NBA-2K-style metallic pentagon shield crest with bespoke vector artwork inside.
 * Reusable at any size: tiny (leaderboard/catalog), medium (mini-card), or large (inspector modal).
 */
export const BadgeShieldEmblem = ({
    badgeId,
    tier,
    size = 'md',
}: {
    badgeId: string;
    tier: BadgeTier;
    size?: 'xs' | 'card-xs' | 'card-sm' | 'card-md' | 'card-lg' | 'sm' | 'md' | 'lg';
}) => {
    const uid = useId().replace(/:/g, '');
    const st = BADGE_TIER_STYLE[tier];
    const isLocked = tier === 'locked';

    const dims =
        size === 'xs'
            ? { box: 'w-8 h-9', art: 'w-4 h-4 -mt-1' }
            : size === 'card-xs'
                ? { box: 'w-[36px] h-[42px]', art: 'w-[19px] h-[19px] -mt-1' }
                : size === 'card-sm'
                    ? { box: 'w-[40px] h-[46px]', art: 'w-[21px] h-[21px] -mt-1' }
                    : size === 'card-md'
                        ? { box: 'w-[48px] h-[55px]', art: 'w-[25px] h-[25px] -mt-1.5' }
                        : size === 'card-lg'
                            ? { box: 'w-[58px] h-[66px]', art: 'w-[30px] h-[30px] -mt-2' }
                            : size === 'sm'
                                ? { box: 'w-[68px] h-[78px]', art: 'w-9 h-9 -mt-2' }
                                : size === 'md'
                                    ? { box: 'w-[84px] h-[96px]', art: 'w-11 h-11 -mt-2.5' }
                                    : { box: 'w-[116px] h-[132px]', art: 'w-16 h-16 -mt-3' };

    return (
        <div className={clsx('relative flex items-center justify-center shrink-0 select-none transition-all duration-300', dims.box, st.shieldGlow)}>
            {/* Pentagon Metallic Shield SVG */}
            <svg viewBox="0 0 100 114" className="absolute inset-0 w-full h-full" fill="none">
                <defs>
                    <linearGradient id={`border-${uid}`} x1="0%" y1="0%" x2="100%" y2="100%">
                        <stop offset="0%" stopColor={st.shieldBorder1} />
                        <stop offset="50%" stopColor={st.shieldBorder2} />
                        <stop offset="100%" stopColor={st.shieldBorder3} />
                    </linearGradient>
                    <linearGradient id={`bg-${uid}`} x1="50%" y1="0%" x2="50%" y2="100%">
                        <stop offset="0%" stopColor={st.shieldBgTop} />
                        <stop offset="100%" stopColor={st.shieldBgBot} />
                    </linearGradient>
                    <linearGradient id={`gloss-${uid}`} x1="0%" y1="0%" x2="100%" y2="85%">
                        <stop offset="0%" stopColor="#ffffff" stopOpacity={isLocked ? '0.07' : '0.26'} />
                        <stop offset="48%" stopColor="#ffffff" stopOpacity="0.03" />
                        <stop offset="100%" stopColor="#ffffff" stopOpacity="0" />
                    </linearGradient>
                    <clipPath id={`clip-${uid}`}>
                        <path d="M13 10 H87 V73 L50 103 L13 73 Z" />
                    </clipPath>
                </defs>

                {/* Outer Metallic Rim */}
                <path
                    d="M8 5 H92 V75 L50 110 L8 75 Z"
                    fill={`url(#border-${uid})`}
                />

                {/* Dark Bevel Gap */}
                <path
                    d="M11.5 8.5 H88.5 V73.5 L50 105.5 L11.5 73.5 Z"
                    fill="#020617"
                    fillOpacity="0.82"
                />

                {/* Inner Shield Body */}
                <path
                    d="M13 10 H87 V73 L50 103 L13 73 Z"
                    fill={`url(#bg-${uid})`}
                />

                {/* Collector-Style Faceted Crystal Geometry & Prism Shards inside Shield */}
                <g clipPath={`url(#clip-${uid})`}>
                    <polygon
                        points="50,10 87,32 50,58 13,32"
                        fill={tier === 'legend' ? '#67e8f9' : tier === 'gold' ? '#fde047' : tier === 'bronze' ? '#fb923c' : '#94a3b8'}
                        fillOpacity={isLocked ? '0.04' : '0.13'}
                    />
                    <polygon
                        points="13,10 50,10 13,52"
                        fill="#ffffff"
                        fillOpacity={isLocked ? '0.03' : '0.10'}
                    />
                    <polygon
                        points="87,10 50,10 87,52"
                        fill={tier === 'legend' ? '#e879f9' : tier === 'gold' ? '#f59e0b' : tier === 'bronze' ? '#c2410c' : '#475569'}
                        fillOpacity={isLocked ? '0.04' : '0.16'}
                    />
                    <polygon
                        points="13,73 50,58 50,103"
                        fill={tier === 'legend' ? '#38bdf8' : tier === 'gold' ? '#fbbf24' : tier === 'bronze' ? '#ea580c' : '#334155'}
                        fillOpacity={isLocked ? '0.04' : '0.11'}
                    />
                    <polygon
                        points="87,73 50,58 50,103"
                        fill={tier === 'legend' ? '#a855f7' : tier === 'gold' ? '#d97706' : tier === 'bronze' ? '#9a3412' : '#1e293b'}
                        fillOpacity={isLocked ? '0.03' : '0.14'}
                    />
                    {/* Crisp Geometric Facet Lines */}
                    <path
                        d="M13 32L50 58L87 32M50 10V103M13 73L50 58L87 73"
                        stroke={st.shieldBorder1}
                        strokeOpacity={isLocked ? '0.08' : '0.22'}
                        strokeWidth="0.9"
                    />
                    {/* Center Radial Spotlight behind artwork */}
                    <circle
                        cx="50"
                        cy="52"
                        r="26"
                        fill={tier === 'legend' ? '#22d3ee' : tier === 'gold' ? '#facc15' : tier === 'bronze' ? '#f97316' : '#64748b'}
                        fillOpacity={isLocked ? '0.04' : '0.18'}
                    />
                    {/* Diagonal Gloss Sweep */}
                    <polygon points="8,6 70,6 20,86 8,70" fill={`url(#gloss-${uid})`} />
                    {tier === 'legend' && (
                        <>
                            <polygon points="56,6 92,6 92,48 34,104" fill="#e879f9" fillOpacity="0.13" />
                            <circle cx="24" cy="22" r="1.4" fill="#ffffff" fillOpacity="0.8" />
                            <circle cx="77" cy="28" r="1.2" fill="#a5f3fc" fillOpacity="0.85" />
                            <circle cx="72" cy="70" r="1.3" fill="#f0abfc" fillOpacity="0.75" />
                        </>
                    )}
                    {tier === 'gold' && (
                        <>
                            <circle cx="25" cy="22" r="1.3" fill="#fef08a" fillOpacity="0.75" />
                            <circle cx="76" cy="27" r="1.1" fill="#ffffff" fillOpacity="0.7" />
                        </>
                    )}
                </g>

                {/* Subtle Inner Metallic Hairline */}
                <path
                    d="M16 13 H84 V71.5 L50 99 L16 71.5 Z"
                    stroke={`url(#border-${uid})`}
                    strokeOpacity={isLocked ? '0.28' : '0.68'}
                    strokeWidth="1.5"
                />

                {/* Top metallic notch accent */}
                <rect x="34" y="5" width="32" height="3.2" rx="1.6" fill="#ffffff" fillOpacity={isLocked ? '0.15' : '0.65'} />
            </svg>

            {/* Bespoke Vector Artwork Centered Inside Shield */}
            <div className={clsx('relative z-10 flex items-center justify-center transition-transform duration-300 group-hover:scale-105', st.artColor)}>
                <BadgeArtwork badgeId={badgeId} className={dims.art} />
            </div>

            {/* Subtle Lock Dot on Bottom Tip when Locked */}
            {isLocked && size !== 'xs' && (
                <span className="absolute bottom-1 left-1/2 -translate-x-1/2 z-20 w-4 h-4 rounded-full bg-slate-900 border border-slate-600 flex items-center justify-center text-slate-300">
                    <Lock className="w-2.5 h-2.5" />
                </span>
            )}
        </div>
    );
};

/**
 * Compact NBA-2K-style Badge Shield Mini-Card:
 * Narrow, crisp, title on top, metallic pentagon crest with vector artwork in center, 3-tier pips below.
 */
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

    return (
        <div className="relative group flex justify-center">
            <button
                type="button"
                onClick={onClick}
                className={clsx(
                    'relative rounded-2xl p-[1.5px] bg-gradient-to-br transition-all duration-300 cursor-pointer',
                    'hover:-translate-y-1 active:scale-[0.97]',
                    compact ? 'w-full max-w-[122px]' : 'w-full max-w-[136px]',
                    isLocked
                        ? 'from-slate-700/60 via-slate-800/70 to-slate-700/60 opacity-75 hover:opacity-100'
                        : badge.tier === 'legend'
                            ? 'from-cyan-300 via-fuchsia-300 to-emerald-300 shadow-[0_0_24px_rgba(56,189,248,0.28),0_0_12px_rgba(217,70,239,0.2)] hover:shadow-[0_0_32px_rgba(56,189,248,0.45),0_0_18px_rgba(232,121,249,0.32)]'
                            : badge.tier === 'gold'
                                ? 'from-yellow-200 via-amber-400 to-yellow-600 shadow-[0_0_20px_rgba(245,158,11,0.22)] hover:shadow-[0_0_28px_rgba(250,204,21,0.38)]'
                                : 'from-orange-300 via-amber-600 to-orange-900 shadow-[0_0_16px_rgba(217,119,6,0.18)] hover:shadow-[0_0_24px_rgba(234,88,12,0.32)]'
                )}
            >
                <div
                    className={clsx(
                        'relative rounded-[14.5px] overflow-hidden flex flex-col items-center text-center bg-gradient-to-b border',
                        compact ? 'px-2 py-2.5 gap-1.5' : 'px-2.5 py-3 gap-2',
                        isLocked
                            ? 'from-slate-900 via-slate-950 to-slate-950 border-white/5'
                            : badge.tier === 'legend'
                                ? 'from-sky-950 via-indigo-950 to-slate-950 border-cyan-200/35'
                                : badge.tier === 'gold'
                                    ? 'from-amber-950 via-yellow-950/90 to-slate-950 border-yellow-300/30'
                                    : 'from-orange-950 via-stone-950 to-slate-950 border-amber-500/25'
                    )}
                >
                    {/* Collector Card Background Facets + Ambient Glow Orbs */}
                    <svg
                        viewBox="0 0 120 170"
                        preserveAspectRatio="none"
                        className="pointer-events-none absolute inset-0 w-full h-full"
                        fill="none"
                    >
                        <polygon
                            points="0,0 120,0 60,62"
                            fill={badge.tier === 'legend' ? 'rgba(103,232,249,0.14)' : badge.tier === 'gold' ? 'rgba(253,224,71,0.11)' : badge.tier === 'bronze' ? 'rgba(251,146,60,0.09)' : 'rgba(148,163,184,0.04)'}
                        />
                        <polygon
                            points="0,170 60,104 120,170"
                            fill={badge.tier === 'legend' ? 'rgba(217,70,239,0.14)' : badge.tier === 'gold' ? 'rgba(217,119,6,0.12)' : badge.tier === 'bronze' ? 'rgba(154,52,18,0.10)' : 'rgba(51,65,85,0.05)'}
                        />
                        <path
                            d="M0 44L60 85L120 44M0 128L60 85L120 128"
                            stroke={badge.tier === 'legend' ? 'rgba(165,243,252,0.22)' : badge.tier === 'gold' ? 'rgba(253,224,71,0.18)' : badge.tier === 'bronze' ? 'rgba(253,186,116,0.14)' : 'rgba(148,163,184,0.07)'}
                            strokeWidth="0.9"
                        />
                    </svg>

                    {!isLocked && (
                        <>
                            <div
                                className={clsx(
                                    'pointer-events-none absolute -top-8 -right-8 w-20 h-20 rounded-full blur-2xl',
                                    badge.tier === 'legend'
                                        ? 'bg-cyan-400/30'
                                        : badge.tier === 'gold'
                                            ? 'bg-yellow-400/25'
                                            : 'bg-orange-500/20'
                                )}
                            />
                            <div
                                className={clsx(
                                    'pointer-events-none absolute -bottom-8 -left-8 w-20 h-20 rounded-full blur-2xl',
                                    badge.tier === 'legend'
                                        ? 'bg-fuchsia-500/30'
                                        : badge.tier === 'gold'
                                            ? 'bg-amber-600/20'
                                            : 'bg-amber-800/20'
                                )}
                            />
                        </>
                    )}

                    {/* Condensed Uppercase 2K Badge Title on Top */}
                    <div
                        className={clsx(
                            'relative z-10 font-black uppercase tracking-tight leading-tight line-clamp-2 min-h-[24px] flex items-center justify-center px-0.5 drop-shadow-sm',
                            compact ? 'text-[10px]' : 'text-[10.5px]',
                            isLocked ? 'text-slate-400' : 'text-white'
                        )}
                    >
                        {badge.title}
                    </div>

                    {/* Iconic Metallic 2K Shield Crest */}
                    <div className="relative z-10">
                        <BadgeShieldEmblem badgeId={badge.id} tier={badge.tier} size={compact ? 'sm' : 'md'} />
                    </div>

                    {/* Compact Value + 3-Tier Diamond Pips */}
                    <div className="relative z-10 w-full space-y-1 pt-0.5">
                        <div className={clsx('text-[10px] font-bold truncate px-0.5', st.valueColor)}>
                            {badge.currentLabel}
                        </div>
                        <div className="flex items-center justify-center gap-1.5">
                            {(['bronze', 'gold', 'legend'] as const).map((t, idx) => {
                                const lit = levelNum >= idx + 1;
                                const pipCls =
                                    t === 'legend'
                                        ? 'bg-cyan-300 shadow-[0_0_7px_rgba(34,211,238,0.9)]'
                                        : t === 'gold'
                                            ? 'bg-yellow-400 shadow-[0_0_7px_rgba(250,204,21,0.85)]'
                                            : 'bg-orange-400 shadow-[0_0_6px_rgba(251,146,60,0.8)]';
                                return (
                                    <span
                                        key={t}
                                        className={clsx(
                                            'w-2 h-2 rotate-45 rounded-[1.5px]',
                                            lit ? pipCls : 'bg-slate-700/80 border border-slate-600/60'
                                        )}
                                    />
                                );
                            })}
                        </div>
                    </div>
                </div>
            </button>

            {/* Quick Hover Tooltip (desktop) */}
            <div className="pointer-events-none hidden md:block absolute left-1/2 -translate-x-1/2 bottom-full mb-2.5 w-60 z-50 opacity-0 translate-y-1 group-hover:opacity-100 group-hover:translate-y-0 transition-all duration-200">
                <div className="rounded-2xl bg-slate-950/95 border border-white/15 shadow-2xl p-3 text-left space-y-1.5 backdrop-blur-md">
                    <div className="flex items-center justify-between gap-2">
                        <span className="font-black text-xs text-white truncate">{badge.title}</span>
                        <span className={clsx('text-[9px] font-black uppercase px-1.5 py-0.5 rounded border shrink-0', st.ribbonBg)}>
                            {st.shortLabel}
                        </span>
                    </div>
                    <p className="text-[11px] text-slate-300 leading-snug">{badge.description}</p>
                    <div className="pt-1.5 border-t border-white/10 text-[11px]">
                        {badge.nextTier && badge.nextRequirement ? (
                            <div className="text-amber-300 font-semibold leading-snug">
                                Rang {BADGE_TIER_STYLE[badge.nextTier].shortLabel} :{' '}
                                <span className="text-white">{badge.nextRequirement}</span>
                            </div>
                        ) : (
                            <div className="text-cyan-300 font-bold">Rang Légende maximal atteint !</div>
                        )}
                    </div>
                    <div className="text-[10px] text-slate-500 font-semibold">
                        Cliquer pour les 3 paliers →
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
    badge:
        | AthleteBadgeProgress
        | (BadgeDefinition & {
              tier?: BadgeTier;
              currentLabel?: string;
              progressPct?: number;
              nextTier?: 'bronze' | 'gold' | 'legend' | null;
              nextRequirement?: string | null;
          });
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
                className="w-full max-w-xl rounded-3xl p-[2px] shadow-2xl my-auto animate-in fade-in zoom-in-95 duration-200"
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

                    {/* Hero Header with Large 2K Shield Crest */}
                    <div className="flex flex-col sm:flex-row items-center sm:items-center gap-5 pr-6">
                        <BadgeShieldEmblem badgeId={badge.id} tier={tier} size="lg" />
                        <div className="space-y-2 text-center sm:text-left min-w-0">
                            <div className="flex flex-wrap items-center justify-center sm:justify-start gap-2">
                                <span className={clsx('inline-flex items-center gap-1 px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border', st.ribbonBg)}>
                                    {st.icon} {st.label}
                                </span>
                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-300">
                                    {cat.label}
                                </span>
                            </div>
                            <h2 className="text-2xl font-black text-white uppercase tracking-tight leading-tight">
                                {badge.title}
                            </h2>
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

                    {/* Optional Holders List (Global Catalog) */}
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
