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
    Lock
} from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import {
    ALL_BADGES,
    CARD_STAT_DESCRIPTIONS,
    computeCardsAndBadges,
    downloadCardAsPng,
    type AthleteCardData,
    type CardTier
} from '../utils/cardsAndBadges';

const TIER_STYLES: Record<CardTier, {
    frame: string;
    bg: string;
    ovrText: string;
    pill: string;
    statVal: string;
    glow: string;
}> = {
    legend: {
        frame: 'border-amber-400/70 shadow-amber-500/20',
        bg: 'from-amber-950/90 via-yellow-900/55 to-slate-950',
        ovrText: 'text-yellow-300',
        pill: 'bg-amber-400 text-slate-950',
        statVal: 'text-yellow-300',
        glow: 'bg-amber-400/20',
    },
    gold: {
        frame: 'border-yellow-500/55 shadow-yellow-500/15',
        bg: 'from-yellow-950/85 via-amber-900/45 to-slate-950',
        ovrText: 'text-yellow-300',
        pill: 'bg-yellow-500/25 text-yellow-200 border border-yellow-400/40',
        statVal: 'text-yellow-300',
        glow: 'bg-yellow-500/15',
    },
    silver: {
        frame: 'border-slate-300/45 shadow-slate-400/10',
        bg: 'from-slate-800/90 via-slate-700/40 to-slate-950',
        ovrText: 'text-slate-100',
        pill: 'bg-slate-300/20 text-slate-200 border border-slate-300/40',
        statVal: 'text-slate-100',
        glow: 'bg-slate-300/15',
    },
    bronze: {
        frame: 'border-amber-700/60 shadow-orange-900/15',
        bg: 'from-orange-950/85 via-amber-950/55 to-slate-950',
        ovrText: 'text-amber-300',
        pill: 'bg-amber-700/30 text-amber-200 border border-amber-600/40',
        statVal: 'text-amber-300',
        glow: 'bg-orange-500/15',
    },
};

const RARITY_STYLES: Record<string, string> = {
    commun: 'bg-slate-500/20 text-slate-300 border-slate-500/30',
    rare: 'bg-blue-500/20 text-blue-300 border-blue-500/35',
    epique: 'bg-purple-500/20 text-purple-300 border-purple-500/40',
    legendaire: 'bg-amber-500/20 text-amber-300 border-amber-400/50',
};

