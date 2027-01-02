import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type ShootingFormat, type ShootingWeapon } from '../db/db';
import {
    SHOOTING_ELO_TIERS,
    SHOOTING_FORMAT_META,
    SHOOTING_WEAPON_META,
    computeContestStandings,
    computeShootingGlobalStats,
    computeShootingH2H,
    getPrestigeMeta,
    getShootingEloTier,
} from '../utils/shootingStats';
import { getFirstName } from '../utils/formatName';
import {
    SNIPER_BADGE_DEFS,
    computeShootingBadges,
    type SniperBadgeTier,
} from '../utils/shootingBadges';
import {
    Crosshair,
    Plus,
    Trophy,
    Flame,
    Target,
    Award,
    Swords,
    Calendar,
    MapPin,
    Users,
    ArrowRight,
    Crown,
    Sparkles,
    CheckCircle2,
    Clock,
    BarChart3,
    X,
} from 'lucide-react';
import clsx from 'clsx';
import { motion, AnimatePresence } from 'framer-motion';
import { AnimatedNumber } from '../components/AnimatedNumber';
import {
    PodiumMedalSvg,
    ShootingContestTrophySvg,
    StandingPodiumMedalSvg,
} from '../components/TrophyArtworks';

type HubTab = 'overview' | 'contests' | 'rankings' | 'trophies' | 'stats' | 'h2h' | 'badges';
type RankSort = 'elo' | 'winRate' | 'titles' | 'matches';

interface ShootingTrophyPiece {
    id: string;
    contestId: number;
    contestName: string;
    date: Date;
    year: number;
    location?: string;
    weapon: ShootingWeapon;
    format: ShootingFormat;
    prestige: number;
    rank: 1 | 2 | 3;
    competitorId: number;
    competitorName: string;
    participantsCount: number;
    wins: number;
    losses: number;
}

const SNIPER_TIER_STYLES: Record<SniperBadgeTier, { label: string; border: string; bg: string; pill: string; bar: string }> = {
    legend: {
        label: '💎 Légende',
        border: 'border-cyan-300/60 shadow-[0_0_24px_rgba(34,211,238,0.22)]',
        bg: 'from-cyan-950/85 via-indigo-950/80 to-slate-950',
        pill: 'bg-cyan-400/20 text-cyan-200 border-cyan-300/50',
        bar: 'from-cyan-400 via-fuchsia-400 to-indigo-400',
    },
    gold: {
        label: '🥇 Or',
        border: 'border-yellow-400/55 shadow-[0_0_18px_rgba(250,204,21,0.18)]',
        bg: 'from-amber-950/80 via-yellow-950/60 to-slate-950',
        pill: 'bg-yellow-400/20 text-yellow-200 border-yellow-400/50',
        bar: 'from-yellow-400 to-amber-500',
    },
    bronze: {
        label: '🥉 Bronze',
        border: 'border-orange-500/45',
        bg: 'from-orange-950/75 via-stone-900/90 to-slate-950',
        pill: 'bg-orange-500/20 text-orange-200 border-orange-500/45',
        bar: 'from-orange-400 to-amber-600',
    },
    locked: {
        label: '🔒 Verrouillé',
        border: 'border-white/10 opacity-75',
        bg: 'from-slate-900/90 via-slate-950 to-slate-950',
        pill: 'bg-slate-800 text-slate-400 border-slate-700',
        bar: 'from-slate-500 to-slate-400',
    },
};

