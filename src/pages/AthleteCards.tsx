import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import {
    Sparkles,
    Download,
    Award,
    Search,
    Trophy,
    Crown,
    Globe,
    ArrowUpDown,
    Lock,
    RotateCw,
    User,
    Calendar,
    Flame,
    Gift
} from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import {
    ALL_BADGES,
    BADGE_CATEGORY_META,
    CARD_STAT_DESCRIPTIONS,
    computeSeasonalAndPrimeCards,
    getCachedCardsAndBadges,
    downloadCardAsPng,
    type AthleteCardData,
    type BadgeCategory,
    type BadgeDefinition,
    type CardTier
} from '../utils/cardsAndBadges';
import {
    BADGE_TIER_STYLE,
    BadgeShieldEmblem,
    BadgeInspectorModal,
    type BadgeHolderItem
} from '../components/BadgeMiniCard';
import { HoloTiltWrapper, HoloGlareOverlay } from '../components/HoloTiltCard';
import { PackOpeningModal } from '../components/PackOpeningModal';
import { AnimatedNumber } from '../components/AnimatedNumber';
import { motion } from 'framer-motion';

const TIER_STYLES: Record<CardTier, {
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
        // Iridescent Multi-Color Diamond Prism — vivid & unmistakable!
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
        // Rich Brushed Metallic Gold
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
        // Polished Platinum Silver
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
        // Forged Copper Bronze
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



type TierStyleConfig = (typeof TIER_STYLES)[CardTier];

const CardSurfaceDecoration = ({ st, isLegend }: { st: TierStyleConfig; isLegend: boolean }) => (
    <>
        {/* Ornamental Inner Frame */}
        <div className={clsx('pointer-events-none absolute inset-2 rounded-[1.55rem] border', st.innerFrame)} />

        {/* Geometric Diamond / Crystal Facets SVG Watermark */}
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

        {/* Ambient Radial Glows (Multi-Color Prism for Diamond Legend) */}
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

        {/* Holographic Prism Sheen on Hover (extra radiant for Diamond Legend) */}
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

const BADGE_TIER_ORDER: Record<'legend' | 'gold' | 'bronze' | 'locked', number> = {
    legend: 3,
    gold: 2,
    bronze: 1,
    locked: 0,
};

export const AthleteCards = () => {
    const navigate = useNavigate();
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const events = useLiveQuery(() => db.events.toArray());
    const races = useLiveQuery(() => db.races.toArray());

    const [activeTab, setActiveTab] = useState<'cards' | 'badges'>('cards');
    const [tierFilter, setTierFilter] = useState<'all' | CardTier>('all');
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState<'ovr' | 'SKI' | 'VIT' | 'COU' | 'DEB' | 'TIR' | 'PAL' | 'POL' | 'FOR' | 'badges'>('ovr');
    const [catalogCategory, setCatalogCategory] = useState<'all' | BadgeCategory>('all');
    const [inspectedCatalogBadge, setInspectedCatalogBadge] = useState<BadgeDefinition | null>(null);
    const [flippedIds, setFlippedIds] = useState<Set<number>>(() => new Set());
    const [everFlippedIds, setEverFlippedIds] = useState<Set<number>>(() => new Set());
    const [cardMode, setCardMode] = useState<'career' | 'season' | 'prime'>('career');
    const [selectedSeasonYear, setSelectedSeasonYear] = useState<number | null>(null);
    const [packModalOpen, setPackModalOpen] = useState(false);

    const toggleFlip = (id: number) => {
        setFlippedIds(prev => {
            const next = new Set(prev);
            if (next.has(id)) next.delete(id);
            else next.add(id);
            return next;
        });
        setEverFlippedIds(prev => {
            if (prev.has(id)) return prev;
            const next = new Set(prev);
            next.add(id);
            return next;
        });
    };

    const allCards = useMemo(() => {
        if (!competitors || !events || !races) return [];
        return getCachedCardsAndBadges(competitors, events, races).cards;
    }, [competitors, events, races]);

    const seasonalBundle = useMemo(() => {
        if (!competitors || !events || !races || cardMode === 'career') return null;
        return computeSeasonalAndPrimeCards(competitors, events, races);
    }, [competitors, events, races, cardMode]);

    const availableYears = useMemo(() => {
        if (!events || !races) return [];
        const completedIds = new Set(races.filter(r => r.totalTime && r.totalTime > 0).map(r => r.eventId));
        const ys = new Set<number>();
        events.forEach(e => {
            if (e.type !== 'relay' && e.id !== undefined && completedIds.has(e.id)) {
                ys.add(new Date(e.date).getFullYear());
            }
        });
        return Array.from(ys).sort((a, b) => a - b);
    }, [events, races]);

    const effectiveYear =
        selectedSeasonYear && availableYears.includes(selectedSeasonYear)
            ? selectedSeasonYear
            : (availableYears[availableYears.length - 1] ?? new Date().getFullYear());

    const activeCards = useMemo(() => {
        if (cardMode === 'career') return allCards;
        if (!seasonalBundle) return allCards;
        if (cardMode === 'prime') return seasonalBundle.primeCards;
        return seasonalBundle.byYear.get(effectiveYear) || [];
    }, [cardMode, allCards, seasonalBundle, effectiveYear]);

    const filteredCards = useMemo(() => {
        const q = search.trim().toLowerCase();
        return activeCards
            .filter(c => (tierFilter === 'all' || c.tier === tierFilter) && (!q || c.name.toLowerCase().includes(q)))
            .sort((a, b) => {
                if (sortBy === 'badges') return b.badges.length - a.badges.length || b.ovr - a.ovr;
                if (sortBy === 'ovr') return b.ovr - a.ovr || b.wins - a.wins;
                return b.stats[sortBy] - a.stats[sortBy] || b.ovr - a.ovr;
            });
    }, [activeCards, tierFilter, search, sortBy]);

    const badgeHunters = useMemo(
        () => [...allCards].sort((a, b) => b.badgeCounts.score - a.badgeCounts.score || b.badges.length - a.badges.length || b.ovr - a.ovr),
        [allCards]
    );

    const handleDownload = async (e: React.MouseEvent, card: AthleteCardData) => {
        e.stopPropagation();
        await downloadCardAsPng(card);
        toast.success(`Carte PNG (recto + verso) de ${card.firstName} téléchargée !`);
    };

    if (!competitors || !events || !races) return null;

    return (
        <div className="space-y-8 pb-10">
            {/* HERO HEADER */}
            <section className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-slate-900/95 via-amber-950/30 to-slate-900/95 p-6 sm:p-8 shadow-2xl">
                <div className="pointer-events-none absolute -top-24 -right-24 h-72 w-72 rounded-full bg-amber-500/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 left-1/4 h-64 w-64 rounded-full bg-violet-500/15 blur-3xl" />

                <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-6">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-black uppercase tracking-wider mb-3">
                            <Sparkles className="w-3.5 h-3.5" />
                            <span>Archives Collector</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-black tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-amber-200 via-white to-cyan-300">
                            Cartes Biathlètes & Trophées
                        </h1>
                        <p className="text-slate-400 text-sm sm:text-base mt-1.5 max-w-2xl">
                            Cartes Collector façon Ultimate Team calculées à partir des performances réelles (téléchargeables en PNG) et vitrine complète des {ALL_BADGES.length} succès à débloquer.
                        </p>
                    </div>

                    {/* Tab Switcher with smooth sliding indicator */}
                    <div className="flex bg-slate-950/80 p-1.5 rounded-2xl border border-white/10 w-fit shrink-0">
                        {([
                            { id: 'cards' as const, label: `Cartes Collector (${allCards.length})`, icon: Sparkles, activeBg: 'bg-gradient-to-r from-amber-500 to-yellow-500 shadow-lg shadow-amber-500/20', activeText: 'text-slate-950' },
                            { id: 'badges' as const, label: `Trophées & Badges (${ALL_BADGES.length})`, icon: Award, activeBg: 'bg-gradient-to-r from-violet-600 to-indigo-500 shadow-lg shadow-violet-600/25', activeText: 'text-white' },
                        ]).map(t => {
                            const Icon = t.icon;
                            const isActive = activeTab === t.id;
                            return (
                                <button
                                    key={t.id}
                                    type="button"
                                    onClick={() => setActiveTab(t.id)}
                                    className={clsx(
                                        'relative px-4 py-2.5 rounded-xl text-sm font-black transition-colors flex items-center gap-2 cursor-pointer',
                                        isActive ? t.activeText : 'text-slate-400 hover:text-white'
                                    )}
                                >
                                    {isActive && (
                                        <motion.span
                                            layoutId="cards-tab-pill"
                                            transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                            className={clsx('absolute inset-0 rounded-xl', t.activeBg)}
                                        />
                                    )}
                                    <Icon className="relative z-10 w-4 h-4" />
                                    <span className="relative z-10">{t.label}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </section>

            {activeTab === 'cards' ? (
                <>
                    {/* TEMPORAL MODE: CAREER vs PRIME vs SEASON EVOLUTION SLIDER */}
                    {availableYears.length > 0 && (
                        <div className="glass-panel p-4 rounded-2xl border border-cyan-500/25 bg-gradient-to-r from-slate-900/90 via-indigo-950/35 to-slate-900/90 space-y-3.5">
                            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <button
                                        type="button"
                                        onClick={() => setCardMode('career')}
                                        className={clsx(
                                            'px-3.5 py-2 rounded-xl text-xs font-black border transition-all inline-flex items-center gap-1.5 cursor-pointer',
                                            cardMode === 'career'
                                                ? 'bg-white text-slate-950 border-white shadow-md'
                                                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                        )}
                                    >
                                        <Sparkles className="w-3.5 h-3.5" />
                                        <span>Carrière (Global)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCardMode('prime')}
                                        className={clsx(
                                            'px-3.5 py-2 rounded-xl text-xs font-black border transition-all inline-flex items-center gap-1.5 cursor-pointer',
                                            cardMode === 'prime'
                                                ? 'bg-gradient-to-r from-amber-400 via-yellow-300 to-orange-400 text-slate-950 border-yellow-200 shadow-lg shadow-amber-500/25'
                                                : 'bg-amber-500/10 text-amber-200 border-amber-400/35 hover:bg-amber-500/20'
                                        )}
                                    >
                                        <Flame className="w-3.5 h-3.5" />
                                        <span>⭐ Mode PRIME (Pic de Carrière)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setCardMode('season')}
                                        className={clsx(
                                            'px-3.5 py-2 rounded-xl text-xs font-black border transition-all inline-flex items-center gap-1.5 cursor-pointer',
                                            cardMode === 'season'
                                                ? 'bg-gradient-to-r from-cyan-400 to-blue-500 text-slate-950 border-cyan-300 shadow-lg shadow-cyan-500/25'
                                                : 'bg-cyan-500/10 text-cyan-200 border-cyan-400/35 hover:bg-cyan-500/20'
                                        )}
                                    >
                                        <Calendar className="w-3.5 h-3.5" />
                                        <span>Évolution par Saison ({availableYears[0]} → {availableYears[availableYears.length - 1]})</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPackModalOpen(true)}
                                        className="px-4 py-2 rounded-xl text-xs font-black border border-fuchsia-300/60 bg-gradient-to-r from-amber-400 via-fuchsia-400 to-cyan-400 text-slate-950 shadow-lg shadow-fuchsia-500/25 hover:scale-[1.03] active:scale-[0.98] transition-all inline-flex items-center gap-1.5 cursor-pointer"
                                    >
                                        <Gift className="w-3.5 h-3.5" />
                                        <span>Pack Opening</span>
                                    </button>
                                </div>

                                <div className="text-[11px] text-slate-400 font-semibold">
                                    {cardMode === 'career' && 'Cartes calculées sur l’ensemble de la carrière'}
                                    {cardMode === 'prime' && 'Meilleure saison individuelle de chaque biathlète (note OVR pic)'}
                                    {cardMode === 'season' && `Saison ${effectiveYear} · ${activeCards.length} athlète${activeCards.length > 1 ? 's' : ''} actif${activeCards.length > 1 ? 's' : ''}`}
                                </div>
                            </div>

                            {cardMode === 'season' && (
                                <div className="pt-2 border-t border-white/10 flex flex-col sm:flex-row sm:items-center gap-3">
                                    <div className="flex items-center gap-2 flex-1">
                                        <span className="font-mono text-xs font-black text-cyan-300">{availableYears[0]}</span>
                                        <input
                                            type="range"
                                            min={0}
                                            max={Math.max(0, availableYears.length - 1)}
                                            step={1}
                                            value={Math.max(0, availableYears.indexOf(effectiveYear))}
                                            onChange={(e) => setSelectedSeasonYear(availableYears[Number(e.target.value)])}
                                            className="flex-1 accent-cyan-400 cursor-pointer"
                                        />
                                        <span className="font-mono text-xs font-black text-cyan-300">{availableYears[availableYears.length - 1]}</span>
                                    </div>
                                    <div className="flex flex-wrap items-center gap-1.5">
                                        {availableYears.map(yr => (
                                            <button
                                                key={yr}
                                                type="button"
                                                onClick={() => setSelectedSeasonYear(yr)}
                                                className={clsx(
                                                    'px-2.5 py-1 rounded-lg font-mono text-xs font-black border transition-all cursor-pointer',
                                                    effectiveYear === yr
                                                        ? 'bg-cyan-400 text-slate-950 border-cyan-300'
                                                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                                )}
                                            >
                                                {yr}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}
                        </div>
                    )}

                    {/* Filter & Sort Controls */}
                    <div className="glass-panel p-4 rounded-2xl border border-white/10 flex flex-col lg:flex-row items-stretch lg:items-center justify-between gap-3">
                        <div className="relative flex-1">
                            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
                            <input
                                type="text"
                                placeholder="Filtrer par athlète..."
                                value={search}
                                onChange={(e) => setSearch(e.target.value)}
                                className="w-full pl-10 pr-4 py-2.5 bg-slate-900/70 border border-white/10 rounded-xl text-sm text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-amber-500/40"
                            />
                        </div>

                        <div className="flex flex-wrap items-center gap-2">
                            {(['all', 'legend', 'gold', 'silver', 'bronze'] as const).map(tier => (
                                <button
                                    key={tier}
                                    onClick={() => setTierFilter(tier)}
                                    className={clsx(
                                        'px-3 py-1.5 rounded-xl text-xs font-bold transition-all border',
                                        tierFilter === tier
                                            ? 'bg-amber-500 text-slate-950 border-amber-400 font-black'
                                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    {tier === 'all' ? 'Toutes' : tier === 'legend' ? '💎 Légende' : tier === 'gold' ? '🥇 Or' : tier === 'silver' ? '🥈 Argent' : '🥉 Bronze'}
                                </button>
                            ))}

                            <div className="flex items-center gap-1.5 bg-slate-900/80 px-3 py-1.5 rounded-xl border border-white/10 text-xs">
                                <ArrowUpDown className="w-3.5 h-3.5 text-slate-400" />
                                <select
                                    value={sortBy}
                                    onChange={(e) => setSortBy(e.target.value as any)}
                                    className="bg-transparent text-slate-200 font-bold focus:outline-none cursor-pointer"
                                >
                                    <option value="ovr" className="bg-slate-900">Tri : Note OVR</option>
                                    <option value="SKI" className="bg-slate-900">Tri : SKI (Temps de Ski)</option>
                                    <option value="VIT" className="bg-slate-900">Tri : VIT (Vitesse)</option>
                                    <option value="COU" className="bg-slate-900">Tri : COU (Tir couché)</option>
                                    <option value="DEB" className="bg-slate-900">Tri : DEB (Tir debout)</option>
                                    <option value="TIR" className="bg-slate-900">Tri : TIR (Rapidité tir)</option>
                                    <option value="PAL" className="bg-slate-900">Tri : PAL (Palmarès)</option>
                                    <option value="POL" className="bg-slate-900">Tri : POL (Polyvalence)</option>
                                    <option value="FOR" className="bg-slate-900">Tri : FOR (Forme du Moment)</option>
                                    <option value="badges" className="bg-slate-900">Tri : Badges</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* STAT LEGEND STRIP (8 notes · OVR = moyenne des 6 meilleures notes sur 8) */}
                    <div className="space-y-2">
                        <div className="text-[11px] text-slate-400 font-semibold flex flex-wrap items-center justify-between gap-2 px-1">
                            <span>Note globale <strong className="text-amber-300">OVR</strong> = moyenne des <strong className="text-white">6 meilleures notes sur 8</strong> · Cliquer sur une carte pour la retourner et voir ses badges</span>
                            {filteredCards.length > 0 && (
                                <button
                                    type="button"
                                    onClick={() => {
                                        const allCurrentlyFlipped = filteredCards.every(c => flippedIds.has(c.id));
                                        if (allCurrentlyFlipped) {
                                            setFlippedIds(new Set());
                                        } else {
                                            const ids = filteredCards.map(c => c.id);
                                            setFlippedIds(new Set(ids));
                                            setEverFlippedIds(prev => new Set([...prev, ...ids]));
                                        }
                                    }}
                                    className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-slate-200 font-bold transition-colors cursor-pointer"
                                >
                                    <RotateCw className="w-3 h-3 text-amber-300" />
                                    <span>
                                        {filteredCards.every(c => flippedIds.has(c.id))
                                            ? 'Remettre côté face'
                                            : 'Retourner toutes les cartes'}
                                    </span>
                                </button>
                            )}
                        </div>
                    <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                        {(['SKI', 'VIT', 'PAL', 'POL', 'COU', 'DEB', 'TIR', 'FOR'] as const).map(code => (
                            <div key={code} className="px-3 py-2 rounded-xl bg-slate-900/60 border border-white/10">
                                <div className="flex items-center gap-1.5">
                                    <span className="font-mono font-black text-xs text-amber-300">{code}</span>
                                    <span className="text-xs font-bold text-white truncate">{CARD_STAT_DESCRIPTIONS[code].name}</span>
                                </div>
                                <div className="text-[10px] text-slate-400 mt-0.5 leading-snug">
                                    {CARD_STAT_DESCRIPTIONS[code].desc}
                                </div>
                            </div>
                        ))}
                    </div>
                    </div>

                    {/* FIFA-STYLE COLLECTOR CARDS GRID (3D Flippable Front / Badges Back) */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {filteredCards.map(card => {
                            const st = TIER_STYLES[card.tier];
                            const initials = card.firstName.slice(0, 2).toUpperCase();
                            const isLegend = card.tier === 'legend';
                            const isFlipped = flippedIds.has(card.id);
                            const shouldRenderBackBadges = everFlippedIds.has(card.id) || isFlipped;

                            const sortedBadges = shouldRenderBackBadges
                                ? [...card.badges].sort((a, b) => BADGE_TIER_ORDER[b.tier] - BADGE_TIER_ORDER[a.tier])
                                : [];

                            const backEmblemSize: 'card-lg' | 'card-md' | 'card-sm' | 'card-xs' =
                                card.badges.length <= 6
                                    ? 'card-lg'
                                    : card.badges.length <= 12
                                        ? 'card-md'
                                        : card.badges.length <= 18
                                            ? 'card-sm'
                                            : 'card-xs';

                            const backGapClass =
                                card.badges.length <= 6
                                    ? 'gap-3'
                                    : card.badges.length <= 12
                                        ? 'gap-2.5'
                                        : card.badges.length <= 18
                                            ? 'gap-2'
                                            : 'gap-1.5';

                            return (
                                <HoloTiltWrapper
                                    key={card.id}
                                    tier={card.tier}
                                    onClick={() => toggleFlip(card.id)}
                                >
                                    <div
                                        className="grid h-full"
                                        style={{
                                            transformStyle: 'preserve-3d',
                                            transition: 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
                                            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                                        }}
                                    >
                                        {/* ==================== FRONT FACE ==================== */}
                                        <div
                                            style={{
                                                gridArea: '1 / 1',
                                                transform: 'rotateY(0deg)',
                                                backfaceVisibility: 'hidden',
                                                WebkitBackfaceVisibility: 'hidden',
                                                pointerEvents: isFlipped ? 'none' : 'auto',
                                            }}
                                            className={clsx(
                                                'relative h-full rounded-[2.1rem] p-[2.5px] bg-gradient-to-br transition-shadow duration-300',
                                                st.outerRing
                                            )}
                                        >
                                            <div
                                                className={clsx(
                                                    'relative h-full rounded-[1.95rem] p-5 bg-gradient-to-br overflow-hidden flex flex-col justify-between',
                                                    st.bg
                                                )}
                                            >
                                                <CardSurfaceDecoration st={st} isLegend={isLegend} />
                                                <HoloGlareOverlay tier={card.tier} />

                                                {/* Floating Season / Prime Ribbon (zero layout height impact) */}
                                                {card.seasonLabel && (
                                                    <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
                                                        <span className={clsx(
                                                            'px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border backdrop-blur-md shadow',
                                                            cardMode === 'prime'
                                                                ? 'bg-amber-400/25 border-amber-300/60 text-amber-100'
                                                                : 'bg-cyan-500/20 border-cyan-300/50 text-cyan-100'
                                                        )}>
                                                            {card.seasonLabel}
                                                        </span>
                                                        {cardMode === 'season' && card.ovrDelta !== null && card.ovrDelta !== undefined && card.ovrDelta !== 0 && (
                                                            <span className={clsx(
                                                                'px-1.5 py-0.5 rounded-full text-[9px] font-black font-mono border backdrop-blur-md',
                                                                card.ovrDelta > 0
                                                                    ? 'bg-emerald-500/25 border-emerald-400/50 text-emerald-200'
                                                                    : 'bg-rose-500/25 border-rose-400/50 text-rose-200'
                                                            )}>
                                                                {card.ovrDelta > 0 ? `▲+${card.ovrDelta}` : `▼${card.ovrDelta}`}
                                                            </span>
                                                        )}
                                                    </div>
                                                )}

                                                {/* Top Row: Fixed height so globe winners match every other card */}
                                                <div className="relative h-[112px] flex items-center justify-between gap-2 mb-3">
                                                    <div className="flex flex-col items-center justify-center text-center min-w-[84px]">
                                                        <div className={clsx('text-[44px] font-black font-mono leading-[0.95] tracking-tighter drop-shadow', st.ovrText)}>
                                                            <AnimatedNumber value={card.ovr} durationMs={550} />
                                                        </div>
                                                        <div className="text-[10px] font-black tracking-[0.22em] text-slate-300/90 mt-1">
                                                            BIA
                                                        </div>
                                                        <span className={clsx('inline-block mt-1 px-2.5 py-0.5 rounded-full text-[9px] font-black tracking-wider', st.pill)}>
                                                            {st.pillPrefix}{card.tierLabel}
                                                        </span>
                                                        {(card.grosGlobes > 0 || card.petitsGlobes > 0) && (
                                                            <div className="flex items-center justify-center gap-1.5 mt-1.5 px-2 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-black leading-none">
                                                                {card.grosGlobes > 0 && (
                                                                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                                                                        <Crown className="w-2.5 h-2.5" /> {card.grosGlobes}
                                                                    </span>
                                                                )}
                                                                {card.petitsGlobes > 0 && (
                                                                    <span className="inline-flex items-center gap-0.5 text-cyan-300">
                                                                        <Globe className="w-2.5 h-2.5" /> {card.petitsGlobes}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="relative flex flex-col items-center justify-center">
                                                        <div className={clsx(
                                                            'w-24 h-24 rounded-full bg-slate-950/80 border-2 flex flex-col items-center justify-center relative',
                                                            st.avatarRing
                                                        )}>
                                                            {isLegend && (
                                                                <div className="pointer-events-none absolute -inset-1.5 rounded-full border border-cyan-300/30" />
                                                            )}
                                                            <span className={clsx('text-3xl font-black font-mono', st.ovrText)}>
                                                                {initials}
                                                            </span>
                                                            <div className="flex gap-1 mt-1.5">
                                                                {[0, 1, 2, 3, 4].map(i => (
                                                                    <span
                                                                        key={i}
                                                                        className={clsx(
                                                                            'w-1.5 h-1.5 rounded-full',
                                                                            i < Math.round(card.shootingPct / 20)
                                                                                ? isLegend
                                                                                    ? 'bg-cyan-200 shadow-[0_0_5px_rgba(165,243,252,0.9)]'
                                                                                    : 'bg-white'
                                                                                : 'bg-white/20'
                                                                        )}
                                                                    />
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Radiant Top Divider */}
                                                <div className={clsx('relative h-[1.5px] w-full bg-gradient-to-r', st.divider)} />

                                                {/* Name (clickable to profile) & Archetype */}
                                                <div className="relative text-center py-2.5">
                                                    <h3
                                                        onClick={(e) => {
                                                            e.stopPropagation();
                                                            navigate(`/competitors/${card.id}`);
                                                        }}
                                                        title="Ouvrir la fiche de l'athlète"
                                                        className="inline-block max-w-full text-xl font-black tracking-wider text-white uppercase truncate drop-shadow-sm hover:underline decoration-white/60 underline-offset-4"
                                                    >
                                                        {card.firstName}
                                                    </h3>
                                                    <div className="text-[11px] font-semibold text-slate-300/90 mt-0.5 truncate">
                                                        {card.archetypeEmoji} {card.archetype}
                                                    </div>
                                                </div>

                                                {/* Radiant Bottom Divider */}
                                                <div className={clsx('relative h-[1.5px] w-full bg-gradient-to-r', st.divider)} />

                                                {/* 2x4 Stats Grid with center vertical divider */}
                                                <div className="relative grid grid-cols-2 gap-x-5 gap-y-1.5 py-3.5 px-2 font-mono">
                                                    <div className={clsx('pointer-events-none absolute top-3 bottom-3 left-1/2 -translate-x-1/2 w-[1px] bg-gradient-to-b', st.divider)} />
                                                    {(['SKI', 'COU', 'VIT', 'DEB', 'PAL', 'TIR', 'POL', 'FOR'] as const).map(k => (
                                                        <div
                                                            key={k}
                                                            title={`${CARD_STAT_DESCRIPTIONS[k].name} : ${CARD_STAT_DESCRIPTIONS[k].desc}`}
                                                            className="flex items-baseline justify-between border-b border-white/[0.06] pb-0.5"
                                                        >
                                                            <span className={clsx('text-lg font-black', st.statVal)}>{card.stats[k]}</span>
                                                            <span className="text-xs font-bold text-slate-300/85">{k}</span>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Mini Career Bar & Download PNG */}
                                                <div className="relative space-y-2.5 pt-2">
                                                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/10 text-[11px] text-slate-200/90">
                                                        <span>{card.races} c. · {card.wins} v. · {Math.round(card.shootingPct)}%</span>
                                                        <span className="inline-flex items-center gap-1 font-bold text-amber-300" title="Cliquer sur la carte pour voir les badges au dos">
                                                            🏅 {card.badges.length}
                                                            <RotateCw className="w-3 h-3 text-white/60 group-hover:text-white transition-colors" />
                                                        </span>
                                                    </div>

                                                    <button
                                                        type="button"
                                                        onClick={(e) => handleDownload(e, card)}
                                                        className={clsx(
                                                            'w-full py-2 px-3 rounded-xl border text-xs font-black flex items-center justify-center gap-2 transition-all cursor-pointer',
                                                            st.downloadBtn
                                                        )}
                                                    >
                                                        <Download className="w-3.5 h-3.5" />
                                                        <span>Télécharger PNG</span>
                                                    </button>
                                                </div>
                                            </div>
                                        </div>

                                        {/* ==================== BACK FACE (PURE EMBLEM BADGES INTEGRATED ON SAME BACKGROUND) ==================== */}
                                        <div
                                            style={{
                                                gridArea: '1 / 1',
                                                transform: 'rotateY(180deg)',
                                                backfaceVisibility: 'hidden',
                                                WebkitBackfaceVisibility: 'hidden',
                                                pointerEvents: isFlipped ? 'auto' : 'none',
                                            }}
                                            className={clsx(
                                                'relative h-full rounded-[2.1rem] p-[2.5px] bg-gradient-to-br transition-shadow duration-300',
                                                st.outerRing
                                            )}
                                        >
                                            <div
                                                className={clsx(
                                                    'relative h-full rounded-[1.95rem] p-5 bg-gradient-to-br overflow-hidden flex flex-col justify-between',
                                                    st.bg
                                                )}
                                            >
                                                <CardSurfaceDecoration st={st} isLegend={isLegend} />
                                                <HoloGlareOverlay tier={card.tier} />

                                                {/* Minimal Back Header */}
                                                <div className="relative z-10 space-y-2.5">
                                                    <div className="flex items-center justify-between gap-2 px-1">
                                                        <button
                                                            type="button"
                                                            onClick={(e) => {
                                                                e.stopPropagation();
                                                                navigate(`/competitors/${card.id}`);
                                                            }}
                                                            title="Ouvrir la fiche de l'athlète"
                                                            className="text-base font-black tracking-wider text-white uppercase truncate hover:underline decoration-white/60 underline-offset-4 cursor-pointer"
                                                        >
                                                            {card.firstName}
                                                        </button>
                                                        <span className={clsx('px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider shrink-0 font-mono', st.pill)}>
                                                            {st.pillPrefix}{card.ovr}
                                                        </span>
                                                    </div>
                                                    <div className={clsx('h-[1.5px] w-full bg-gradient-to-r', st.divider)} />
                                                </div>

                                                {/* Integrated Pure Shield Emblems (No frames, no labels, floating directly on card background) */}
                                                <div className="relative z-10 flex-1 flex items-center justify-center py-3 px-0.5">
                                                    {card.badges.length === 0 ? (
                                                        <div className="flex flex-col items-center justify-center gap-2 text-center opacity-45">
                                                            <Award className="w-10 h-10 text-slate-300" />
                                                            <span className="text-xs font-bold uppercase tracking-widest text-slate-300">
                                                                Aucun badge
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className={clsx('flex flex-wrap items-center justify-center content-center', backGapClass)}>
                                                            {sortedBadges.map(b => (
                                                                <div
                                                                    key={b.id}
                                                                    title={`${b.title} (${BADGE_TIER_STYLE[b.tier].shortLabel}) · ${b.currentLabel}`}
                                                                    className="transition-transform duration-200 hover:scale-125"
                                                                >
                                                                    <BadgeShieldEmblem
                                                                        badgeId={b.id}
                                                                        tier={b.tier}
                                                                        size={backEmblemSize}
                                                                    />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>

                                                {/* Minimal Back Footer */}
                                                <div className="relative z-10 space-y-2">
                                                    <div className={clsx('h-[1.5px] w-full bg-gradient-to-r', st.divider)} />
                                                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] font-bold text-slate-300/90">
                                                        <div className="flex items-center gap-2 font-mono">
                                                            {card.badgeCounts.legend > 0 && <span className="text-cyan-200">💎{card.badgeCounts.legend}</span>}
                                                            {card.badgeCounts.gold > 0 && <span className="text-yellow-300">🥇{card.badgeCounts.gold}</span>}
                                                            {card.badgeCounts.bronze > 0 && <span className="text-orange-300">🥉{card.badgeCounts.bronze}</span>}
                                                            {card.badges.length === 0 && <span className="text-slate-400">0 / {ALL_BADGES.length}</span>}
                                                        </div>

                                                        <div className="flex items-center gap-1.5">
                                                            <button
                                                                type="button"
                                                                onClick={(e) => {
                                                                    e.stopPropagation();
                                                                    navigate(`/competitors/${card.id}?tab=badges`);
                                                                }}
                                                                className="inline-flex items-center gap-1 px-2 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[10px] font-black transition-colors cursor-pointer"
                                                                title="Voir le détail des badges"
                                                            >
                                                                <User className="w-3 h-3" />
                                                                <span>Profil</span>
                                                            </button>
                                                            <RotateCw className="w-3.5 h-3.5 text-white/50 group-hover:text-white transition-colors" />
                                                        </div>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </HoloTiltWrapper>
                            );
                        })}
                    </div>
                </>
            ) : (
                <div className="space-y-10">
                    {/* LEADERBOARD: CHASSEURS DE TROPHÉES */}
                    <section className="glass-panel rounded-3xl border border-white/10 overflow-hidden">
                        <div className="p-6 border-b border-white/10 flex items-center justify-between">
                            <div className="flex items-center gap-3">
                                <Trophy className="w-6 h-6 text-amber-400" />
                                <div>
                                    <h2 className="text-xl font-black text-white">Classement des Chasseurs de Trophées</h2>
                                    <p className="text-xs text-slate-400">
                                        Classé par rang des badges (💎 Légende · 🥇 Or · 🥉 Bronze) sur {ALL_BADGES.length} trophées
                                    </p>
                                </div>
                            </div>
                        </div>

                        <div className="divide-y divide-white/5">
                            {badgeHunters.slice(0, 12).map((a, idx) => (
                                <div
                                    key={a.id}
                                    onClick={() => navigate(`/competitors/${a.id}?tab=badges`)}
                                    className="p-4 hover:bg-white/[0.06] cursor-pointer transition-colors flex flex-col sm:flex-row sm:items-center justify-between gap-3"
                                >
                                    <div className="flex items-center gap-3.5">
                                        <span className={clsx(
                                            'w-8 h-8 rounded-xl flex items-center justify-center font-black font-mono text-sm shrink-0',
                                            idx === 0 ? 'bg-yellow-500 text-slate-950' : idx === 1 ? 'bg-slate-300 text-slate-950' : idx === 2 ? 'bg-amber-600 text-white' : 'bg-white/10 text-slate-400'
                                        )}>
                                            {idx + 1}
                                        </span>
                                        <div>
                                            <div className="font-bold text-white flex flex-wrap items-center gap-2">
                                                <span>{a.firstName}</span>
                                                <span className="text-xs font-mono text-amber-300 font-black">
                                                    {a.badges.length} / {ALL_BADGES.length}
                                                </span>
                                                <span className="text-[11px] font-bold text-cyan-300">💎 {a.badgeCounts.legend}</span>
                                                <span className="text-[11px] font-bold text-yellow-300">🥇 {a.badgeCounts.gold}</span>
                                                <span className="text-[11px] font-bold text-orange-300">🥉 {a.badgeCounts.bronze}</span>
                                            </div>
                                            <div className="flex flex-wrap gap-1 mt-1.5">
                                                {a.badges.slice(0, 14).map(b => {
                                                    const bst = BADGE_TIER_STYLE[b.tier];
                                                    return (
                                                        <div
                                                            key={b.id}
                                                            title={`${b.title} (${bst.shortLabel}) : ${b.currentLabel}`}
                                                            className="hover:scale-110 transition-transform"
                                                        >
                                                            <BadgeShieldEmblem badgeId={b.id} tier={b.tier} size="xs" />
                                                        </div>
                                                    );
                                                })}
                                                {a.badges.length === 0 && (
                                                    <span className="text-xs text-slate-500 italic">Aucun badge débloqué</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="w-full sm:w-40 space-y-1">
                                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-orange-400 via-yellow-400 to-cyan-400"
                                                style={{ width: `${Math.round((a.badges.length / ALL_BADGES.length) * 100)}%` }}
                                            />
                                        </div>
                                        <div className="text-[10px] text-right text-slate-400 font-bold">
                                            Ouvrir les badges →
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* FULL CATALOG OF ALL 22 3-TIER BADGES */}
                    <section className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div className="flex items-center gap-3">
                                <Award className="w-6 h-6 text-violet-400" />
                                <div>
                                    <h2 className="text-2xl font-black text-white">Catalogue des {ALL_BADGES.length} Trophées (3 Paliers)</h2>
                                    <p className="text-xs text-slate-400">Cliquez sur un trophée pour voir les paliers Bronze / Or / Légende et tous les détenteurs</p>
                                </div>
                            </div>

                            <div className="flex flex-wrap gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setCatalogCategory('all')}
                                    className={clsx(
                                        'px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer',
                                        catalogCategory === 'all'
                                            ? 'bg-white text-slate-950 border-white font-black'
                                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    Tous ({ALL_BADGES.length})
                                </button>
                                {(Object.keys(BADGE_CATEGORY_META) as BadgeCategory[]).map(catKey => {
                                    const meta = BADGE_CATEGORY_META[catKey];
                                    return (
                                        <button
                                            key={catKey}
                                            type="button"
                                            onClick={() => setCatalogCategory(catKey)}
                                            className={clsx(
                                                'px-3 py-1.5 rounded-xl text-xs font-bold border cursor-pointer',
                                                catalogCategory === catKey
                                                    ? 'bg-gradient-to-r from-violet-500 to-cyan-500 text-white border-cyan-300 font-black'
                                                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                            )}
                                        >
                                            {meta.emoji} {meta.label}
                                        </button>
                                    );
                                })}
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {ALL_BADGES.filter(b => catalogCategory === 'all' || b.category === catalogCategory).map(badge => {
                                const tierRankMap = { legend: 3, gold: 2, bronze: 1 } as const;
                                const holders: BadgeHolderItem[] = allCards
                                    .map(c => {
                                        const found = c.badges.find(b => b.id === badge.id);
                                        if (!found || found.tier === 'locked') return null;
                                        return {
                                            id: c.id,
                                            firstName: c.firstName,
                                            tier: found.tier,
                                            currentLabel: found.currentLabel,
                                        };
                                    })
                                    .filter((x): x is BadgeHolderItem => x !== null)
                                    .sort((a, b) => tierRankMap[b.tier] - tierRankMap[a.tier]);

                                const highestTier = holders[0]?.tier || 'locked';
                                const hSt = BADGE_TIER_STYLE[highestTier];
                                const cat = BADGE_CATEGORY_META[badge.category];

                                return (
                                    <div
                                        key={badge.id}
                                        onClick={() => setInspectedCatalogBadge(badge)}
                                        className={clsx(
                                            'rounded-3xl p-[1.5px] bg-gradient-to-br transition-all hover:-translate-y-1 cursor-pointer',
                                            hSt.outerBorder
                                        )}
                                    >
                                        <div className={clsx('rounded-[22.5px] p-5 bg-gradient-to-b h-full flex flex-col justify-between gap-4', hSt.innerBg)}>
                                            <div className="space-y-3">
                                                <div className="flex items-start justify-between gap-2">
                                                    <BadgeShieldEmblem badgeId={badge.id} tier={highestTier} size="sm" />
                                                    <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-300">
                                                        {cat.emoji} {cat.label}
                                                    </span>
                                                </div>
                                                <div>
                                                    <h3 className="text-lg font-black text-white">{badge.title}</h3>
                                                    <p className="text-xs text-slate-400 mt-1 leading-relaxed">{badge.description}</p>
                                                </div>

                                                {/* 3-Tier Quick Rules */}
                                                <div className="space-y-1 text-[11px] bg-black/30 rounded-xl p-2.5 border border-white/10">
                                                    {badge.tiers.map(rule => (
                                                        <div key={rule.tier} className="flex items-start gap-1.5 text-slate-300">
                                                            <span className="shrink-0">{BADGE_TIER_STYLE[rule.tier].icon}</span>
                                                            <span className="leading-snug">{rule.requirement}</span>
                                                        </div>
                                                    ))}
                                                </div>
                                            </div>

                                            <div className="pt-3 border-t border-white/10">
                                                {holders.length === 0 ? (
                                                    <div className="text-xs text-slate-500 flex items-center gap-1.5 italic">
                                                        <Lock className="w-3.5 h-3.5" />
                                                        <span>Personne ne l&apos;a encore débloqué</span>
                                                    </div>
                                                ) : (
                                                    <div className="flex flex-wrap gap-1.5">
                                                        {holders.map(h => {
                                                            const bSt = BADGE_TIER_STYLE[h.tier];
                                                            return (
                                                                <button
                                                                    key={h.id}
                                                                    type="button"
                                                                    onClick={e => {
                                                                        e.stopPropagation();
                                                                        navigate(`/competitors/${h.id}?tab=badges`);
                                                                    }}
                                                                    title={`${h.firstName} (${bSt.shortLabel}) : ${h.currentLabel}`}
                                                                    className={clsx(
                                                                        'px-2.5 py-1 rounded-lg text-xs font-bold border inline-flex items-center gap-1 hover:scale-105 transition-transform cursor-pointer',
                                                                        bSt.ribbonBg
                                                                    )}
                                                                >
                                                                    <span>{bSt.icon}</span>
                                                                    <span className="text-white">{h.firstName}</span>
                                                                </button>
                                                            );
                                                        })}
                                                    </div>
                                                )}
                                            </div>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>

                    {inspectedCatalogBadge && (
                        <BadgeInspectorModal
                            badge={{
                                ...inspectedCatalogBadge,
                                tier:
                                    allCards.some(c => c.badges.some(b => b.id === inspectedCatalogBadge.id && b.tier === 'legend'))
                                        ? 'legend'
                                        : allCards.some(c => c.badges.some(b => b.id === inspectedCatalogBadge.id && b.tier === 'gold'))
                                            ? 'gold'
                                            : allCards.some(c => c.badges.some(b => b.id === inspectedCatalogBadge.id && b.tier === 'bronze'))
                                                ? 'bronze'
                                                : 'locked',
                            }}
                            holders={allCards
                                .map(c => {
                                    const found = c.badges.find(b => b.id === inspectedCatalogBadge.id);
                                    if (!found || found.tier === 'locked') return null;
                                    return {
                                        id: c.id,
                                        firstName: c.firstName,
                                        tier: found.tier,
                                        currentLabel: found.currentLabel,
                                    };
                                })
                                .filter((x): x is BadgeHolderItem => x !== null)
                                .sort((a, b) => {
                                    const m = { legend: 3, gold: 2, bronze: 1 } as const;
                                    return m[b.tier] - m[a.tier];
                                })}
                            onClose={() => setInspectedCatalogBadge(null)}
                            onNavigateAthlete={id => {
                                setInspectedCatalogBadge(null);
                                navigate(`/competitors/${id}?tab=badges`);
                            }}
                        />
                    )}
                </div>
            )}

            <PackOpeningModal
                isOpen={packModalOpen}
                cards={activeCards}
                modeLabel={
                    cardMode === 'career'
                        ? 'Carrière Globale'
                        : cardMode === 'prime'
                            ? 'Mode Prime'
                            : `Saison ${effectiveYear}`
                }
                onClose={() => setPackModalOpen(false)}
            />
        </div>
    );
};