export const AthleteCards = () => {
    const navigate = useNavigate();
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const events = useLiveQuery(() => db.events.toArray());
    const races = useLiveQuery(() => db.races.toArray());

    const [activeTab, setActiveTab] = useState<'cards' | 'badges'>('cards');
    const [tierFilter, setTierFilter] = useState<'all' | CardTier>('all');
    const [search, setSearch] = useState('');
    const [sortBy, setSortBy] = useState<'ovr' | 'SKI' | 'VIT' | 'COU' | 'DEB' | 'TIR' | 'PAL' | 'badges'>('ovr');

    const allCards = useMemo(() => {
        if (!competitors || !events || !races) return [];
        return computeCardsAndBadges(competitors, events, races);
    }, [competitors, events, races]);

    const filteredCards = useMemo(() => {
        const q = search.trim().toLowerCase();
        return allCards
            .filter(c => (tierFilter === 'all' || c.tier === tierFilter) && (!q || c.name.toLowerCase().includes(q)))
            .sort((a, b) => {
                if (sortBy === 'badges') return b.badges.length - a.badges.length || b.ovr - a.ovr;
                if (sortBy === 'ovr') return b.ovr - a.ovr || b.wins - a.wins;
                return b.stats[sortBy] - a.stats[sortBy] || b.ovr - a.ovr;
            });
    }, [allCards, tierFilter, search, sortBy]);

    const badgeHunters = useMemo(
        () => [...allCards].sort((a, b) => b.badges.length - a.badges.length || b.ovr - a.ovr),
        [allCards]
    );

    const handleDownload = (e: React.MouseEvent, card: AthleteCardData) => {
        e.stopPropagation();
        downloadCardAsPng(card);
        toast.success(`Carte PNG de ${card.firstName} téléchargée !`);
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

                    {/* Tab Switcher */}
                    <div className="flex bg-slate-950/80 p-1.5 rounded-2xl border border-white/10 w-fit shrink-0">
                        <button
                            onClick={() => setActiveTab('cards')}
                            className={clsx(
                                'px-4 py-2.5 rounded-xl text-sm font-black transition-all flex items-center gap-2',
                                activeTab === 'cards'
                                    ? 'bg-gradient-to-r from-amber-500 to-yellow-500 text-slate-950 shadow-lg shadow-amber-500/20'
                                    : 'text-slate-400 hover:text-white'
                            )}
                        >
                            <Sparkles className="w-4 h-4" />
                            <span>Cartes Collector ({allCards.length})</span>
                        </button>
                        <button
                            onClick={() => setActiveTab('badges')}
                            className={clsx(
                                'px-4 py-2.5 rounded-xl text-sm font-black transition-all flex items-center gap-2',
                                activeTab === 'badges'
                                    ? 'bg-gradient-to-r from-violet-600 to-indigo-500 text-white shadow-lg shadow-violet-600/25'
                                    : 'text-slate-400 hover:text-white'
                            )}
                        >
                            <Award className="w-4 h-4" />
                            <span>Trophées & Badges ({ALL_BADGES.length})</span>
                        </button>
                    </div>
                </div>
            </section>

            {activeTab === 'cards' ? (
                <>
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
                                    {tier === 'all' ? 'Toutes' : tier === 'legend' ? '👑 Légende' : tier === 'gold' ? '🥇 Or' : tier === 'silver' ? '🥈 Argent' : '🥉 Bronze'}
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
                                    <option value="badges" className="bg-slate-900">Tri : Badges</option>
                                </select>
                            </div>
                        </div>
                    </div>

                    {/* STAT LEGEND STRIP */}
                    <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-2.5">
                        {(['SKI', 'VIT', 'PAL', 'COU', 'DEB', 'TIR'] as const).map(code => (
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

                    {/* FIFA-STYLE COLLECTOR CARDS GRID */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4 gap-6">
                        {filteredCards.map(card => {
                            const st = TIER_STYLES[card.tier];
                            const initials = card.firstName.slice(0, 2).toUpperCase();

                            return (
                                <div
                                    key={card.id}
                                    onClick={() => navigate(`/competitors/${card.id}`)}
                                    className={clsx(
                                        'group relative rounded-[2rem] border-2 p-5 bg-gradient-to-br shadow-2xl cursor-pointer transition-all duration-300 hover:-translate-y-2 hover:scale-[1.02] overflow-hidden flex flex-col justify-between',
                                        st.frame,
                                        st.bg
                                    )}
                                >
                                    {/* Glossy sheen & glow */}
                                    <div className={clsx('pointer-events-none absolute -top-16 -right-16 w-48 h-48 rounded-full blur-3xl', st.glow)} />
                                    <div className="pointer-events-none absolute inset-0 bg-gradient-to-tr from-transparent via-white/[0.06] to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-500" />

                                    {/* Top Row: OVR + Avatar */}
                                    <div className="relative flex items-center justify-between gap-3 mb-4">
                                        <div className="text-center min-w-[72px]">
                                            <div className={clsx('text-5xl font-black font-mono leading-none tracking-tighter', st.ovrText)}>
                                                {card.ovr}
                                            </div>
                                            <div className="text-xs font-black tracking-widest text-slate-300 mt-1">
                                                BIA
                                            </div>
                                            <span className={clsx('inline-block mt-1.5 px-2 py-0.5 rounded-full text-[9px] font-black tracking-wider', st.pill)}>
                                                {card.tierLabel}
                                            </span>
                                        </div>

                                        <div className="relative flex flex-col items-center">
                                            <div className="w-24 h-24 rounded-full bg-slate-950/75 border-2 border-white/25 flex flex-col items-center justify-center shadow-inner">
                                                <span className={clsx('text-3xl font-black font-mono', st.ovrText)}>
                                                    {initials}
                                                </span>
                                                <div className="flex gap-1 mt-1">
                                                    {[0, 1, 2, 3, 4].map(i => (
                                                        <span
                                                            key={i}
                                                            className={clsx(
                                                                'w-1.5 h-1.5 rounded-full',
                                                                i < Math.round(card.shootingPct / 20) ? 'bg-white' : 'bg-white/20'
                                                            )}
                                                        />
                                                    ))}
                                                </div>
                                            </div>
                                            {(card.grosGlobes > 0 || card.petitsGlobes > 0) && (
                                                <div className="flex items-center gap-1.5 mt-1.5 text-[11px] font-black">
                                                    {card.grosGlobes > 0 && (
                                                        <span className="inline-flex items-center gap-0.5 text-amber-300">
                                                            <Crown className="w-3 h-3" /> {card.grosGlobes}
                                                        </span>
                                                    )}
                                                    {card.petitsGlobes > 0 && (
                                                        <span className="inline-flex items-center gap-0.5 text-cyan-300">
                                                            <Globe className="w-3 h-3" /> {card.petitsGlobes}
                                                        </span>
                                                    )}
                                                </div>
                                            )}
                                        </div>
                                    </div>

                                    {/* Name & Archetype */}
                                    <div className="relative text-center py-2.5 border-y border-white/15">
                                        <h3 className="text-xl font-black tracking-wide text-white uppercase truncate">
                                            {card.firstName}
                                        </h3>
                                        <div className="text-[11px] font-semibold text-slate-300/85 mt-0.5 truncate">
                                            {card.archetypeEmoji} {card.archetype}
                                        </div>
                                    </div>

                                    {/* 2x3 Stats Grid (SKI/VIT/PAL left, COU/DEB/TIR right) */}
                                    <div className="relative grid grid-cols-2 gap-x-4 gap-y-1.5 py-3.5 px-2 font-mono">
                                        {(['SKI', 'COU', 'VIT', 'DEB', 'PAL', 'TIR'] as const).map(k => (
                                            <div
                                                key={k}
                                                title={`${CARD_STAT_DESCRIPTIONS[k].name} : ${CARD_STAT_DESCRIPTIONS[k].desc}`}
                                                className="flex items-baseline justify-between border-b border-white/5 pb-0.5"
                                            >
                                                <span className={clsx('text-lg font-black', st.statVal)}>{card.stats[k]}</span>
                                                <span className="text-xs font-bold text-slate-300/80">{k}</span>
                                            </div>
                                        ))}
                                    </div>

                                    {/* Mini Badges & Download PNG */}
                                    <div className="relative space-y-2.5 pt-2 border-t border-white/10">
                                        <div className="flex items-center justify-between text-[11px] text-slate-300/80">
                                            <span>{card.races} c. · {card.wins} v. · {Math.round(card.shootingPct)}%</span>
                                            <span className="font-bold text-amber-300">🏅 {card.badges.length}</span>
                                        </div>

                                        <button
                                            type="button"
                                            onClick={(e) => handleDownload(e, card)}
                                            className="w-full py-2 px-3 rounded-xl bg-white/10 hover:bg-white/20 border border-white/15 text-white text-xs font-black flex items-center justify-center gap-2 transition-all"
                                        >
                                            <Download className="w-3.5 h-3.5" />
                                            <span>Télécharger PNG</span>
                                        </button>
                                    </div>
                                </div>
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
                                    <p className="text-xs text-slate-400">Nombre de badges débloqués sur {ALL_BADGES.length} au total</p>
                                </div>
                            </div>
                        </div>

                        <div className="divide-y divide-white/5">
                            {badgeHunters.slice(0, 12).map((a, idx) => (
                                <div
                                    key={a.id}
                                    onClick={() => navigate(`/competitors/${a.id}`)}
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
                                            <div className="font-bold text-white flex items-center gap-2">
                                                <span>{a.firstName}</span>
                                                <span className="text-xs font-mono text-amber-300 font-black">
                                                    {a.badges.length} / {ALL_BADGES.length}
                                                </span>
                                            </div>
                                            <div className="flex flex-wrap gap-1 mt-1">
                                                {a.badges.map(b => (
                                                    <span
                                                        key={b.id}
                                                        title={`${b.title} : ${b.detail || b.description}`}
                                                        className="text-base leading-none"
                                                    >
                                                        {b.emoji}
                                                    </span>
                                                ))}
                                                {a.badges.length === 0 && (
                                                    <span className="text-xs text-slate-500 italic">Aucun badge débloqué</span>
                                                )}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="w-full sm:w-40">
                                        <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                            <div
                                                className="h-full rounded-full bg-gradient-to-r from-amber-400 to-violet-500"
                                                style={{ width: `${Math.round((a.badges.length / ALL_BADGES.length) * 100)}%` }}
                                            />
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>

                    {/* FULL CATALOG OF ALL 16 BADGES */}
                    <section className="space-y-4">
                        <div className="flex items-center gap-3">
                            <Award className="w-6 h-6 text-violet-400" />
                            <div>
                                <h2 className="text-2xl font-black text-white">Catalogue des {ALL_BADGES.length} Trophées</h2>
                                <p className="text-xs text-slate-400">Découvrez qui a débloqué chaque succès sur l'ensemble du circuit</p>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {ALL_BADGES.map(badge => {
                                const holders = allCards.filter(c => c.badges.some(b => b.id === badge.id));
                                return (
                                    <div
                                        key={badge.id}
                                        className="p-5 rounded-3xl border border-white/10 bg-slate-900/65 flex flex-col justify-between gap-4"
                                    >
                                        <div>
                                            <div className="flex items-start justify-between gap-2 mb-2">
                                                <div className="text-3xl">{badge.emoji}</div>
                                                <span className={clsx('px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase tracking-wider border', RARITY_STYLES[badge.rarity])}>
                                                    {badge.rarity}
                                                </span>
                                            </div>
                                            <h3 className="text-lg font-black text-white">{badge.title}</h3>
                                            <p className="text-xs text-slate-400 mt-1">{badge.description}</p>
                                        </div>

                                        <div className="pt-3 border-t border-white/10">
                                            {holders.length === 0 ? (
                                                <div className="text-xs text-slate-500 flex items-center gap-1.5 italic">
                                                    <Lock className="w-3.5 h-3.5" />
                                                    <span>Personne ne l'a encore débloqué</span>
                                                </div>
                                            ) : (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {holders.map(h => {
                                                        const unlocked = h.badges.find(b => b.id === badge.id);
                                                        return (
                                                            <button
                                                                key={h.id}
                                                                onClick={() => navigate(`/competitors/${h.id}`)}
                                                                title={unlocked?.detail}
                                                                className="px-2.5 py-1 rounded-lg bg-white/10 hover:bg-blue-500/25 text-xs font-bold text-white transition-colors"
                                                            >
                                                                {h.firstName}
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </section>
                </div>
            )}
        </div>
    );
};