export const ShootingHub = ({ readOnly = false }: { readOnly?: boolean }) => {
    const navigate = useNavigate();
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const contests = useLiveQuery(() => db.shootingContests.toArray());
    const matches = useLiveQuery(() => db.shootingMatches.toArray());

    const [activeTab, setActiveTab] = useState<HubTab>('overview');
    const [weaponFilter, setWeaponFilter] = useState<'all' | ShootingWeapon>('all');
    const [yearFilter, setYearFilter] = useState<'all' | number>('all');
    const [shotsFilter, setShotsFilter] = useState<'all' | number>('all');
    const [formatFilter, setFormatFilter] = useState<'all' | ShootingFormat>('all');
    const [rankSort, setRankSort] = useState<RankSort>('elo');

    // H2H selectors
    const [h2hA, setH2hA] = useState<number | ''>('');
    const [h2hB, setH2hB] = useState<number | ''>('');
    const [badgeFocusId, setBadgeFocusId] = useState<'all' | number>('all');
    const [trophyFocusId, setTrophyFocusId] = useState<'all' | number>('all');
    const [inspectedTrophy, setInspectedTrophy] = useState<ShootingTrophyPiece | null>(null);

    const sniperBadgeProfiles = useMemo(() => {
        return computeShootingBadges(competitors || [], contests || [], matches || []);
    }, [competitors, contests, matches]);

    const compNameMap = useMemo(() => {
        const m = new Map<number, string>();
        (competitors || []).forEach(c => {
            if (c.id !== undefined) m.set(c.id, getFirstName(c.name) || c.name);
        });
        return m;
    }, [competitors]);

    const analytics = useMemo(() => {
        return computeShootingGlobalStats(competitors || [], contests || [], matches || [], {
            weapon: weaponFilter,
            year: yearFilter,
            shots: shotsFilter,
        });
    }, [competitors, contests, matches, weaponFilter, yearFilter, shotsFilter]);

    const sortedRankings = useMemo(() => {
        const list = [...analytics.rankings];
        list.sort((a, b) => {
            if (rankSort === 'winRate') return b.winRate - a.winRate || b.matchWins - a.matchWins || b.elo - a.elo;
            if (rankSort === 'titles') return b.titles - a.titles || b.podiums - a.podiums || b.elo - a.elo;
            if (rankSort === 'matches') return b.matchesPlayed - a.matchesPlayed || b.matchWins - a.matchWins;
            return b.elo - a.elo || b.winRate - a.winRate || b.titles - a.titles;
        });
        return list;
    }, [analytics.rankings, rankSort]);

    const filteredContests = useMemo(() => {
        return [...(contests || [])]
            .filter(c => {
                if (weaponFilter !== 'all' && c.weapon !== weaponFilter) return false;
                if (yearFilter !== 'all' && new Date(c.date).getFullYear() !== yearFilter) return false;
                if (shotsFilter !== 'all' && c.shotsPerMatch !== shotsFilter) return false;
                if (formatFilter !== 'all' && c.format !== formatFilter) return false;
                return true;
            })
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
    }, [contests, weaponFilter, yearFilter, shotsFilter, formatFilter]);

    const matchesByContest = useMemo(() => {
        const m = new Map<number, typeof matches>();
        (matches || []).forEach(mt => {
            const arr = m.get(mt.contestId) || [];
            arr.push(mt);
            m.set(mt.contestId, arr);
        });
        return m;
    }, [matches]);

    // Auto-select top 2 shooters for H2H if empty
    const effectiveA: number | null = h2hA !== '' ? h2hA : (analytics.rankings[0]?.competitorId ?? null);
    const effectiveB: number | null = h2hB !== '' ? h2hB : (analytics.rankings[1]?.competitorId ?? null);

    const h2hData = useMemo(() => {
        if (effectiveA === null || effectiveB === null || effectiveA === effectiveB) return null;
        return computeShootingH2H(effectiveA, effectiveB, contests || [], matches || []);
    }, [effectiveA, effectiveB, contests, matches]);

    const shootersList = useMemo(() => {
        if (analytics.rankings.length > 0) {
            return analytics.rankings.map(r => ({ id: r.competitorId, name: r.firstName }));
        }
        return (competitors || [])
            .filter(c => c.id !== undefined)
            .map(c => ({ id: c.id!, name: getFirstName(c.name) || c.name }))
            .sort((a, b) => a.name.localeCompare(b.name));
    }, [analytics.rankings, competitors]);

    const shootingTrophyShowcases = useMemo(() => {
        const byShooter = new Map<
            number,
            {
                competitorId: number;
                firstName: string;
                titles: ShootingTrophyPiece[];
                medals: ShootingTrophyPiece[];
                rifleTitles: number;
                pistolTitles: number;
            }
        >();

        filteredContests.forEach(contest => {
            if (contest.status !== 'finished' || contest.id === undefined) return;
            const cMatches = matchesByContest.get(contest.id) || [];
            if (cMatches.length === 0) return;
            const standings = computeContestStandings(contest, cMatches);
            if (standings.length === 0) return;

            const cDate = new Date(contest.date);
            const yr = isNaN(cDate.getTime()) ? new Date().getFullYear() : cDate.getFullYear();

            standings.slice(0, 3).forEach((row, idx) => {
                const rank = (idx + 1) as 1 | 2 | 3;
                const cid = row.competitorId;
                const firstName = compNameMap.get(cid) || `#${cid}`;
                const entry = byShooter.get(cid) || {
                    competitorId: cid,
                    firstName,
                    titles: [],
                    medals: [],
                    rifleTitles: 0,
                    pistolTitles: 0,
                };
                const piece: ShootingTrophyPiece = {
                    id: `${contest.id}-${cid}-${rank}`,
                    contestId: contest.id!,
                    contestName: contest.name,
                    date: cDate,
                    year: yr,
                    location: contest.location,
                    weapon: contest.weapon,
                    format: contest.format,
                    prestige: contest.prestige ?? 1,
                    rank,
                    competitorId: cid,
                    competitorName: firstName,
                    participantsCount: contest.participantIds.length,
                    wins: row.wins,
                    losses: row.losses,
                };
                if (rank === 1) {
                    entry.titles.push(piece);
                    if (contest.weapon === 'rifle') entry.rifleTitles += 1;
                    else entry.pistolTitles += 1;
                } else {
                    entry.medals.push(piece);
                }
                byShooter.set(cid, entry);
            });
        });

        const list = Array.from(byShooter.values());
        list.forEach(s => {
            s.titles.sort((a, b) => b.prestige - a.prestige || b.date.getTime() - a.date.getTime());
            s.medals.sort((a, b) => a.rank - b.rank || b.date.getTime() - a.date.getTime());
        });
        list.sort(
            (a, b) =>
                b.titles.length - a.titles.length ||
                b.medals.length - a.medals.length ||
                a.firstName.localeCompare(b.firstName)
        );
        return list;
    }, [filteredContests, matchesByContest, compNameMap]);

    const tabs: { id: HubTab; label: string; icon: typeof Trophy }[] = [
        { id: 'overview', label: "Vue d'ensemble", icon: Crosshair },
        { id: 'contests', label: `Tournois (${filteredContests.length})`, icon: Trophy },
        { id: 'rankings', label: 'Classement Tir', icon: Crown },
        { id: 'trophies', label: `Vitrines Tir (${shootingTrophyShowcases.length})`, icon: Sparkles },
        { id: 'stats', label: 'Stats & Records', icon: BarChart3 },
        { id: 'h2h', label: 'Face-à-Face', icon: Swords },
        { id: 'badges', label: `Badges Tir (${SNIPER_BADGE_DEFS.length})`, icon: Award },
    ];

    const accentBorder = (accent: string) => {
        if (accent === 'amber') return 'border-amber-500/35 bg-amber-500/10 text-amber-300';
        if (accent === 'cyan') return 'border-cyan-500/35 bg-cyan-500/10 text-cyan-300';
        if (accent === 'emerald') return 'border-emerald-500/35 bg-emerald-500/10 text-emerald-300';
        if (accent === 'rose') return 'border-rose-500/35 bg-rose-500/10 text-rose-300';
        if (accent === 'purple') return 'border-purple-500/35 bg-purple-500/10 text-purple-300';
        return 'border-yellow-500/35 bg-yellow-500/10 text-yellow-300';
    };

    return (
        <div className="space-y-8 pb-16">
            {/* Tactical Shooting Range Hero */}
            <div className="relative overflow-hidden rounded-3xl border border-amber-500/25 bg-gradient-to-br from-slate-950 via-stone-900/95 to-amber-950/60 p-6 sm:p-8 shadow-2xl">
                <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-amber-500/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-20 w-64 h-64 rounded-full bg-orange-600/15 blur-3xl" />

                {/* Decorative 5-target biathlon shooting range bar */}
                <div className="pointer-events-none hidden lg:flex items-center gap-3 absolute top-6 right-8 opacity-25">
                    {[0, 1, 2, 3, 4].map(i => (
                        <div
                            key={i}
                            className="w-8 h-8 rounded-full border-2 border-amber-400/70 flex items-center justify-center bg-slate-950"
                        >
                            <div className={clsx('w-4 h-4 rounded-full', i < 4 ? 'bg-amber-300' : 'bg-slate-800')} />
                        </div>
                    ))}
                </div>

                <div className="relative z-10 space-y-6">
                    <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                        <div>
                            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-black uppercase tracking-widest mb-3">
                                <Crosshair className="w-3.5 h-3.5" />
                                <span>Pas de Tir • Carabine & Pistolet (100% Indépendant)</span>
                            </div>
                            <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                                Concours de Tir
                            </h1>
                            <p className="text-slate-300 text-sm sm:text-base mt-1.5 max-w-2xl">
                                Poules, phases finales, duels, triels et relais avec classement Elo progressif par paliers (+250 Elo), confrontations directes et suivi des carabines #1, #2 et #3.
                            </p>
                        </div>

                        {!readOnly && (
                            <button
                                type="button"
                                onClick={() => navigate('/shooting/new')}
                                className="inline-flex items-center justify-center gap-2.5 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-amber-500 via-orange-500 to-rose-500 hover:from-amber-400 hover:via-orange-400 hover:to-rose-400 text-slate-950 font-black text-sm shadow-xl shadow-amber-500/25 transition-all hover:scale-[1.02] shrink-0 cursor-pointer"
                            >
                                <Plus className="w-5 h-5 stroke-[2.5]" />
                                <span>Nouveau Concours de Tir</span>
                            </button>
                        )}
                    </div>

                    {/* Global Filter Strip + KPIs */}
                    <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pt-2 border-t border-white/10">
                        <div className="flex flex-wrap items-center gap-2">
                            {(['all', 'rifle', 'pistol'] as const).map(w => (
                                <button
                                    key={w}
                                    type="button"
                                    onClick={() => setWeaponFilter(w)}
                                    className={clsx(
                                        'px-3.5 py-1.5 rounded-xl text-xs font-black border transition-all cursor-pointer',
                                        weaponFilter === w
                                            ? 'bg-amber-500 text-slate-950 border-amber-300 shadow-lg shadow-amber-500/20'
                                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    {w === 'all'
                                        ? '🎯 Toutes Armes'
                                        : w === 'rifle'
                                            ? '🎯 Carabine'
                                            : '🔫 Pistolet'}
                                </button>
                            ))}

                            {analytics.availableYears.length > 0 && (
                                <select
                                    value={yearFilter === 'all' ? 'all' : String(yearFilter)}
                                    onChange={e => setYearFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                                    className="bg-slate-900/90 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-400"
                                >
                                    <option value="all">Toutes saisons</option>
                                    {analytics.availableYears.map(y => (
                                        <option key={y} value={y}>
                                            Saison {y}
                                        </option>
                                    ))}
                                </select>
                            )}

                            {analytics.availableShotCounts.length > 0 && (
                                <select
                                    value={shotsFilter === 'all' ? 'all' : String(shotsFilter)}
                                    onChange={e => setShotsFilter(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                                    className="bg-slate-900/90 border border-white/15 rounded-xl px-3 py-1.5 text-xs font-bold text-slate-200 focus:outline-none focus:border-amber-400"
                                >
                                    <option value="all">Tous formats (tirs)</option>
                                    {analytics.availableShotCounts.map(s => (
                                        <option key={s} value={s}>
                                            🎯 {s} tirs
                                        </option>
                                    ))}
                                </select>
                            )}
                        </div>

                        <div className="flex flex-wrap items-center gap-3 text-xs">
                            <div className="px-3 py-1.5 rounded-xl bg-slate-950/60 border border-white/10">
                                <span className="text-slate-400">Tournois : </span>
                                <AnimatedNumber value={analytics.totalContests} className="font-black text-white font-mono" />
                            </div>
                            <div className="px-3 py-1.5 rounded-xl bg-slate-950/60 border border-white/10">
                                <span className="text-slate-400">Matchs : </span>
                                <AnimatedNumber value={analytics.totalFinishedMatches} className="font-black text-amber-300 font-mono" />
                            </div>
                            <div className="px-3 py-1.5 rounded-xl bg-slate-950/60 border border-white/10">
                                <span className="text-slate-400">Classés Elo : </span>
                                <AnimatedNumber value={analytics.rankings.length} className="font-black text-cyan-300 font-mono" />
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Sub-Navigation Tabs with smooth sliding indicator */}
            <div className="flex flex-wrap gap-2">
                {tabs.map(t => {
                    const Icon = t.icon;
                    const active = activeTab === t.id;
                    return (
                        <button
                            key={t.id}
                            type="button"
                            onClick={() => setActiveTab(t.id)}
                            className={clsx(
                                'relative inline-flex items-center gap-2 px-4 py-2.5 rounded-2xl text-sm font-bold border transition-colors cursor-pointer',
                                active
                                    ? 'text-amber-200 border-amber-400/50'
                                    : 'bg-slate-900/60 text-slate-400 border-white/10 hover:text-white hover:bg-white/5'
                            )}
                        >
                            {active && (
                                <motion.span
                                    layoutId="shooting-hub-tab-pill"
                                    transition={{ type: 'spring', stiffness: 420, damping: 32 }}
                                    className="absolute inset-0 rounded-2xl bg-gradient-to-r from-amber-500/25 to-orange-500/25 shadow-lg shadow-amber-500/10"
                                />
                            )}
                            <Icon className="relative z-10 w-4 h-4" />
                            <span className="relative z-10">{t.label}</span>
                        </button>
                    );
                })}
            </div>

            {/* EMPTY STATE */}
            {filteredContests.length === 0 && activeTab !== 'h2h' && (
                <div className="glass-panel p-10 rounded-3xl border border-amber-500/20 text-center space-y-5">
                    <div className="w-16 h-16 rounded-2xl bg-amber-500/15 border border-amber-400/30 flex items-center justify-center mx-auto text-amber-300">
                        <Crosshair className="w-8 h-8" />
                    </div>
                    <div className="space-y-1.5">
                        <h2 className="text-2xl font-black text-white">Aucun concours de tir enregistré</h2>
                        <p className="text-slate-400 text-sm max-w-md mx-auto">
                            {readOnly
                                ? 'Aucun concours de tir n’est encore présent dans les données synchronisées. Créez-en sur Biathlon-app puis exportez le fichier JSON !'
                                : 'Lancez votre premier tournoi Carabine ou Pistolet : poules, phase finale, championnat, duels à 2 ou triels à 3 !'}
                        </p>
                    </div>
                    {!readOnly && (
                        <button
                            type="button"
                            onClick={() => navigate('/shooting/new')}
                            className="inline-flex items-center gap-2 px-6 py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-black shadow-lg hover:scale-[1.02] transition-all cursor-pointer"
                        >
                            <Plus className="w-5 h-5" />
                            <span>Créer le 1er Concours de Tir</span>
                        </button>
                    )}
                </div>
            )}

            {/* ================================================================= */}
            {/* TAB 1: OVERVIEW                                                   */}
            {/* ================================================================= */}
            {activeTab === 'overview' && filteredContests.length > 0 && (
                <div className="space-y-8">
                    {/* Top 3 Podium Cards */}
                    {analytics.rankings.length > 0 && (
                        <div className="space-y-4">
                            <div className="flex items-center justify-between">
                                <h2 className="text-xl font-black text-white flex items-center gap-2">
                                    <Crown className="w-5 h-5 text-yellow-400" />
                                    <span>Podium Général Tir</span>
                                </h2>
                                <button
                                    type="button"
                                    onClick={() => setActiveTab('rankings')}
                                    className="text-xs font-bold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                                >
                                    <span>Classement complet</span>
                                    <ArrowRight className="w-3.5 h-3.5" />
                                </button>
                            </div>

                            <div className="relative overflow-hidden rounded-3xl border border-amber-500/20 bg-slate-950/75 p-5 sm:p-6 shadow-2xl">
                                <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-44 rounded-full bg-amber-400/15 blur-3xl" />
                                <div className="relative grid grid-cols-1 md:grid-cols-3 items-end gap-4 pt-2">
                                    {(() => {
                                        const top3 = analytics.rankings.slice(0, 3);
                                        const ordered = [
                                            top3[1] ? { row: top3[1], rank: 2 as const, orderCls: 'order-2 md:order-1', minH: 'md:min-h-[168px]' } : null,
                                            top3[0] ? { row: top3[0], rank: 1 as const, orderCls: 'order-1 md:order-2', minH: 'md:min-h-[204px]' } : null,
                                            top3[2] ? { row: top3[2], rank: 3 as const, orderCls: 'order-3 md:order-3', minH: 'md:min-h-[148px]' } : null,
                                        ].filter(Boolean) as { row: (typeof top3)[number]; rank: 1 | 2 | 3; orderCls: string; minH: string }[];

                                        return ordered.map(({ row, rank, orderCls, minH }) => {
                                            const tierStyle =
                                                rank === 1
                                                    ? {
                                                        card: 'border-yellow-400/55 border-t-4 border-t-yellow-400 bg-[radial-gradient(ellipse_at_top,rgba(250,204,21,0.20),rgba(9,13,22,0.96)_68%)] shadow-[0_14px_38px_rgba(250,204,21,0.20)]',
                                                        step: 'from-yellow-200 via-amber-400 to-yellow-700 text-slate-950 py-2.5 text-sm',
                                                        eloCls: 'text-yellow-300',
                                                    }
                                                    : rank === 2
                                                        ? {
                                                            card: 'border-slate-300/40 border-t-4 border-t-slate-300 bg-[radial-gradient(ellipse_at_top,rgba(226,232,240,0.14),rgba(9,13,22,0.96)_68%)] shadow-[0_10px_28px_rgba(148,163,184,0.14)]',
                                                            step: 'from-slate-100 via-slate-300 to-slate-500 text-slate-950 py-1.5 text-xs',
                                                            eloCls: 'text-slate-100',
                                                        }
                                                        : {
                                                            card: 'border-amber-600/45 border-t-4 border-t-amber-500 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.14),rgba(9,13,22,0.96)_68%)] shadow-[0_10px_28px_rgba(217,119,6,0.14)]',
                                                            step: 'from-orange-300 via-amber-600 to-amber-900 text-white py-1 text-xs',
                                                            eloCls: 'text-amber-300',
                                                        };

                                            return (
                                                <div
                                                    key={row.competitorId}
                                                    onClick={() => {
                                                        setTrophyFocusId(row.competitorId);
                                                        setActiveTab('trophies');
                                                    }}
                                                    className={clsx('group flex flex-col items-center cursor-pointer', orderCls)}
                                                    title={`Voir la vitrine Tir de ${row.firstName}`}
                                                >
                                                    <div
                                                        className={clsx(
                                                            'relative w-full rounded-t-2xl rounded-b-lg border px-4 py-4 flex flex-col justify-between gap-3 transition-transform duration-300 group-hover:-translate-y-1.5 overflow-hidden',
                                                            tierStyle.card,
                                                            minH
                                                        )}
                                                    >
                                                        {rank === 1 && (
                                                            <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-32 h-24 bg-yellow-300/20 blur-2xl" />
                                                        )}
                                                        <div className="relative flex items-start justify-between gap-2">
                                                            <div className="flex items-center gap-2.5">
                                                                <PodiumMedalSvg
                                                                    rank={rank}
                                                                    location="Feucherolles"
                                                                    size={rank === 1 ? 42 : 36}
                                                                    className="drop-shadow-[0_6px_10px_rgba(0,0,0,0.65)] shrink-0"
                                                                />
                                                                <div className="min-w-0">
                                                                    <div className={clsx('font-black text-white truncate', rank === 1 ? 'text-2xl' : 'text-xl')}>
                                                                        {row.firstName}
                                                                    </div>
                                                                    <div className="text-[11px] text-slate-400">
                                                                        {row.titles} titre{row.titles > 1 ? 's' : ''} • {row.podiums} pod. • {row.matchWins}V-{row.matchLosses}D
                                                                    </div>
                                                                </div>
                                                            </div>
                                                            <span
                                                                className={clsx(
                                                                    'px-2 py-0.5 rounded-full text-[10px] font-black font-mono border shrink-0',
                                                                    row.eloDeltaFromStart >= 0
                                                                        ? 'bg-emerald-500/20 text-emerald-300 border-emerald-400/35'
                                                                        : 'bg-rose-500/20 text-rose-300 border-rose-400/35'
                                                                )}
                                                            >
                                                                {row.eloDeltaFromStart >= 0 ? `+${row.eloDeltaFromStart}` : row.eloDeltaFromStart}
                                                            </span>
                                                        </div>

                                                        <div className="relative flex items-center justify-between pt-2.5 border-t border-white/10 text-xs">
                                                            <div className="flex items-center gap-1.5">
                                                                <span className={clsx('font-black font-mono', rank === 1 ? 'text-xl' : 'text-lg', tierStyle.eloCls)}>
                                                                    Elo {row.elo}
                                                                </span>
                                                                <span className={clsx('px-2 py-0.5 rounded-md text-[10px] font-black border', getShootingEloTier(row.elo).badgeClass)}>
                                                                    {getShootingEloTier(row.elo).shortLabel}
                                                                </span>
                                                            </div>
                                                            <span className="text-emerald-300 font-black font-mono">
                                                                {row.winRate.toFixed(0)}%
                                                            </span>
                                                        </div>
                                                    </div>

                                                    {/* Brushed Metallic Podium Step */}
                                                    <div
                                                        className={clsx(
                                                            'w-[94%] rounded-b-xl bg-gradient-to-r text-center font-mono font-black tracking-widest shadow-lg border-t border-white/30',
                                                            tierStyle.step
                                                        )}
                                                    >
                                                        #{rank}
                                                    </div>
                                                </div>
                                            );
                                        });
                                    })()}
                                </div>
                            </div>
                        </div>
                    )}

                    {/* Recent Contests */}
                    <div className="space-y-4">
                        <div className="flex items-center justify-between">
                            <h2 className="text-xl font-black text-white flex items-center gap-2">
                                <Trophy className="w-5 h-5 text-amber-400" />
                                <span>Derniers Concours</span>
                            </h2>
                            <button
                                type="button"
                                onClick={() => setActiveTab('contests')}
                                className="text-xs font-bold text-amber-300 hover:text-amber-200 inline-flex items-center gap-1 cursor-pointer"
                            >
                                <span>Tous les tournois</span>
                                <ArrowRight className="w-3.5 h-3.5" />
                            </button>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            {filteredContests.slice(0, 4).map(contest => {
                                const cMatches = matchesByContest.get(contest.id!) || [];
                                const done = cMatches.filter(m => m.status === 'finished').length;
                                const standings = computeContestStandings(contest, cMatches);
                                const winner = standings[0];
                                const wMeta = SHOOTING_WEAPON_META[contest.weapon];
                                const fMeta = SHOOTING_FORMAT_META[contest.format];
                                const pMeta = getPrestigeMeta(contest.prestige);

                                return (
                                    <div
                                        key={contest.id}
                                        onClick={() => navigate(`/shooting/${contest.id}`)}
                                        className="glass-panel p-5 rounded-2xl border border-white/10 hover:border-amber-400/50 transition-all cursor-pointer group space-y-3"
                                    >
                                        <div className="flex items-start justify-between gap-2">
                                            <div className="flex flex-wrap items-center gap-1.5">
                                                <span className={clsx('px-2.5 py-0.5 rounded-full text-[11px] font-black border', wMeta.badgeClass)}>
                                                    {wMeta.emoji} {wMeta.label}
                                                </span>
                                                <span className={clsx('px-2.5 py-0.5 rounded-full text-[11px] font-bold border', fMeta.badgeClass)}>
                                                    {fMeta.short}
                                                </span>
                                                <span className={clsx('px-2 py-0.5 rounded-full text-[11px] font-bold border', pMeta.colorClass)}>
                                                    {pMeta.stars}
                                                </span>
                                            </div>
                                            <span
                                                className={clsx(
                                                    'inline-flex items-center gap-1 text-[11px] font-bold px-2 py-0.5 rounded-full',
                                                    contest.status === 'finished'
                                                        ? 'bg-emerald-500/15 text-emerald-300'
                                                        : 'bg-amber-500/15 text-amber-300 animate-pulse'
                                                )}
                                            >
                                                {contest.status === 'finished' ? (
                                                    <>
                                                        <CheckCircle2 className="w-3 h-3" /> Terminé
                                                    </>
                                                ) : (
                                                    <>
                                                        <Clock className="w-3 h-3" /> En cours
                                                    </>
                                                )}
                                            </span>
                                        </div>

                                        <div>
                                            <h3 className="text-lg font-black text-white group-hover:text-amber-300 transition-colors">
                                                {contest.name}
                                            </h3>
                                            <div className="flex flex-wrap items-center gap-3 text-xs text-slate-400 mt-1">
                                                <span className="inline-flex items-center gap-1">
                                                    <Calendar className="w-3.5 h-3.5" />
                                                    {new Date(contest.date).toLocaleDateString('fr-FR')}
                                                </span>
                                                {contest.location && (
                                                    <span className="inline-flex items-center gap-1">
                                                        <MapPin className="w-3.5 h-3.5 text-amber-400" />
                                                        {contest.location}
                                                    </span>
                                                )}
                                                <span className="inline-flex items-center gap-1">
                                                    <Users className="w-3.5 h-3.5" />
                                                    {contest.participantIds.length} tireurs
                                                </span>
                                                <span>
                                                    🎯 {contest.shotsPerMatch} tirs ({contest.playersPerMatch} par série)
                                                </span>
                                            </div>
                                        </div>

                                        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-xs">
                                            {winner ? (
                                                <span className="font-bold text-yellow-300">
                                                    🥇 {contest.status === 'finished' ? 'Vainqueur' : 'Leader'} : {compNameMap.get(winner.competitorId)}
                                                </span>
                                            ) : (
                                                <span className="text-slate-500 italic">Matchs à jouer ({done}/{cMatches.length})</span>
                                            )}
                                            <span className="text-slate-400 font-mono">
                                                {done}/{cMatches.length} matchs
                                            </span>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </div>

                    {/* Hall of Fame / Records Preview */}
                    {analytics.records.length > 0 && (
                        <div className="space-y-4">
                            <h2 className="text-xl font-black text-white flex items-center gap-2">
                                <Sparkles className="w-5 h-5 text-amber-400" />
                                <span>Rois du Pas de Tir</span>
                            </h2>
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                                {analytics.records.map(rec => (
                                    <div
                                        key={rec.id}
                                        className={clsx('glass-panel p-5 rounded-2xl border space-y-2', accentBorder(rec.accent))}
                                    >
                                        <div className="text-xs font-black uppercase tracking-wider opacity-85">{rec.title}</div>
                                        <div className="flex items-baseline justify-between gap-2">
                                            <span className="text-2xl font-black text-white">{rec.firstName}</span>
                                            <span className="text-lg font-black font-mono">{rec.value}</span>
                                        </div>
                                        <div className="text-xs text-slate-300">{rec.subtitle}</div>
                                    </div>
                                ))}
                            </div>
                        </div>
                    )}
                </div>
            )}

            {/* ================================================================= */}
            {/* TAB 2: ALL CONTESTS                                               */}
            {/* ================================================================= */}
            {activeTab === 'contests' && filteredContests.length > 0 && (
                <div className="space-y-5">
                    <div className="flex flex-wrap items-center gap-2">
                        {(['all', 'poules_ko', 'bracket', 'league', 'duels', 'relay'] as const).map(f => (
                            <button
                                key={f}
                                type="button"
                                onClick={() => setFormatFilter(f)}
                                className={clsx(
                                    'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                    formatFilter === f
                                        ? 'bg-amber-500/25 text-amber-200 border-amber-400/50'
                                        : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                                )}
                            >
                                {f === 'all' ? 'Tous formats' : SHOOTING_FORMAT_META[f].short}
                            </button>
                        ))}
                    </div>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                        {filteredContests.map(contest => {
                            const cMatches = matchesByContest.get(contest.id!) || [];
                            const done = cMatches.filter(m => m.status === 'finished').length;
                            const standings = computeContestStandings(contest, cMatches);
                            const podium = standings.slice(0, 3);
                            const wMeta = SHOOTING_WEAPON_META[contest.weapon];
                            const fMeta = SHOOTING_FORMAT_META[contest.format];
                            const pMeta = getPrestigeMeta(contest.prestige);

                            return (
                                <div
                                    key={contest.id}
                                    onClick={() => navigate(`/shooting/${contest.id}`)}
                                    className="glass-panel p-5 rounded-2xl border border-white/10 hover:border-amber-400/50 transition-all cursor-pointer group space-y-3"
                                >
                                    <div className="flex items-start justify-between gap-2">
                                        <div className="flex flex-wrap gap-1.5">
                                            <span className={clsx('px-2.5 py-0.5 rounded-full text-[11px] font-black border', wMeta.badgeClass)}>
                                                {wMeta.emoji} {wMeta.label}
                                            </span>
                                            <span className={clsx('px-2.5 py-0.5 rounded-full text-[11px] font-bold border', fMeta.badgeClass)}>
                                                {fMeta.short}
                                            </span>
                                            <span className={clsx('px-2 py-0.5 rounded-full text-[11px] font-bold border', pMeta.colorClass)}>
                                                {pMeta.stars}
                                            </span>
                                        </div>
                                        <span
                                            className={clsx(
                                                'text-[11px] font-bold px-2.5 py-0.5 rounded-full',
                                                contest.status === 'finished'
                                                    ? 'bg-emerald-500/15 text-emerald-300'
                                                    : 'bg-amber-500/15 text-amber-300'
                                            )}
                                        >
                                            {contest.status === 'finished' ? 'Terminé' : 'En cours'}
                                        </span>
                                    </div>

                                    <div>
                                        <h3 className="text-xl font-black text-white group-hover:text-amber-300 transition-colors">
                                            {contest.name}
                                        </h3>
                                        <div className="flex flex-wrap gap-3 text-xs text-slate-400 mt-1">
                                            <span>📅 {new Date(contest.date).toLocaleDateString('fr-FR')}</span>
                                            {contest.location && <span>📍 {contest.location}</span>}
                                            <span>👥 {contest.participantIds.length} tireurs</span>
                                            <span>🎯 {contest.shotsPerMatch} tirs ({contest.playersPerMatch}p)</span>
                                        </div>
                                    </div>

                                    {podium.length > 0 && (
                                        <div className="flex flex-wrap gap-2 pt-2 border-t border-white/10 text-xs">
                                            {podium.map((p, idx) => (
                                                <span key={p.competitorId} className="px-2.5 py-1 rounded-lg bg-white/5 font-bold text-slate-200">
                                                    {idx === 0 ? '🥇' : idx === 1 ? '🥈' : '🥉'} {compNameMap.get(p.competitorId)}
                                                    <span className="text-slate-400 font-mono ml-1.5">{p.wins}V-{p.losses}D</span>
                                                </span>
                                            ))}
                                        </div>
                                    )}

                                    <div className="flex items-center justify-between text-xs text-slate-400 pt-1">
                                        <span>Progression : {done}/{cMatches.length} matchs</span>
                                        <span className="text-amber-300 font-bold inline-flex items-center gap-1 group-hover:translate-x-1 transition-transform">
                                            Ouvrir <ArrowRight className="w-3.5 h-3.5" />
                                        </span>
                                    </div>
                                </div>
                            );
                        })}
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* TAB 3: GLOBAL SHOOTING RANKINGS (PURE ELO)                        */}
            {/* ================================================================= */}
            {activeTab === 'rankings' && sortedRankings.length > 0 && (
                <div className="space-y-4">
                    <div className="flex flex-wrap items-center justify-between gap-3">
                        <div>
                            <h2 className="text-xl font-black text-white">Classement Elo — Concours de Tir</h2>
                            <p className="text-xs text-slate-400">
                                Départ à 1000 dès la 1ère manche • Gains bien supérieurs aux pertes (perdre contre plus fort coûte à peine 1–3 pts) • Paliers tous les +250 Elo (gains de plus en plus exigeants).
                            </p>
                        </div>
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                            <span className="text-slate-400 mr-1">Trier par :</span>
                            {(
                                [
                                    { id: 'elo', label: 'Elo' },
                                    { id: 'winRate', label: '% Victoires' },
                                    { id: 'titles', label: 'Titres' },
                                    { id: 'matches', label: 'Matchs' },
                                ] as const
                            ).map(s => (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setRankSort(s.id)}
                                    className={clsx(
                                        'px-3 py-1.5 rounded-xl font-bold border transition-all cursor-pointer',
                                        rankSort === s.id
                                            ? 'bg-amber-500 text-slate-950 border-amber-300'
                                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    {s.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="glass-panel rounded-3xl border border-white/10 overflow-x-auto">
                        <table className="w-full text-left border-collapse">
                            <thead className="bg-white/5 text-[11px] uppercase tracking-wider text-slate-400">
                                <tr>
                                    <th className="p-4">#</th>
                                    <th className="p-4">Tireur</th>
                                    <th className="p-4 text-right">Elo</th>
                                    <th className="p-4 text-right">Évol. (vs 1000)</th>
                                    <th className="p-4 text-center">Bilan (V-D)</th>
                                    <th className="p-4 text-right">Ratio</th>
                                    <th className="p-4 text-center">Titres / Pod.</th>
                                    <th className="p-4 text-center">Phase KO</th>
                                    <th className="p-4 text-right">Série Max</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5 text-sm">
                                {sortedRankings.map((r, idx) => (
                                    <tr key={r.competitorId} className="hover:bg-white/5 transition-colors">
                                        <td className="p-4 font-black font-mono text-slate-400">
                                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                                        </td>
                                        <td className="p-4">
                                            <div className="font-black text-white flex items-center gap-2">
                                                <span>{r.firstName}</span>
                                                {r.currentStreak >= 3 && (
                                                    <span className="text-[10px] px-1.5 py-0.5 rounded-full bg-orange-500/20 text-orange-300 border border-orange-500/30 font-bold">
                                                        🔥 {r.currentStreak}
                                                    </span>
                                                )}
                                            </div>
                                            <div className="text-[11px] text-slate-500">
                                                {r.contestsPlayed} tournoi{r.contestsPlayed > 1 ? 's' : ''} • {r.matchesPlayed} manche{r.matchesPlayed > 1 ? 's' : ''}
                                            </div>
                                        </td>
                                        <td className="p-4 text-right">
                                            <div className="inline-flex flex-col items-end gap-1">
                                                <span
                                                    className={clsx(
                                                        'px-2.5 py-1 rounded-lg font-mono font-black text-sm border',
                                                        getShootingEloTier(r.elo).badgeClass
                                                    )}
                                                >
                                                    {r.elo}
                                                </span>
                                                <span className="text-[10px] font-bold text-slate-400">
                                                    {getShootingEloTier(r.elo).shortLabel}
                                                </span>
                                            </div>
                                        </td>
                                        <td className="p-4 text-right font-mono font-black text-xs">
                                            <span className={r.eloDeltaFromStart >= 0 ? 'text-emerald-400' : 'text-rose-400'}>
                                                {r.eloDeltaFromStart >= 0 ? `+${r.eloDeltaFromStart}` : r.eloDeltaFromStart}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center font-mono">
                                            <span className="text-emerald-400 font-bold">{r.matchWins}V</span>
                                            <span className="text-slate-500">-</span>
                                            <span className="text-rose-400 font-bold">{r.matchLosses}D</span>
                                        </td>
                                        <td className="p-4 text-right font-mono font-black text-cyan-300">
                                            {r.winRate.toFixed(0)}%
                                        </td>
                                        <td className="p-4 text-center font-mono">
                                            <span className="text-yellow-300 font-bold">{r.titles}</span>
                                            <span className="text-slate-500"> / </span>
                                            <span className="text-slate-200 font-bold">{r.podiums}</span>
                                        </td>
                                        <td className="p-4 text-center font-mono text-purple-300">
                                            {r.koPlayed > 0 ? `${r.koWins}V/${r.koPlayed}` : '—'}
                                        </td>
                                        <td className="p-4 text-right font-mono text-orange-300 font-bold">
                                            {r.bestWinStreak > 0 ? `🔥 ${r.bestWinStreak}` : '—'}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>

                    {/* 250-Elo Brackets Legend */}
                    <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-2.5">
                        <div className="text-xs font-black uppercase tracking-wider text-amber-300">
                            Paliers de Progression Elo (tous les +250 pts)
                        </div>
                        <div className="flex flex-wrap gap-2">
                            {SHOOTING_ELO_TIERS.filter(t => t.tierNumber >= 1).map(t => (
                                <span
                                    key={t.tierNumber}
                                    className={clsx('px-2.5 py-1 rounded-lg text-[11px] font-bold border inline-flex items-center gap-1.5', t.badgeClass)}
                                >
                                    <span>{t.shortLabel}</span>
                                    <span className="font-mono opacity-80">Gain ×{t.winMult.toFixed(2)}</span>
                                </span>
                            ))}
                        </div>
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* TAB 4: STATS & RECORDS                                            */}
            {/* ================================================================= */}
            {activeTab === 'stats' && filteredContests.length > 0 && (
                <div className="space-y-8">
                    {/* Hall of Fame Records */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
                        {analytics.records.map(rec => (
                            <div
                                key={rec.id}
                                className={clsx('glass-panel p-5 rounded-2xl border space-y-2', accentBorder(rec.accent))}
                            >
                                <div className="text-xs font-black uppercase tracking-wider opacity-85">{rec.title}</div>
                                <div className="flex items-baseline justify-between gap-2">
                                    <span className="text-2xl font-black text-white">{rec.firstName}</span>
                                    <span className="text-xl font-black font-mono">{rec.value}</span>
                                </div>
                                <div className="text-xs text-slate-300">{rec.subtitle}</div>
                            </div>
                        ))}
                    </div>

                    {/* Breakdown by Shot Count (10 tirs, 20 tirs, etc.) */}
                    {analytics.availableShotCounts.length > 0 && analytics.rankings.length > 0 && (
                        <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-4">
                            <h3 className="text-lg font-black text-white flex items-center gap-2">
                                <BarChart3 className="w-5 h-5 text-cyan-400" />
                                <span>Ratio de Victoires selon le Nombre de Tirs</span>
                            </h3>
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-sm">
                                    <thead className="bg-white/5 text-[11px] uppercase tracking-wider text-slate-400">
                                        <tr>
                                            <th className="p-3.5">Tireur</th>
                                            <th className="p-3.5 text-center">Global</th>
                                            {analytics.availableShotCounts.map(sc => (
                                                <th key={sc} className="p-3.5 text-center">
                                                    🎯 {sc} tirs
                                                </th>
                                            ))}
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {analytics.rankings.map(r => (
                                            <tr key={r.competitorId} className="hover:bg-white/5">
                                                <td className="p-3.5 font-bold text-white">{r.firstName}</td>
                                                <td className="p-3.5 text-center font-mono text-amber-300 font-bold">
                                                    {r.matchWins}V/{r.matchesPlayed} ({r.winRate.toFixed(0)}%)
                                                </td>
                                                {analytics.availableShotCounts.map(sc => {
                                                    const st = r.byShots[sc];
                                                    return (
                                                        <td key={sc} className="p-3.5 text-center font-mono">
                                                            {st && st.played > 0 ? (
                                                                <span className={clsx('font-bold', st.winRate >= 50 ? 'text-emerald-300' : 'text-slate-300')}>
                                                                    {st.wins}V/{st.played}{' '}
                                                                    <span className="text-xs text-slate-400">({st.winRate.toFixed(0)}%)</span>
                                                                </span>
                                                            ) : (
                                                                <span className="text-slate-600">—</span>
                                                            )}
                                                        </td>
                                                    );
                                                })}
                                            </tr>
                                        ))}
                                    </tbody>
                                </table>
                            </div>
                        </div>
                    )}

                    {/* Stats by Gun Number (#1, #2, #3) */}
                    <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-5">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <h3 className="text-lg font-black text-white flex items-center gap-2">
                                <Crosshair className="w-5 h-5 text-cyan-400" />
                                <span>Statistiques des Carabines / Pistolets (#1 · #2 · #3)</span>
                            </h3>
                            <span className="text-xs text-slate-400">
                                Quelle arme gagne le plus souvent ?
                            </span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                            {analytics.gunStats.map(g => {
                                const bestShooter = [...analytics.rankings]
                                    .filter(r => r.byGun[g.gunNumber].played > 0)
                                    .sort((a, b) => {
                                        const ga = a.byGun[g.gunNumber];
                                        const gb = b.byGun[g.gunNumber];
                                        return gb.wins / gb.played - ga.wins / ga.played || gb.wins - ga.wins;
                                    })[0];
                                return (
                                    <div
                                        key={g.gunNumber}
                                        className="p-4 rounded-2xl bg-slate-950/70 border border-cyan-500/25 space-y-2"
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className="text-sm font-black text-cyan-300">
                                                🎯 Arme #{g.gunNumber}
                                            </span>
                                            <span className="font-mono text-xs text-slate-400">
                                                {g.played} utilisation{g.played > 1 ? 's' : ''}
                                            </span>
                                        </div>
                                        <div className="flex items-baseline justify-between">
                                            <span className="text-3xl font-black font-mono text-white">
                                                {g.played > 0 ? `${g.winRate.toFixed(0)}%` : '—'}
                                            </span>
                                            <span className="text-xs font-mono text-emerald-300 font-bold">
                                                {g.wins}V / {g.played}
                                            </span>
                                        </div>
                                        <div className="text-xs text-slate-400 pt-1 border-t border-white/10">
                                            {bestShooter ? (
                                                <span>
                                                    Meilleur avec #{g.gunNumber} :{' '}
                                                    <strong className="text-white">{bestShooter.firstName}</strong> (
                                                    {bestShooter.byGun[g.gunNumber].wins}V/{bestShooter.byGun[g.gunNumber].played})
                                                </span>
                                            ) : (
                                                <span className="italic">Sélectionne #1, #2 ou #3 lors des prochains matchs</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>

                        {analytics.gunStats.some(g => g.played > 0) && (
                            <div className="overflow-x-auto">
                                <table className="w-full text-left border-collapse text-sm">
                                    <thead className="bg-white/5 text-[11px] uppercase tracking-wider text-slate-400">
                                        <tr>
                                            <th className="p-3">Tireur</th>
                                            <th className="p-3 text-center">Arme #1</th>
                                            <th className="p-3 text-center">Arme #2</th>
                                            <th className="p-3 text-center">Arme #3</th>
                                        </tr>
                                    </thead>
                                    <tbody className="divide-y divide-white/5">
                                        {analytics.rankings
                                            .filter(r => r.byGun[1].played + r.byGun[2].played + r.byGun[3].played > 0)
                                            .map(r => (
                                                <tr key={r.competitorId} className="hover:bg-white/5">
                                                    <td className="p-3 font-bold text-white">{r.firstName}</td>
                                                    {([1, 2, 3] as const).map(num => {
                                                        const g = r.byGun[num];
                                                        const pct = g.played > 0 ? Math.round((g.wins / g.played) * 100) : 0;
                                                        return (
                                                            <td key={num} className="p-3 text-center font-mono">
                                                                {g.played > 0 ? (
                                                                    <span className={pct >= 50 ? 'text-cyan-300 font-bold' : 'text-slate-300'}>
                                                                        {g.wins}V/{g.played} ({pct}%)
                                                                    </span>
                                                                ) : (
                                                                    <span className="text-slate-600">—</span>
                                                                )}
                                                            </td>
                                                        );
                                                    })}
                                                </tr>
                                            ))}
                                    </tbody>
                                </table>
                            </div>
                        )}
                    </div>

                    {/* Rifle vs Pistol Breakdown per Athlete */}
                    <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-4">
                        <h3 className="text-lg font-black text-white flex items-center gap-2">
                            <Target className="w-5 h-5 text-amber-400" />
                            <span>Bilan par Arme & Clutch Phase Finale</span>
                        </h3>

                        <div className="overflow-x-auto">
                            <table className="w-full text-left border-collapse text-sm">
                                <thead className="bg-white/5 text-[11px] uppercase tracking-wider text-slate-400">
                                    <tr>
                                        <th className="p-3.5">Tireur</th>
                                        <th className="p-3.5 text-center">🎯 Carabine</th>
                                        <th className="p-3.5 text-center">🔫 Pistolet</th>
                                        <th className="p-3.5 text-center">Phase Finale (KO)</th>
                                        <th className="p-3.5 text-center">Finales</th>
                                        <th className="p-3.5 text-right">Meilleure Série</th>
                                    </tr>
                                </thead>
                                <tbody className="divide-y divide-white/5">
                                    {analytics.rankings.map(r => (
                                        <tr key={r.competitorId} className="hover:bg-white/5">
                                            <td className="p-3.5 font-bold text-white">{r.firstName}</td>
                                            <td className="p-3.5 text-center font-mono text-cyan-300">
                                                {r.riflePlayed > 0
                                                    ? `${r.rifleWins}V / ${r.riflePlayed} (${((r.rifleWins / r.riflePlayed) * 100).toFixed(0)}%)`
                                                    : '—'}
                                            </td>
                                            <td className="p-3.5 text-center font-mono text-amber-300">
                                                {r.pistolPlayed > 0
                                                    ? `${r.pistolWins}V / ${r.pistolPlayed} (${((r.pistolWins / r.pistolPlayed) * 100).toFixed(0)}%)`
                                                    : '—'}
                                            </td>
                                            <td className="p-3.5 text-center font-mono text-purple-300">
                                                {r.koPlayed > 0 ? `${r.koWins}V / ${r.koPlayed}` : '—'}
                                            </td>
                                            <td className="p-3.5 text-center font-mono text-yellow-300 font-bold">
                                                {r.finalsPlayed > 0 ? `${r.finalsWon}/${r.finalsPlayed}` : '—'}
                                            </td>
                                            <td className="p-3.5 text-right font-mono text-orange-300 font-bold">
                                                {r.bestWinStreak > 0 ? `🔥 ${r.bestWinStreak}` : '—'}
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* TAB 5: HEAD-TO-HEAD DUELS                                         */}
            {/* ================================================================= */}
            {activeTab === 'h2h' && (
                <div className="space-y-6">
                    <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-5">
                        <h2 className="text-xl font-black text-white flex items-center gap-2">
                            <Swords className="w-5 h-5 text-rose-400" />
                            <span>Face-à-Face au Pas de Tir</span>
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-center">
                            <select
                                value={effectiveA ?? ''}
                                onChange={e => setH2hA(e.target.value ? Number(e.target.value) : '')}
                                className="bg-slate-900 border border-cyan-500/35 rounded-xl px-4 py-3 font-bold text-white focus:outline-none focus:border-cyan-400"
                            >
                                <option value="">Tireur A...</option>
                                {shootersList.map(s => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>

                            <div className="text-center font-black text-slate-500 uppercase tracking-widest text-sm">
                                VS
                            </div>

                            <select
                                value={effectiveB ?? ''}
                                onChange={e => setH2hB(e.target.value ? Number(e.target.value) : '')}
                                className="bg-slate-900 border border-amber-500/35 rounded-xl px-4 py-3 font-bold text-white focus:outline-none focus:border-amber-400"
                            >
                                <option value="">Tireur B...</option>
                                {shootersList.map(s => (
                                    <option key={s.id} value={s.id}>
                                        {s.name}
                                    </option>
                                ))}
                            </select>
                        </div>

                        {h2hData && effectiveA !== null && effectiveB !== null ? (
                            h2hData.totalMatches === 0 ? (
                                <div className="p-8 text-center text-slate-400 text-sm bg-slate-900/50 rounded-2xl border border-white/5">
                                    Ces deux tireurs ne se sont pas encore affrontés en concours de tir.
                                </div>
                            ) : (
                                <div className="space-y-6 pt-2">
                                    {/* Big Scoreboard */}
                                    <div className="grid grid-cols-3 items-center gap-4 p-6 rounded-2xl bg-gradient-to-r from-cyan-950/40 via-slate-900/90 to-amber-950/40 border border-white/10">
                                        <div className="text-center">
                                            <div className="text-xl sm:text-2xl font-black text-cyan-300">
                                                {compNameMap.get(Number(effectiveA))}
                                            </div>
                                            <div className="text-4xl sm:text-5xl font-black font-mono text-white mt-1">
                                                {h2hData.winsA}
                                            </div>
                                            <div className="text-xs font-mono font-bold text-cyan-200 mt-1">
                                                {Math.round((h2hData.winsA / Math.max(1, h2hData.totalMatches)) * 100)}% victoires
                                            </div>
                                        </div>

                                        <div className="text-center space-y-2">
                                            <div className="text-xs font-black uppercase tracking-wider text-slate-400">
                                                {h2hData.totalMatches} duel{h2hData.totalMatches > 1 ? 's' : ''}
                                            </div>
                                            <div className="h-3 rounded-full bg-slate-800 overflow-hidden flex">
                                                <div
                                                    className="bg-cyan-400 h-full transition-all"
                                                    style={{ width: `${(h2hData.winsA / h2hData.totalMatches) * 100}%` }}
                                                />
                                                <div
                                                    className="bg-amber-400 h-full transition-all"
                                                    style={{ width: `${(h2hData.winsB / h2hData.totalMatches) * 100}%` }}
                                                />
                                            </div>
                                        </div>

                                        <div className="text-center">
                                            <div className="text-xl sm:text-2xl font-black text-amber-300">
                                                {compNameMap.get(Number(effectiveB))}
                                            </div>
                                            <div className="text-4xl sm:text-5xl font-black font-mono text-white mt-1">
                                                {h2hData.winsB}
                                            </div>
                                            <div className="text-xs font-mono font-bold text-amber-200 mt-1">
                                                {Math.round((h2hData.winsB / Math.max(1, h2hData.totalMatches)) * 100)}% victoires
                                            </div>
                                        </div>
                                    </div>

                                    {/* Breakdown by Shots (10 tirs, 20 tirs, ...) */}
                                    {Object.keys(h2hData.byShots).length > 0 && (
                                        <div className="flex flex-wrap gap-2">
                                            {Object.entries(h2hData.byShots)
                                                .sort((a, b) => Number(a[0]) - Number(b[0]))
                                                .map(([shotsStr, st]) => (
                                                    <div
                                                        key={shotsStr}
                                                        className="px-3.5 py-2 rounded-xl bg-slate-900/80 border border-white/10 text-xs font-mono flex items-center gap-2.5"
                                                    >
                                                        <span className="font-black text-slate-300">🎯 {shotsStr} tirs :</span>
                                                        <span className="font-black text-cyan-300">
                                                            {compNameMap.get(Number(effectiveA))} {st.winsA}
                                                        </span>
                                                        <span className="text-slate-600">—</span>
                                                        <span className="font-black text-amber-300">
                                                            {st.winsB} {compNameMap.get(Number(effectiveB))}
                                                        </span>
                                                    </div>
                                                ))}
                                        </div>
                                    )}

                                    {/* Duel History */}
                                    <div className="space-y-2">
                                        <div className="text-xs font-black uppercase tracking-wider text-slate-400">
                                            Historique des confrontations
                                        </div>
                                        {h2hData.history.map(h => (
                                            <div
                                                key={h.matchId}
                                                onClick={() => navigate(`/shooting/${h.contestId}`)}
                                                className="p-3.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 flex flex-wrap items-center justify-between gap-3 text-sm cursor-pointer transition-colors"
                                            >
                                                <div>
                                                    <div className="font-bold text-white flex flex-wrap items-center gap-1.5">
                                                        <span>{SHOOTING_WEAPON_META[h.weapon].emoji} {h.contestName}</span>
                                                        <span className="text-slate-400 font-normal">• {h.label}</span>
                                                        <span className="px-1.5 py-0.5 rounded bg-white/10 text-[10px] font-mono text-slate-300">
                                                            {h.shotsPerMatch} tirs
                                                        </span>
                                                    </div>
                                                    <div className="text-xs text-slate-500">
                                                        {h.date.toLocaleDateString('fr-FR')}
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap items-center gap-2 font-mono text-xs">
                                                    <span className={clsx('px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1', h.winnerId === Number(effectiveA) ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-400/40' : 'bg-slate-800 text-slate-400')}>
                                                        {h.winnerId === Number(effectiveA) ? '🏆 ' : ''}
                                                        {compNameMap.get(Number(effectiveA))}
                                                        {h.weaponNumberA ? ` (#${h.weaponNumberA})` : ''}
                                                    </span>
                                                    <span className={clsx('px-2.5 py-1 rounded-lg font-bold inline-flex items-center gap-1', h.winnerId === Number(effectiveB) ? 'bg-amber-500/20 text-amber-300 border border-amber-400/40' : 'bg-slate-800 text-slate-400')}>
                                                        {h.winnerId === Number(effectiveB) ? '🏆 ' : ''}
                                                        {compNameMap.get(Number(effectiveB))}
                                                        {h.weaponNumberB ? ` (#${h.weaponNumberB})` : ''}
                                                    </span>
                                                </div>
                                            </div>
                                        ))}
                                    </div>
                                </div>
                            )
                        ) : (
                            <div className="p-6 text-center text-slate-500 text-sm">
                                Sélectionnez deux tireurs différents pour comparer leur historique.
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ==================== TAB 6: BADGES SNIPER / CONCOURS DE TIR ==================== */}
            {activeTab === 'badges' && (
                <div className="space-y-6">
                    {/* Top Sniper Badge Hunters Strip + Shooter Selector */}
                    <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-amber-500/25 bg-gradient-to-br from-slate-900/90 via-amber-950/20 to-slate-900/90 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                            <div>
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] font-black uppercase tracking-wider mb-1">
                                    <Award className="w-3 h-3" />
                                    <span>Trophées Exclusifs Concours de Tir</span>
                                </div>
                                <h2 className="text-xl font-black text-white">
                                    Badges Sniper (Carabine &amp; Pistolet)
                                </h2>
                                <p className="text-xs text-slate-400">
                                    10 badges indépendants à 3 paliers (Bronze · Or · Légende) calculés uniquement sur tes concours de tir.
                                </p>
                            </div>

                            <div className="flex flex-wrap items-center gap-1.5">
                                <button
                                    type="button"
                                    onClick={() => setBadgeFocusId('all')}
                                    className={clsx(
                                        'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                        badgeFocusId === 'all'
                                            ? 'bg-amber-500 text-slate-950 border-amber-300 font-black'
                                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    Tous les tireurs
                                </button>
                                {sniperBadgeProfiles.map(p => (
                                    <button
                                        key={p.competitorId}
                                        type="button"
                                        onClick={() => setBadgeFocusId(p.competitorId)}
                                        className={clsx(
                                            'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                            badgeFocusId === p.competitorId
                                                ? 'bg-cyan-400 text-slate-950 border-cyan-300 font-black'
                                                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                        )}
                                    >
                                        {p.firstName} ({p.unlockedCount})
                                    </button>
                                ))}
                            </div>
                        </div>

                        {/* Leaderboard when viewing All */}
                        {badgeFocusId === 'all' && sniperBadgeProfiles.length > 0 && (
                            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 pt-2">
                                {sniperBadgeProfiles.slice(0, 6).map((p, idx) => (
                                    <button
                                        key={p.competitorId}
                                        type="button"
                                        onClick={() => setBadgeFocusId(p.competitorId)}
                                        className="flex items-center justify-between gap-3 p-3 rounded-2xl bg-white/[0.04] hover:bg-white/[0.08] border border-white/10 text-left transition-all cursor-pointer"
                                    >
                                        <div className="flex items-center gap-2.5 min-w-0">
                                            <span className={clsx(
                                                'w-7 h-7 rounded-xl flex items-center justify-center font-black font-mono text-xs shrink-0',
                                                idx === 0 ? 'bg-yellow-500 text-slate-950' : idx === 1 ? 'bg-slate-300 text-slate-950' : idx === 2 ? 'bg-amber-600 text-white' : 'bg-white/10 text-slate-400'
                                            )}>
                                                {idx + 1}
                                            </span>
                                            <div className="min-w-0">
                                                <div className="font-black text-white text-sm truncate">{p.firstName}</div>
                                                <div className="text-[11px] font-mono text-slate-400 flex items-center gap-2">
                                                    <span className="text-cyan-300">💎{p.legendCount}</span>
                                                    <span className="text-yellow-300">🥇{p.goldCount}</span>
                                                    <span className="text-orange-300">🥉{p.bronzeCount}</span>
                                                </div>
                                            </div>
                                        </div>
                                        <span className="font-mono font-black text-amber-300 text-sm shrink-0">
                                            {p.unlockedCount}/{SNIPER_BADGE_DEFS.length}
                                        </span>
                                    </button>
                                ))}
                            </div>
                        )}
                    </div>

                    {/* Focused Shooter View vs Global Catalog View */}
                    {badgeFocusId !== 'all' ? (() => {
                        const focused = sniperBadgeProfiles.find(p => p.competitorId === badgeFocusId);
                        if (!focused) return null;
                        return (
                            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                                {focused.badges.map(b => {
                                    const st = SNIPER_TIER_STYLES[b.tier];
                                    return (
                                        <div
                                            key={b.def.id}
                                            className={clsx(
                                                'rounded-3xl p-5 border bg-gradient-to-br flex flex-col justify-between gap-4 transition-all',
                                                st.border,
                                                st.bg
                                            )}
                                        >
                                            <div className="space-y-2.5">
                                                <div className="flex items-start justify-between gap-2">
                                                    <span className="text-3xl leading-none">{b.def.emoji}</span>
                                                    <span className={clsx('px-2.5 py-0.5 rounded-full text-[10px] font-black uppercase border', st.pill)}>
                                                        {st.label}
                                                    </span>
                                                </div>
                                                <div>
                                                    <h3 className="text-base font-black text-white">{b.def.title}</h3>
                                                    <p className="text-xs text-slate-400 mt-0.5 leading-snug">{b.def.description}</p>
                                                </div>
                                            </div>

                                            <div className="space-y-2">
                                                <div className="flex items-center justify-between text-xs font-mono">
                                                    <span className="font-bold text-white">{b.valueLabel}</span>
                                                    <span className="text-slate-400">{b.progressPct}%</span>
                                                </div>
                                                <div className="h-2 rounded-full bg-slate-800 overflow-hidden">
                                                    <div
                                                        className={clsx('h-full rounded-full bg-gradient-to-r', st.bar)}
                                                        style={{ width: `${b.progressPct}%` }}
                                                    />
                                                </div>
                                                <div className="text-[11px] text-slate-400">
                                                    {b.nextLabel ? (
                                                        <span>Prochain palier : <strong className="text-amber-300">{b.nextLabel}</strong></span>
                                                    ) : (
                                                        <span className="text-cyan-300 font-bold">Palier Légende maximal atteint !</span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                            </div>
                        );
                    })() : (
                        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
                            {SNIPER_BADGE_DEFS.map(def => {
                                const tierRank = { legend: 3, gold: 2, bronze: 1, locked: 0 } as const;
                                const holders = sniperBadgeProfiles
                                    .map(p => {
                                        const found = p.badges.find(b => b.def.id === def.id);
                                        if (!found || found.tier === 'locked') return null;
                                        return { id: p.competitorId, name: p.firstName, tier: found.tier, label: found.valueLabel };
                                    })
                                    .filter((x): x is { id: number; name: string; tier: 'bronze' | 'gold' | 'legend'; label: string } => x !== null)
                                    .sort((a, b) => tierRank[b.tier] - tierRank[a.tier]);

                                const highestTier: SniperBadgeTier = holders[0]?.tier || 'locked';
                                const st = SNIPER_TIER_STYLES[highestTier];

                                return (
                                    <div
                                        key={def.id}
                                        className={clsx(
                                            'rounded-3xl p-5 border bg-gradient-to-br flex flex-col justify-between gap-4',
                                            st.border,
                                            st.bg
                                        )}
                                    >
                                        <div className="space-y-2.5">
                                            <div className="flex items-start justify-between gap-2">
                                                <span className="text-3xl leading-none">{def.emoji}</span>
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-white/10 text-slate-300">
                                                    {holders.length} détenteur{holders.length > 1 ? 's' : ''}
                                                </span>
                                            </div>
                                            <div>
                                                <h3 className="text-base font-black text-white">{def.title}</h3>
                                                <p className="text-xs text-slate-400 mt-0.5 leading-snug">{def.description}</p>
                                            </div>
                                            <div className="space-y-1 pt-1 text-[11px] text-slate-300">
                                                <div>🥉 <span className="text-orange-200">{def.tiers[0].label}</span></div>
                                                <div>🥇 <span className="text-yellow-200">{def.tiers[1].label}</span></div>
                                                <div>💎 <span className="text-cyan-200">{def.tiers[2].label}</span></div>
                                            </div>
                                        </div>

                                        <div className="pt-2 border-t border-white/10">
                                            {holders.length > 0 ? (
                                                <div className="flex flex-wrap gap-1.5">
                                                    {holders.map(h => (
                                                        <button
                                                            key={h.id}
                                                            type="button"
                                                            onClick={() => setBadgeFocusId(h.id)}
                                                            title={h.label}
                                                            className={clsx(
                                                                'px-2 py-0.5 rounded-lg text-[11px] font-bold border cursor-pointer hover:scale-105 transition-transform',
                                                                SNIPER_TIER_STYLES[h.tier].pill
                                                            )}
                                                        >
                                                            {h.tier === 'legend' ? '💎' : h.tier === 'gold' ? '🥇' : '🥉'} {h.name}
                                                        </button>
                                                    ))}
                                                </div>
                                            ) : (
                                                <span className="text-xs text-slate-500 italic">Personne ne l&apos;a encore débloqué</span>
                                            )}
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </div>
            )}

            {/* ================================================================= */}
            {/* TAB 4: VITRINES TIR (100% INDÉPENDANTES DU BIATHLON)              */}
            {/* ================================================================= */}
            {activeTab === 'trophies' && filteredContests.length > 0 && (
                <div className="space-y-6">
                    <div className="glass-panel p-5 rounded-3xl border border-amber-500/25 bg-gradient-to-br from-slate-950/90 via-amber-950/20 to-slate-950/95 space-y-4">
                        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                            <div>
                                <div className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-[10px] font-black uppercase tracking-wider mb-1">
                                    <Trophy className="w-3 h-3" />
                                    <span>Salle des Trophées · Concours de Tir</span>
                                </div>
                                <h2 className="text-xl font-black text-white">
                                    Vitrines des Champions du Pas de Tir
                                </h2>
                                <p className="text-xs text-slate-400 mt-0.5">
                                    Trophées 3D Carabine &amp; Pistolet (1re place) et médailles de podiums (2e/3e) strictement dédiés aux tournois de tir terminés. Cliquez sur un trophée pour l&apos;inspecter.
                                </p>
                            </div>

                            {shootingTrophyShowcases.length > 0 && (
                                <div className="flex flex-wrap items-center gap-1.5">
                                    <button
                                        type="button"
                                        onClick={() => setTrophyFocusId('all')}
                                        className={clsx(
                                            'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                            trophyFocusId === 'all'
                                                ? 'bg-amber-500 text-slate-950 border-amber-300 font-black'
                                                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                        )}
                                    >
                                        Toutes ({shootingTrophyShowcases.length})
                                    </button>
                                    {shootingTrophyShowcases.map(sc => (
                                        <button
                                            key={sc.competitorId}
                                            type="button"
                                            onClick={() => setTrophyFocusId(sc.competitorId)}
                                            className={clsx(
                                                'px-3 py-1.5 rounded-xl text-xs font-bold border transition-all cursor-pointer inline-flex items-center gap-1.5',
                                                trophyFocusId === sc.competitorId
                                                    ? 'bg-amber-400 text-slate-950 border-amber-200 font-black'
                                                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                            )}
                                        >
                                            <span>{sc.firstName}</span>
                                            <span className={clsx('font-mono text-[10px] px-1.5 py-0.2 rounded', trophyFocusId === sc.competitorId ? 'bg-slate-950/20 text-slate-950' : 'bg-amber-500/20 text-amber-300')}>
                                                {sc.titles.length}🏆{sc.medals.length > 0 ? ` · ${sc.medals.length}🏅` : ''}
                                            </span>
                                        </button>
                                    ))}
                                </div>
                            )}
                        </div>
                    </div>

                    {shootingTrophyShowcases.length === 0 ? (
                        <div className="glass-panel p-10 rounded-3xl border border-white/10 text-center space-y-2">
                            <Trophy className="w-10 h-10 text-slate-600 mx-auto" />
                            <div className="text-base font-black text-slate-300">Aucun trophée de tir décerné sur ces filtres</div>
                            <p className="text-xs text-slate-500">
                                Les trophées 3D apparaissent dès qu&apos;un concours de tir est marqué comme terminé.
                            </p>
                        </div>
                    ) : (
                        <div className="space-y-6">
                            {shootingTrophyShowcases
                                .filter(sc => trophyFocusId === 'all' || sc.competitorId === trophyFocusId)
                                .map(sc => {
                                    const allPieces = [...sc.titles, ...sc.medals];
                                    return (
                                        <div
                                            key={sc.competitorId}
                                            className="relative overflow-hidden rounded-3xl border border-amber-500/30 bg-[radial-gradient(ellipse_at_top,rgba(124,45,18,0.28),rgba(8,10,16,0.98)_62%)] shadow-2xl"
                                        >
                                            {/* Cabinet Header */}
                                            <div className="px-5 py-4 border-b border-white/10 flex flex-wrap items-center justify-between gap-3 bg-black/30">
                                                <div className="flex items-center gap-3">
                                                    <div className="w-10 h-10 rounded-2xl bg-gradient-to-br from-amber-400 to-orange-600 text-slate-950 font-black flex items-center justify-center shadow-lg">
                                                        {sc.firstName.slice(0, 2).toUpperCase()}
                                                    </div>
                                                    <div>
                                                        <h3 className="text-lg font-black text-white">
                                                            Vitrine Tir · {sc.firstName}
                                                        </h3>
                                                        <div className="flex flex-wrap items-center gap-2 text-[11px] text-slate-400">
                                                            <span className="text-amber-300 font-bold">
                                                                {sc.titles.length} titre{sc.titles.length > 1 ? 's' : ''}
                                                            </span>
                                                            {sc.rifleTitles > 0 && <span>• {sc.rifleTitles} Carabine</span>}
                                                            {sc.pistolTitles > 0 && <span>• {sc.pistolTitles} Pistolet</span>}
                                                            {sc.medals.length > 0 && (
                                                                <span className="text-slate-300">
                                                                    • {sc.medals.length} médaille{sc.medals.length > 1 ? 's' : ''} podium
                                                                </span>
                                                            )}
                                                        </div>
                                                    </div>
                                                </div>
                                                <span className="text-[11px] font-mono text-amber-300/80 uppercase tracking-wider">
                                                    {allPieces.length} pièce{allPieces.length > 1 ? 's' : ''} exposée{allPieces.length > 1 ? 's' : ''}
                                                </span>
                                            </div>

                                            {/* Recessed Ceiling LEDs */}
                                            <div className="flex items-center justify-around px-10 pt-2.5">
                                                {[0, 1, 2, 3, 4].map(i => (
                                                    <div key={i} className="w-6 h-1.5 rounded-b-full bg-slate-900 border-x border-b border-white/15 flex items-center justify-center">
                                                        <div className="w-3.5 h-0.5 rounded-full bg-amber-200 shadow-[0_0_12px_3px_rgba(251,191,36,0.75)]" />
                                                    </div>
                                                ))}
                                            </div>

                                            {/* Museum Glass Shelf */}
                                            <div className="px-4 sm:px-6 pt-3 pb-5">
                                                <div className="relative z-10 flex flex-wrap items-end justify-center gap-4 sm:gap-6">
                                                    {sc.titles.map(t => {
                                                        const pTier: 1 | 2 | 3 = t.prestige >= 3 ? 3 : t.prestige === 2 ? 2 : 1;
                                                        return (
                                                            <button
                                                                key={t.id}
                                                                type="button"
                                                                onClick={() => setInspectedTrophy(t)}
                                                                className="group flex flex-col items-center cursor-pointer transition-transform duration-200 hover:-translate-y-2 hover:scale-105 focus:outline-none"
                                                                title={`${t.contestName} (${t.year}) — Cliquez pour inspecter`}
                                                            >
                                                                <ShootingContestTrophySvg
                                                                    weapon={t.weapon}
                                                                    prestige={pTier}
                                                                    label={String(t.year)}
                                                                    size={pTier === 3 ? 104 : 94}
                                                                    className="drop-shadow-[0_12px_14px_rgba(0,0,0,0.85)]"
                                                                />
                                                            </button>
                                                        );
                                                    })}

                                                    {sc.medals.map(m => (
                                                        <button
                                                            key={m.id}
                                                            type="button"
                                                            onClick={() => setInspectedTrophy(m)}
                                                            className="group flex flex-col items-center cursor-pointer transition-transform duration-200 hover:-translate-y-2 hover:scale-105 focus:outline-none"
                                                            title={`${m.rank === 2 ? '2e' : '3e'} — ${m.contestName} (${m.year})`}
                                                        >
                                                            <StandingPodiumMedalSvg
                                                                rank={m.rank}
                                                                location={m.location || 'Feucherolles'}
                                                                size={78}
                                                                className="drop-shadow-[0_10px_12px_rgba(0,0,0,0.85)]"
                                                            />
                                                        </button>
                                                    ))}
                                                </div>

                                                {/* Flush 3D Glass Shelf Deck */}
                                                <div className="relative z-0 -mt-[14px] pointer-events-none select-none">
                                                    <div
                                                        className="mx-2 h-5 border-t border-white/20"
                                                        style={{
                                                            background: 'linear-gradient(180deg, rgba(255,255,255,0.06) 0%, rgba(251,191,36,0.12) 100%)',
                                                            clipPath: 'polygon(2% 0%, 98% 0%, 100% 100%, 0% 100%)',
                                                        }}
                                                    />
                                                    <div
                                                        className="h-2 w-full rounded-b-md border-t border-amber-200/45 shadow-[0_10px_22px_rgba(0,0,0,0.85)]"
                                                        style={{
                                                            background: 'linear-gradient(90deg, rgba(30,41,59,0.9) 0%, rgba(245,158,11,0.5) 50%, rgba(30,41,59,0.9) 100%)',
                                                        }}
                                                    />
                                                </div>

                                                {/* Engraved Micro Captions Strip */}
                                                <div className="mt-3 flex flex-wrap items-center justify-center gap-2">
                                                    {allPieces.map(piece => {
                                                        const pMeta = getPrestigeMeta(piece.prestige);
                                                        return (
                                                            <button
                                                                key={piece.id}
                                                                type="button"
                                                                onClick={() => setInspectedTrophy(piece)}
                                                                className={clsx(
                                                                    'px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors cursor-pointer inline-flex items-center gap-1.5',
                                                                    piece.rank === 1
                                                                        ? 'bg-amber-500/15 border-amber-400/35 text-amber-200 hover:bg-amber-500/25'
                                                                        : piece.rank === 2
                                                                            ? 'bg-slate-400/10 border-slate-400/30 text-slate-200 hover:bg-slate-400/20'
                                                                            : 'bg-orange-500/10 border-orange-500/30 text-orange-200 hover:bg-orange-500/20'
                                                                )}
                                                            >
                                                                <span>{piece.rank === 1 ? '🏆' : piece.rank === 2 ? '#2' : '#3'}</span>
                                                                <span className="truncate max-w-[160px]">{piece.contestName}</span>
                                                                <span className="text-[10px] opacity-75 font-mono">
                                                                    {piece.weapon === 'rifle' ? 'Car.' : 'Pist.'} · {pMeta.stars}
                                                                </span>
                                                            </button>
                                                        );
                                                    })}
                                                </div>
                                            </div>
                                        </div>
                                    );
                                })}
                        </div>
                    )}
                </div>
            )}

            {/* Quick legend footer */}
            {filteredContests.length > 0 && (
                <div className="flex flex-wrap items-center justify-center gap-4 text-xs text-slate-500 pt-2">
                    <span className="inline-flex items-center gap-1.5">
                        <Award className="w-3.5 h-3.5 text-amber-400" />
                        Elo Tir : départ à 1000 dès la 1re manche • Gains/pertes amplifiés selon prestige &amp; phase finale
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                        <Flame className="w-3.5 h-3.5 text-orange-400" />
                        Égalité de victoires : confrontation directe puis résultat du dernier match
                    </span>
                </div>
            )}

            {/* Enlarged 3D Shooting Trophy Inspector Modal */}
            <AnimatePresence>
                {inspectedTrophy && (
                    <motion.div
                        initial={{ opacity: 0 }}
                        animate={{ opacity: 1 }}
                        exit={{ opacity: 0 }}
                        onClick={() => setInspectedTrophy(null)}
                        className="fixed inset-0 z-50 bg-slate-950/85 backdrop-blur-md flex items-center justify-center p-4"
                    >
                        <motion.div
                            initial={{ scale: 0.92, opacity: 0, y: 16 }}
                            animate={{ scale: 1, opacity: 1, y: 0 }}
                            exit={{ scale: 0.92, opacity: 0, y: 16 }}
                            onClick={e => e.stopPropagation()}
                            className="relative w-full max-w-md rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 via-slate-950 to-black p-6 shadow-2xl space-y-5"
                        >
                            <button
                                type="button"
                                onClick={() => setInspectedTrophy(null)}
                                className="absolute top-4 right-4 p-2 rounded-xl bg-white/5 hover:bg-white/15 text-slate-300 cursor-pointer"
                            >
                                <X className="w-4 h-4" />
                            </button>

                            <div className="flex flex-col items-center text-center pt-2">
                                {inspectedTrophy.rank === 1 ? (
                                    <ShootingContestTrophySvg
                                        weapon={inspectedTrophy.weapon}
                                        prestige={inspectedTrophy.prestige >= 3 ? 3 : inspectedTrophy.prestige === 2 ? 2 : 1}
                                        label={String(inspectedTrophy.year)}
                                        size={156}
                                        className="drop-shadow-[0_18px_28px_rgba(245,158,11,0.28)]"
                                    />
                                ) : (
                                    <StandingPodiumMedalSvg
                                        rank={inspectedTrophy.rank}
                                        location={inspectedTrophy.location || 'Feucherolles'}
                                        size={136}
                                        className="drop-shadow-[0_16px_24px_rgba(0,0,0,0.75)]"
                                    />
                                )}

                                <div className="mt-3 inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-amber-500/15 border border-amber-400/35 text-amber-300 text-xs font-black uppercase">
                                    {inspectedTrophy.rank === 1 ? 'Champion Concours de Tir' : inspectedTrophy.rank === 2 ? 'Vice-Champion Tir (#2)' : '3e Place Tir (#3)'}
                                </div>
                                <h3 className="text-2xl font-black text-white mt-2">
                                    {inspectedTrophy.contestName}
                                </h3>
                                <p className="text-sm text-amber-200/90 font-bold mt-0.5">
                                    {inspectedTrophy.competitorName}
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-2.5 text-xs">
                                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                                    <div className="text-slate-500 uppercase font-bold text-[10px]">Arme</div>
                                    <div className="text-white font-black mt-0.5">
                                        {SHOOTING_WEAPON_META[inspectedTrophy.weapon].label}
                                    </div>
                                </div>
                                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                                    <div className="text-slate-500 uppercase font-bold text-[10px]">Prestige</div>
                                    <div className="text-amber-300 font-black mt-0.5">
                                        {getPrestigeMeta(inspectedTrophy.prestige).stars} ({getPrestigeMeta(inspectedTrophy.prestige).label})
                                    </div>
                                </div>
                                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                                    <div className="text-slate-500 uppercase font-bold text-[10px]">Date &amp; Lieu</div>
                                    <div className="text-white font-bold mt-0.5">
                                        {inspectedTrophy.date.toLocaleDateString('fr-FR')}
                                        {inspectedTrophy.location ? ` · ${inspectedTrophy.location}` : ''}
                                    </div>
                                </div>
                                <div className="p-3 rounded-xl bg-white/[0.04] border border-white/10">
                                    <div className="text-slate-500 uppercase font-bold text-[10px]">Bilan Tournoi</div>
                                    <div className="text-emerald-300 font-mono font-black mt-0.5">
                                        {inspectedTrophy.wins}V - {inspectedTrophy.losses}D ({inspectedTrophy.participantsCount} tireurs)
                                    </div>
                                </div>
                            </div>

                            <button
                                type="button"
                                onClick={() => {
                                    const cid = inspectedTrophy.contestId;
                                    setInspectedTrophy(null);
                                    navigate(`/shooting/${cid}`);
                                }}
                                className="w-full py-3 rounded-2xl bg-gradient-to-r from-amber-500 to-orange-500 hover:from-amber-400 hover:to-orange-400 text-slate-950 font-black text-sm shadow-lg transition-all cursor-pointer flex items-center justify-center gap-2"
                            >
                                <span>Ouvrir le tournoi complet</span>
                                <ArrowRight className="w-4 h-4" />
                            </button>
                        </motion.div>
                    </motion.div>
                )}
            </AnimatePresence>
        </div>
    );
};
