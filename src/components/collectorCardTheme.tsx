import clsx from 'clsx';
import type { CardTier } from '../utils/cardsAndBadges';

export const TIER_STYLES: Record<CardTier, {
    outerRing: string;
    innerFrame: string;
    bg: string;
    ovrText: string;
    pill: string;
    pillPrefix: string;
    statVal: string;
    glowTop: string;
    glowBottom: string;
    divider: string;
    avatarRing: string;
    facetStroke: string;
    facetFill: string;
    downloadBtn: string;
}> = {
    legend: {
        outerRing: 'from-cyan-300 via-fuchsia-300 to-emerald-300 shadow-[0_0_42px_rgba(56,189,248,0.38),0_0_22px_rgba(217,70,239,0.24)] hover:shadow-[0_0_55px_rgba(56,189,248,0.52),0_0_30px_rgba(232,121,249,0.35)]',
        innerFrame: 'border-cyan-200/45',
        bg: 'from-sky-950 via-indigo-950 to-slate-950',
        ovrText: 'bg-clip-text text-transparent bg-gradient-to-br from-white via-cyan-200 to-fuchsia-300',
        pill: 'bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300 text-slate-950 shadow-md shadow-cyan-300/40',
        pillPrefix: '💎 ',
        statVal: 'text-cyan-100',
        glowTop: 'bg-cyan-400/40',
        glowBottom: 'bg-fuchsia-500/35',
        divider: 'from-cyan-400/0 via-fuchsia-300/80 to-emerald-300/0',
        avatarRing: 'border-cyan-200 shadow-[0_0_28px_rgba(103,232,249,0.48),0_0_16px_rgba(232,121,249,0.35)]',
        facetStroke: 'rgba(224,242,254,0.36)',
        facetFill: 'rgba(56,189,248,0.18)',
        downloadBtn: 'bg-gradient-to-r from-cyan-400/20 via-fuchsia-400/20 to-emerald-400/20 hover:from-cyan-400/35 hover:via-fuchsia-400/35 hover:to-emerald-400/35 border-cyan-200/50 text-white',
    },
    gold: {
        outerRing: 'from-yellow-200 via-amber-400 to-yellow-700 shadow-[0_10px_35px_rgba(234,179,8,0.22)]',
        innerFrame: 'border-yellow-300/30',
        bg: 'from-amber-950 via-yellow-950/90 to-slate-950',
        ovrText: 'bg-clip-text text-transparent bg-gradient-to-b from-yellow-100 via-yellow-300 to-amber-500',
        pill: 'bg-gradient-to-r from-yellow-500/30 to-amber-500/30 text-yellow-200 border border-yellow-400/50',
        pillPrefix: '★ ',
        statVal: 'text-yellow-300',
        glowTop: 'bg-yellow-400/25',
        glowBottom: 'bg-amber-600/20',
        divider: 'from-transparent via-yellow-400/65 to-transparent',
        avatarRing: 'border-yellow-400/70 shadow-[0_0_20px_rgba(250,204,21,0.25)]',
        facetStroke: 'rgba(253,224,71,0.16)',
        facetFill: 'rgba(250,204,21,0.08)',
        downloadBtn: 'bg-yellow-500/15 hover:bg-yellow-500/30 border-yellow-400/35 text-yellow-100',
    },
    silver: {
        outerRing: 'from-white via-slate-300 to-slate-600 shadow-[0_10px_30px_rgba(148,163,184,0.16)]',
        innerFrame: 'border-slate-200/25',
        bg: 'from-slate-800 via-slate-900 to-slate-950',
        ovrText: 'bg-clip-text text-transparent bg-gradient-to-b from-white via-slate-200 to-slate-400',
        pill: 'bg-slate-200/15 text-slate-100 border border-slate-300/40',
        pillPrefix: '◆ ',
        statVal: 'text-slate-100',
        glowTop: 'bg-slate-200/20',
        glowBottom: 'bg-slate-500/15',
        divider: 'from-transparent via-slate-300/55 to-transparent',
        avatarRing: 'border-slate-300/60 shadow-[0_0_16px_rgba(203,213,225,0.2)]',
        facetStroke: 'rgba(226,232,240,0.14)',
        facetFill: 'rgba(226,232,240,0.06)',
        downloadBtn: 'bg-white/10 hover:bg-white/20 border-slate-300/30 text-slate-100',
    },
    bronze: {
        outerRing: 'from-orange-300 via-amber-600 to-amber-900 shadow-[0_10px_30px_rgba(180,83,9,0.2)]',
        innerFrame: 'border-amber-500/25',
        bg: 'from-orange-950 via-stone-950 to-slate-950',
        ovrText: 'bg-clip-text text-transparent bg-gradient-to-b from-orange-200 via-amber-300 to-amber-600',
        pill: 'bg-amber-700/30 text-amber-200 border border-amber-500/40',
        pillPrefix: '● ',
        statVal: 'text-amber-300',
        glowTop: 'bg-orange-500/20',
        glowBottom: 'bg-amber-800/20',
        divider: 'from-transparent via-amber-500/55 to-transparent',
        avatarRing: 'border-amber-600/70 shadow-[0_0_16px_rgba(217,119,6,0.2)]',
        facetStroke: 'rgba(253,186,116,0.14)',
        facetFill: 'rgba(234,88,12,0.08)',
        downloadBtn: 'bg-amber-600/15 hover:bg-amber-600/30 border-amber-500/35 text-amber-100',
    },
};

export type TierStyleConfig = (typeof TIER_STYLES)[CardTier];

export const CardSurfaceDecoration = ({ st, isLegend }: { st: TierStyleConfig; isLegend: boolean }) => (
    <>
        <div className={clsx('pointer-events-none absolute inset-2 rounded-[1.55rem] border', st.innerFrame)} />

        <svg
            viewBox="0 0 300 220"
            preserveAspectRatio="none"
            className="pointer-events-none absolute top-0 left-0 w-full h-48 opacity-95"
        >
            <polygon
                points="0,0 135,0 70,95"
                fill={isLegend ? 'rgba(56,189,248,0.22)' : st.facetFill}
                stroke={st.facetStroke}
                strokeWidth={isLegend ? '1.1' : '0.8'}
            />
            <polygon
                points="135,0 300,0 205,110"
                fill={isLegend ? 'rgba(192,132,252,0.20)' : st.facetFill}
                stroke={st.facetStroke}
                strokeWidth={isLegend ? '1.1' : '0.8'}
            />
            <polygon
                points="300,0 300,175 205,110"
                fill={isLegend ? 'rgba(52,211,153,0.16)' : 'rgba(255,255,255,0.03)'}
                stroke={st.facetStroke}
                strokeWidth={isLegend ? '1.0' : '0.8'}
            />
            <polygon
                points="0,95 70,95 140,180 0,165"
                fill={isLegend ? 'rgba(244,114,182,0.15)' : 'rgba(255,255,255,0.025)'}
                stroke={st.facetStroke}
                strokeWidth={isLegend ? '0.9' : '0.6'}
            />
            {isLegend && (
                <polygon
                    points="70,95 135,0 205,110 140,180"
                    fill="rgba(255,255,255,0.09)"
                    stroke="rgba(255,255,255,0.32)"
                    strokeWidth="1"
                />
            )}
        </svg>

        <div className={clsx('pointer-events-none absolute -top-12 -right-12 w-48 h-48 rounded-full blur-3xl', st.glowTop)} />
        <div className={clsx('pointer-events-none absolute -bottom-16 -left-12 w-48 h-48 rounded-full blur-3xl', st.glowBottom)} />
        {isLegend && (
            <>
                <div className="pointer-events-none absolute top-1/3 -right-10 w-36 h-36 rounded-full bg-emerald-400/20 blur-3xl" />
                <div className="pointer-events-none absolute top-3.5 right-4 text-sm text-white/90 drop-shadow-[0_0_8px_rgba(165,243,252,1)] animate-pulse">✦</div>
                <div className="pointer-events-none absolute top-28 left-3.5 text-[10px] text-fuchsia-200/85 drop-shadow-[0_0_6px_rgba(232,121,249,0.9)]">✦</div>
                <div className="pointer-events-none absolute bottom-24 right-4 text-[11px] text-emerald-200/80 drop-shadow-[0_0_6px_rgba(110,231,183,0.9)]">✦</div>
            </>
        )}

        <div
            className={clsx(
                'pointer-events-none absolute inset-0 transition-opacity duration-500',
                isLegend
                    ? 'bg-gradient-to-tr from-cyan-400/15 via-fuchsia-400/15 to-emerald-300/15 opacity-75 group-hover:opacity-100'
                    : 'bg-gradient-to-tr from-transparent via-white/[0.08] to-transparent opacity-0 group-hover:opacity-100'
            )}
        />
    </>
);

