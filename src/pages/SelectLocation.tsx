import React, { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
    MapPin,
    Mountain,
    Waves,
    Trees,
    Globe,
    Trophy,
    Calendar,
    Timer,
    ArrowRight,
    Target,
    Snowflake,
    Zap,
    TrendingDown,
} from 'lucide-react';
import { motion } from 'framer-motion';
import { db } from '../db/db';
import { useLocation, type LocationType } from '../context/LocationContext';
import { getFirstName } from '../utils/formatName';
import { computeBibCarries } from '../utils/bibs';
import { MiniBibSvg, PodiumMedalSvg } from '../components/TrophyArtworks';
import { SiteLandscapeBannerSvg } from '../components/VisualIdentity';
import clsx from 'clsx';

const formatClock = (ms?: number | null) => {
    if (!ms || ms <= 0 || !isFinite(ms)) return '—';
    const totalSec = Math.floor(ms / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return mins > 0
        ? `${mins}:${secs.toString().padStart(2, '0')}.${tenths}`
        : `${secs}.${tenths}s`;
};

function getDuration(end: number | undefined, start: number): number | null {
    if (end === undefined) return null;
    const isEndTs = end > 1000000000000;
    const isStartTs = start > 1000000000000;
    const diff = isEndTs === isStartTs ? end - start : end;
    return diff > 0 ? diff : null;
}

interface SiteMeta {
    id: LocationType;
    label: string;
    region: string;
    terrain: string;
    altitude: string;
    tagline: string;
    icon: React.ElementType;
    gradient: string;
    ring: string;
    accentText: string;
    pinColor: string;
    mapX?: number;
    mapY?: number;
}

const SITES_META: SiteMeta[] = [
    {
        id: 'Feucherolles',
        label: 'Feucherolles',
        region: 'Île-de-France · Yvelines',
        terrain: 'Plaine & Sous-Bois · Parcours Classique',
        altitude: '125 m',
        tagline: 'Le berceau historique du circuit : rythmé, rapide et idéal pour les duels au couteau.',
        icon: Trees,
        gradient: 'from-emerald-400 to-amber-300',
        ring: 'border-emerald-400/45 shadow-emerald-500/20',
        accentText: 'text-emerald-300',
        pinColor: '#34d399',
        mapX: 244,
        mapY: 146,
    },
    {
        id: 'Le Home',
        label: 'Le Home',
        region: 'Normandie · Côte Fleurie',
        terrain: 'Bord de Mer · Dunes & Sable',
        altitude: '5 m (Niveau mer)',
        tagline: 'Entre brise marine et passages dans le sable : gestion de l’effort et stabilité au vent.',
        icon: Waves,
        gradient: 'from-amber-300 to-teal-400',
        ring: 'border-amber-400/45 shadow-amber-500/20',
        accentText: 'text-amber-300',
        pinColor: '#fbbf24',
        mapX: 184,
        mapY: 122,
    },
    {
        id: 'Meribel',
        label: 'Meribel',
        region: 'Savoie · Les 3 Vallées',
        terrain: 'Haute Montagne · Neige & Dénivelé',
        altitude: '1 450 m+',
        tagline: 'L’étape reine alpine en haute altitude : gros cardio à l’arrivée sur le tapis de tir.',
        icon: Mountain,
        gradient: 'from-sky-400 to-cyan-300',
        ring: 'border-sky-400/45 shadow-sky-500/20',
        accentText: 'text-sky-300',
        pinColor: '#38bdf8',
        mapX: 376,
        mapY: 282,
    },
    {
        id: 'Autres',
        label: 'Autres',
        region: 'Hors-Série & Étapes Invitées',
        terrain: 'Parcours Variés',
        altitude: 'Variable',
        tagline: 'Lieux ponctuels et compétitions spéciales disputées en dehors des 3 sites historiques.',
        icon: Globe,
        gradient: 'from-orange-400 to-amber-400',
        ring: 'border-orange-400/45 shadow-orange-500/20',
        accentText: 'text-orange-300',
        pinColor: '#fb923c',
    },
];

interface SiteRichStats {
    eventsCount: number;
    startsCount: number;
    lastEventName: string | null;
    lastEventDate: Date | null;
    lastWinnerName: string | null;
    bestCourseRecord: { time: number; holder: string; type: string } | null;
    bestLapRecord: { time: number; holder: string; eventName: string } | null;
    bestSkiRecord: { time: number; holder: string; type: string } | null;
    shootingGlobalPct: number | null;
    shootingPronePct: number | null;
    shootingStandPct: number | null;
    totalShots: number;
    violetKings: { cid: number; name: string; count: number }[];
    yearlyEvolution: { year: number; bestMs: number; avgMs: number; count: number }[];
    evolutionDisciplineLabel: string;
}

export const SelectLocation = () => {
    const navigate = useNavigate();
    const { setLocation, location: currentLocation } = useLocation();

    const allEvents = useLiveQuery(() => db.events.toArray());
    const allRaces = useLiveQuery(() => db.races.toArray());
    const competitors = useLiveQuery(() => db.competitors.toArray());

    const [focusedLoc, setFocusedLoc] = useState<LocationType>(currentLocation || 'Feucherolles');

    const siteStatsMap = useMemo(() => {
        const result = new Map<LocationType, SiteRichStats>();
        if (!allEvents || !allRaces || !competitors) return result;

        const compMap = new Map(competitors.map(c => [c.id!, c.name]));
        const bibData = computeBibCarries(allEvents, allRaces);

        for (const meta of SITES_META) {
            const loc = meta.id;
            const locEvents = allEvents
                .filter(e => (e.location || 'Feucherolles') === loc)
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

            const locEvMap = new Map(locEvents.map(e => [e.id!, e]));
            const locEvIds = new Set(locEvents.map(e => e.id!));
            const locRaces = allRaces.filter(
                r => locEvIds.has(r.eventId) && r.totalTime !== undefined && r.totalTime > 0
            );

            let lastEventName: string | null = null;
            let lastEventDate: Date | null = null;
            let lastWinnerName: string | null = null;
            for (const ev of locEvents) {
                const evRaces = locRaces
                    .filter(r => r.eventId === ev.id)
                    .sort((a, b) =>
                        ev.type === 'relay'
                            ? (a.rank || 99) - (b.rank || 99)
                            : (a.totalTime || 0) - (b.totalTime || 0)
                    );
                if (evRaces.length > 0) {
                    lastEventName = ev.name;
                    lastEventDate = new Date(ev.date);
                    lastWinnerName = getFirstName(compMap.get(evRaces[0].competitorId));
                    break;
                }
            }

            let bestCourseRecord: SiteRichStats['bestCourseRecord'] = null;
            let bestSprintRecord: SiteRichStats['bestCourseRecord'] = null;
            let bestLapRecord: SiteRichStats['bestLapRecord'] = null;
            let bestSkiRecord: SiteRichStats['bestSkiRecord'] = null;

            let pHits = 0, pShots = 0, sHits = 0, sShots = 0;

            const sprintByYear = new Map<number, number[]>();
            const allNonRelayByYear = new Map<number, number[]>();

            for (const r of locRaces) {
                const ev = locEvMap.get(r.eventId);
                if (!ev || ev.type === 'relay') continue;
                const holder = getFirstName(compMap.get(r.competitorId));
                const disc = ev.type || 'sprint';
                const discLabel = disc === 'sprint' ? 'Sprint' : disc === 'pursuit' ? 'Poursuite' : 'Individuel';
                const yr = new Date(ev.date).getFullYear();

                if (!isNaN(yr) && r.totalTime) {
                    const arrAll = allNonRelayByYear.get(yr) || [];
                    arrAll.push(r.totalTime);
                    allNonRelayByYear.set(yr, arrAll);
                    if (disc === 'sprint') {
                        const arrSp = sprintByYear.get(yr) || [];
                        arrSp.push(r.totalTime);
                        sprintByYear.set(yr, arrSp);
                    }
                }

                if (r.totalTime && (!bestCourseRecord || r.totalTime < bestCourseRecord.time)) {
                    bestCourseRecord = { time: r.totalTime, holder, type: discLabel };
                }
                if (disc === 'sprint' && r.totalTime && (!bestSprintRecord || r.totalTime < bestSprintRecord.time)) {
                    bestSprintRecord = { time: r.totalTime, holder, type: 'Sprint' };
                }

                const isInd = disc === 'individual';
                if (isInd) {
                    if (r.shooting1) { pShots += 5; pHits += 5 - (r.shooting1.errors || 0); }
                    if (r.shooting2) { pShots += 5; pHits += 5 - (r.shooting2.errors || 0); }
                    if (r.shooting3) { sShots += 5; sHits += 5 - (r.shooting3.errors || 0); }
                    if (r.shooting4) { sShots += 5; sHits += 5 - (r.shooting4.errors || 0); }
                } else {
                    if (r.shooting1) { pShots += 5; pHits += 5 - (r.shooting1.errors || 0); }
                    if (r.shooting2) { sShots += 5; sHits += 5 - (r.shooting2.errors || 0); }
                }

                const s = r.splits || {};
                const startVal = s.start || 0;
                const totalDur = getDuration(s.finish || r.totalTime || 0, startVal) || r.totalTime || 0;
                const laps: number[] = [];
                const l1 = getDuration(s.lap1, startVal);
                if (l1 && l1 > 2000 && l1 < 600000) laps.push(l1);
                if (s.lap2 !== undefined && s.shoot1 !== undefined && s.lap2 > s.shoot1) laps.push(s.lap2 - s.shoot1);
                if (isInd) {
                    if (s.lap3 !== undefined && s.shoot2 !== undefined && s.lap3 > s.shoot2) laps.push(s.lap3 - s.shoot2);
                    if (s.lap4 !== undefined && s.shoot3 !== undefined && s.lap4 > s.shoot3) laps.push(s.lap4 - s.shoot3);
                }
                const lastS = isInd ? s.shoot4 : s.shoot2;
                if (lastS !== undefined) {
                    let lt: number | null = null;
                    if (s.finish !== undefined && (s.finish > 1e12) === (lastS > 1e12) && s.finish > lastS) lt = s.finish - lastS;
                    else if (lastS < 1e12 && totalDur > lastS) lt = totalDur - lastS;
                    else if (lastS > 1e12 && startVal > 1e12 && r.totalTime && startVal + r.totalTime > lastS) lt = startVal + r.totalTime - lastS;
                    if (lt && lt > 2000 && lt < 600000) laps.push(lt);
                }
                for (const lt of laps) {
                    if (!bestLapRecord || lt < bestLapRecord.time) {
                        bestLapRecord = { time: lt, holder, eventName: ev.name };
                    }
                }
                if (laps.length === (isInd ? 5 : 3)) {
                    const skiSum = laps.reduce((a, b) => a + b, 0);
                    if (!bestSkiRecord || skiSum < bestSkiRecord.time) {
                        bestSkiRecord = { time: skiSum, holder, type: discLabel };
                    }
                }
            }

            const violetKings = Array.from(bibData.totalsByCompetitor.values())
                .map(s => ({
                    cid: s.competitorId,
                    name: getFirstName(compMap.get(s.competitorId)),
                    count: s.violetBibByLocation[loc] || 0,
                }))
                .filter(x => x.count > 0)
                .sort((a, b) => b.count - a.count)
                .slice(0, 3);

            const useSprintEvo = sprintByYear.size >= 2;
            const evoSource = useSprintEvo ? sprintByYear : allNonRelayByYear;
            const yearlyEvolution = Array.from(evoSource.entries())
                .sort((a, b) => a[0] - b[0])
                .map(([year, times]) => ({
                    year,
                    bestMs: Math.min(...times),
                    avgMs: Math.round(times.reduce((a, b) => a + b, 0) / times.length),
                    count: times.length,
                }));

            const totalShots = pShots + sShots;

            result.set(loc, {
                eventsCount: locEvents.length,
                startsCount: locRaces.length,
                lastEventName,
                lastEventDate,
                lastWinnerName,
                bestCourseRecord: bestSprintRecord || bestCourseRecord,
                bestLapRecord,
                bestSkiRecord,
                shootingGlobalPct: totalShots > 0 ? ((pHits + sHits) / totalShots) * 100 : null,
                shootingPronePct: pShots > 0 ? (pHits / pShots) * 100 : null,
                shootingStandPct: sShots > 0 ? (sHits / sShots) * 100 : null,
                totalShots,
                violetKings,
                yearlyEvolution,
                evolutionDisciplineLabel: useSprintEvo ? 'Sprint' : 'Toutes épreuves',
            });
        }

        return result;
    }, [allEvents, allRaces, competitors]);

    const handleEnterSite = (loc: LocationType) => {
        setLocation(loc);
        navigate('/');
    };

    const activeMeta = SITES_META.find(s => s.id === focusedLoc) || SITES_META[0];
    const activeStats = siteStatsMap.get(focusedLoc);
    const ActiveIcon = activeMeta.icon;
    const mapSites = SITES_META.filter(s => s.mapX !== undefined && s.mapY !== undefined);

    return (
        <div className="min-h-screen bg-slate-950 text-slate-100 p-4 sm:p-8 bg-[url('/biathlon_bg.png')] bg-cover bg-center relative">
            <div className="absolute inset-0 bg-slate-950/90 backdrop-blur-md" />

            <div className="relative z-10 max-w-6xl mx-auto space-y-6 pb-10">
                <div className="flex flex-col md:flex-row md:items-end justify-between gap-4">
                    <div className="space-y-1.5">
                        <div className="inline-flex items-center gap-2 px-3.5 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/35 text-cyan-300 text-xs font-black uppercase tracking-wider">
                            <MapPin className="w-3.5 h-3.5" />
                            <span>Atlas du Circuit BiathlonPro</span>
                        </div>
                        <h1 className="text-3xl sm:text-5xl font-black bg-clip-text text-transparent bg-gradient-to-r from-white via-cyan-100 to-violet-300">
                            Carte Interactive des Sites
                        </h1>
                        <p className="text-slate-400 text-sm sm:text-base">
                            Explore la fiche d'identité de chaque spot (records, Dossard Violet, tir, évolution) puis clique pour entrer sur le parcours.
                        </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                        {SITES_META.map(s => {
                            const Icon = s.icon;
                            const isFocused = focusedLoc === s.id;
                            const isCurrent = currentLocation === s.id;
                            return (
                                <button
                                    key={s.id}
                                    type="button"
                                    onClick={() => setFocusedLoc(s.id)}
                                    className={clsx(
                                        'px-3.5 py-2 rounded-xl text-xs font-black border transition-all inline-flex items-center gap-1.5 cursor-pointer',
                                        isFocused
                                            ? `bg-gradient-to-r ${s.gradient} text-slate-950 border-white/40 shadow-lg`
                                            : 'bg-slate-900/75 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    <Icon className="w-3.5 h-3.5" />
                                    <span>{s.label}</span>
                                    {isCurrent && (
                                        <span className={clsx('w-1.5 h-1.5 rounded-full', isFocused ? 'bg-slate-950' : 'bg-emerald-400')} />
                                    )}
                                </button>
                            );
                        })}
                    </div>
                </div>

                <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    <div className="lg:col-span-5 rounded-3xl border border-white/10 bg-slate-900/80 p-5 flex flex-col justify-between relative overflow-hidden shadow-2xl">
                        <div className="flex items-center justify-between mb-2">
                            <span className="text-[11px] font-black uppercase tracking-widest text-slate-400">
                                Carte Topographique · 3 Spots
                            </span>
                            <span className="text-[11px] text-cyan-300 font-semibold">Cliquez un repère</span>
                        </div>

                        <div className="relative w-full aspect-[500/460] max-h-[440px] mx-auto">
                            <style>{`
                                @keyframes atlasRadarPulse {
                                    0% { r: 12; opacity: 0.85; stroke-width: 2.2; }
                                    100% { r: 34; opacity: 0; stroke-width: 0.6; }
                                }
                                .atlas-pulse { animation: atlasRadarPulse 2.2s cubic-bezier(0.22, 1, 0.36, 1) infinite; }
                            `}</style>
                            <svg viewBox="0 0 500 460" className="w-full h-full select-none">
                                <defs>
                                    <radialGradient id="atlasGlow" cx="50%" cy="46%" r="54%">
                                        <stop offset="0%" stopColor="rgba(56,189,248,0.18)" />
                                        <stop offset="60%" stopColor="rgba(16,185,129,0.06)" />
                                        <stop offset="100%" stopColor="rgba(15,23,42,0)" />
                                    </radialGradient>
                                    <linearGradient id="franceFill" x1="0%" y1="0%" x2="100%" y2="100%">
                                        <stop offset="0%" stopColor="#1e293b" />
                                        <stop offset="48%" stopColor="#0f172a" />
                                        <stop offset="100%" stopColor="#0b1f2e" />
                                    </linearGradient>
                                    <linearGradient id="franceRim" x1="0%" y1="0%" x2="100%" y2="100%">
                                        <stop offset="0%" stopColor="#38bdf8" stopOpacity="0.6" />
                                        <stop offset="50%" stopColor="#34d399" stopOpacity="0.45" />
                                        <stop offset="100%" stopColor="#fbbf24" stopOpacity="0.55" />
                                    </linearGradient>
                                    <linearGradient id="routeGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                        <stop offset="0%" stopColor="#fbbf24" />
                                        <stop offset="45%" stopColor="#34d399" />
                                        <stop offset="100%" stopColor="#38bdf8" />
                                    </linearGradient>
                                </defs>

                                <rect x="0" y="0" width="500" height="460" fill="url(#atlasGlow)" rx="24" />

                                {/* Subtle Cartographic Latitude / Longitude Grid */}
                                {[90, 180, 270, 360].map(g => (
                                    <g key={g} opacity="0.07">
                                        <line x1={g + 25} y1="20" x2={g + 25} y2="440" stroke="#94a3b8" strokeDasharray="3 5" />
                                        <line x1="20" y1={g} x2="480" y2={g} stroke="#94a3b8" strokeDasharray="3 5" />
                                    </g>
                                ))}

                                {/* Compass Rose Watermark (Bottom-Left Sea) */}
                                <g transform="translate(62 390)" opacity="0.32">
                                    <circle cx="0" cy="0" r="20" fill="none" stroke="#7dd3fc" strokeWidth="1" strokeDasharray="2 3" />
                                    <polygon points="0,-18 3.5,-3.5 18,0 3.5,3.5 0,18 -3.5,3.5 -18,0 -3.5,-3.5" fill="none" stroke="#bae6fd" strokeWidth="1" />
                                    <polygon points="0,-18 2.8,-3 0,0 -2.8,-3" fill="#38bdf8" />
                                    <text x="0" y="-22" textAnchor="middle" fill="#bae6fd" fontSize="8" fontWeight="900">N</text>
                                </g>

                                {/* Smooth Stylized Mainland France Silhouette (Curved Coastlines) */}
                                <path
                                    d="M 244 42
                                       C 272 52, 298 66, 336 86
                                       C 374 106, 408 118, 424 134
                                       C 420 156, 412 178, 402 198
                                       C 402 216, 416 232, 410 250
                                       C 408 268, 424 282, 418 308
                                       C 414 330, 428 346, 406 364
                                       C 380 384, 344 388, 314 380
                                       C 294 378, 286 398, 272 414
                                       C 238 416, 200 406, 162 398
                                       C 138 392, 128 378, 134 352
                                       C 142 320, 146 286, 138 258
                                       C 128 232, 114 214, 96 196
                                       C 72 194, 52 184, 48 168
                                       C 52 150, 82 142, 116 144
                                       C 130 132, 130 112, 142 108
                                       C 156 112, 168 122, 188 116
                                       C 208 106, 218 82, 224 58
                                       C 228 46, 236 40, 244 42 Z"
                                    fill="url(#franceFill)"
                                    stroke="url(#franceRim)"
                                    strokeWidth="2.4"
                                    strokeLinejoin="round"
                                />

                                {/* Corsica Island */}
                                <path
                                    d="M 442 368 C 448 374, 449 396, 444 414 C 438 418, 431 412, 430 398 C 429 384, 436 372, 442 368 Z"
                                    fill="url(#franceFill)"
                                    stroke="url(#franceRim)"
                                    strokeWidth="1.8"
                                />

                                {/* Internal Topographic Elevation Isolines */}
                                <path d="M 190 218 Q 256 196 312 232 Q 340 278 290 318 Q 222 332 188 286 Z" fill="none" stroke="rgba(148,163,184,0.12)" strokeWidth="1.2" strokeDasharray="4 4" />
                                <path d="M 225 236 Q 268 224 296 250 Q 308 280 276 298 Q 238 304 222 276 Z" fill="none" stroke="rgba(148,163,184,0.10)" strokeWidth="1" />

                                {/* Coastal Waves & Golden Sand Shore Accent Near Normandy / Le Home */}
                                <path d="M 116 94 Q 134 86 152 94 T 188 94" fill="none" stroke="rgba(45,212,191,0.55)" strokeWidth="2" strokeLinecap="round" />
                                <path d="M 104 106 Q 122 98 140 106 T 174 106" fill="none" stroke="rgba(251,191,36,0.45)" strokeWidth="1.8" strokeLinecap="round" />

                                {/* Sculpted Forest Crown Accent Near Feucherolles */}
                                <g opacity="0.42" transform="translate(254 156)">
                                    <polygon points="0,-10 -6,2 6,2" fill="#34d399" />
                                    <polygon points="9,-7 4,2 14,2" fill="#10b981" />
                                </g>

                                {/* Sculpted Alpine Glacier Peaks Massif Near Méribel */}
                                <g>
                                    <polygon points="348,308 368,266 382,292 396,258 416,308" fill="rgba(56,189,248,0.20)" stroke="rgba(125,211,252,0.58)" strokeWidth="1.5" strokeLinejoin="round" />
                                    <polygon points="368,266 362,278 368,275 373,279" fill="#ffffff" fillOpacity="0.82" />
                                    <polygon points="396,258 389,272 396,269 402,274" fill="#ffffff" fillOpacity="0.85" />
                                </g>

                                {/* Glowing Biathlon Circuit Trajectory Connecting the 3 Spots */}
                                <path
                                    d="M 184 122 Q 214 124 244 146 Q 318 202 376 282"
                                    fill="none"
                                    stroke="url(#routeGrad)"
                                    strokeWidth="2.4"
                                    strokeDasharray="6 6"
                                    opacity="0.72"
                                />
                                <path
                                    d="M 184 122 Q 248 238 376 282"
                                    fill="none"
                                    stroke="rgba(56,189,248,0.22)"
                                    strokeWidth="1.4"
                                    strokeDasharray="4 6"
                                />

                                {/* Interactive Site Pins with Animated Radar Rings */}
                                {mapSites.map(s => {
                                    const x = s.mapX!;
                                    const y = s.mapY!;
                                    const isFocused = focusedLoc === s.id;
                                    const st = siteStatsMap.get(s.id);
                                    const labelPos =
                                        s.id === 'Le Home'
                                            ? { dx: -120, dy: -26 }
                                            : s.id === 'Feucherolles'
                                                ? { dx: 16, dy: -24 }
                                                : { dx: -122, dy: -16 };
                                    return (
                                        <g
                                            key={s.id}
                                            onClick={() => setFocusedLoc(s.id)}
                                            className="cursor-pointer"
                                        >
                                            {isFocused && (
                                                <circle
                                                    cx={x}
                                                    cy={y}
                                                    r={14}
                                                    fill="none"
                                                    stroke={s.pinColor}
                                                    className="atlas-pulse"
                                                />
                                            )}
                                            <circle
                                                cx={x}
                                                cy={y}
                                                r={isFocused ? 22 : 14}
                                                fill={s.pinColor}
                                                fillOpacity={isFocused ? 0.22 : 0.11}
                                            />
                                            <circle
                                                cx={x}
                                                cy={y}
                                                r={isFocused ? 9.5 : 7}
                                                fill={s.pinColor}
                                                stroke="#020617"
                                                strokeWidth="3"
                                            />
                                            <circle cx={x} cy={y} r={isFocused ? 3 : 2} fill="#ffffff" />

                                            <g transform={`translate(${x + labelPos.dx}, ${y + labelPos.dy})`}>
                                                <rect
                                                    x="0"
                                                    y="0"
                                                    width="108"
                                                    height="36"
                                                    rx="10"
                                                    fill={isFocused ? 'rgba(9,13,22,0.96)' : 'rgba(15,23,42,0.84)'}
                                                    stroke={isFocused ? s.pinColor : 'rgba(255,255,255,0.18)'}
                                                    strokeWidth={isFocused ? 1.8 : 1}
                                                />
                                                <text x="10" y="15" className="fill-white text-[11px] font-black">
                                                    {s.label}
                                                </text>
                                                <text x="10" y="28" fill={s.pinColor} className="text-[9.5px] font-mono font-bold">
                                                    {st ? `${st.eventsCount} épr. · ${st.startsCount} dép.` : '—'}
                                                </text>
                                            </g>
                                        </g>
                                    );
                                })}
                            </svg>
                        </div>

                        <div className="pt-3 border-t border-white/10 flex items-center justify-between text-[11px] text-slate-400">
                            <span>Site actif actuel : <strong className="text-emerald-300">{currentLocation}</strong></span>
                            <button
                                type="button"
                                onClick={() => navigate('/global-rankings')}
                                className="text-yellow-300 hover:text-yellow-200 font-bold cursor-pointer"
                            >
                                Super Classement →
                            </button>
                        </div>
                    </div>

                    <motion.div
                        key={activeMeta.id}
                        initial={{ opacity: 0, x: 14 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ duration: 0.25 }}
                        className={clsx(
                            'lg:col-span-7 rounded-3xl border bg-slate-900/85 overflow-hidden flex flex-col justify-between shadow-2xl',
                            activeMeta.ring
                        )}
                    >
                        {/* Panoramic Site Landscape SVG Banner */}
                        <div className="relative h-32 sm:h-36 w-full overflow-hidden border-b border-white/10">
                            <SiteLandscapeBannerSvg
                                location={activeMeta.id}
                                className="w-full h-full object-cover"
                            />
                            <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-slate-900 via-slate-900/45 to-transparent" />
                            <div className="absolute inset-x-5 bottom-3.5 flex items-end justify-between gap-3">
                                <div className="flex items-center gap-3.5">
                                    <div className={clsx('w-12 h-12 rounded-2xl bg-gradient-to-br flex items-center justify-center shadow-xl shrink-0 border border-white/25', activeMeta.gradient)}>
                                        <ActiveIcon className="w-6 h-6 text-slate-950" />
                                    </div>
                                    <div>
                                        <div className="flex flex-wrap items-center gap-2">
                                            <h2 className="text-2xl sm:text-3xl font-black text-white drop-shadow">{activeMeta.label}</h2>
                                            {currentLocation === activeMeta.id && (
                                                <span className="px-2 py-0.5 rounded-full text-[10px] font-black uppercase bg-emerald-500/25 text-emerald-200 border border-emerald-400/50 backdrop-blur-sm">
                                                    Parcours actif
                                                </span>
                                            )}
                                        </div>
                                        <div className={clsx('text-xs font-bold drop-shadow', activeMeta.accentText)}>
                                            {activeMeta.region} · {activeMeta.terrain}
                                        </div>
                                    </div>
                                </div>

                                <div className="px-3 py-1.5 rounded-xl bg-slate-950/75 backdrop-blur-sm border border-white/15 text-right shrink-0">
                                    <div className="text-[9.5px] uppercase font-bold text-slate-400">Altitude</div>
                                    <div className="text-xs sm:text-sm font-black font-mono text-white">{activeMeta.altitude}</div>
                                </div>
                            </div>
                        </div>

                        <div className="p-6 sm:p-7 flex-1 flex flex-col justify-between gap-6">
                        <div className="space-y-5">
                            <p className="text-xs sm:text-sm text-slate-300 leading-relaxed border-b border-white/10 pb-4">
                                {activeMeta.tagline}
                            </p>

                            {activeStats && activeStats.eventsCount > 0 ? (
                                <>
                                    <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                                        <div className="p-3.5 rounded-2xl bg-black/35 border border-emerald-500/20">
                                            <div className="text-[10px] font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1">
                                                <Timer className="w-3 h-3" /> Record {activeStats.bestCourseRecord?.type || 'Course'}
                                            </div>
                                            <div className="text-xl font-black font-mono text-white mt-1">
                                                {formatClock(activeStats.bestCourseRecord?.time)}
                                            </div>
                                            <div className="text-[11px] text-slate-400 truncate">
                                                {activeStats.bestCourseRecord?.holder || '—'}
                                            </div>
                                        </div>

                                        <div className="p-3.5 rounded-2xl bg-black/35 border border-cyan-500/20">
                                            <div className="text-[10px] font-black uppercase tracking-wider text-cyan-300 flex items-center gap-1">
                                                <Snowflake className="w-3 h-3" /> Record du Tour
                                            </div>
                                            <div className="text-xl font-black font-mono text-white mt-1">
                                                {formatClock(activeStats.bestLapRecord?.time)}
                                            </div>
                                            <div className="text-[11px] text-slate-400 truncate">
                                                {activeStats.bestLapRecord?.holder || '—'}
                                            </div>
                                        </div>

                                        <div className="p-3.5 rounded-2xl bg-black/35 border border-purple-500/20">
                                            <div className="text-[10px] font-black uppercase tracking-wider text-purple-300 flex items-center gap-1">
                                                <Zap className="w-3 h-3" /> Record Ski Pur
                                            </div>
                                            <div className="text-xl font-black font-mono text-white mt-1">
                                                {formatClock(activeStats.bestSkiRecord?.time)}
                                            </div>
                                            <div className="text-[11px] text-slate-400 truncate">
                                                {activeStats.bestSkiRecord ? `${activeStats.bestSkiRecord.holder} (${activeStats.bestSkiRecord.type})` : '—'}
                                            </div>
                                        </div>
                                    </div>

                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                                        <div className="p-4 rounded-2xl bg-violet-500/10 border border-violet-500/25 space-y-2.5">
                                            <div className="text-xs font-black uppercase tracking-wider text-violet-300 flex items-center gap-1.5">
                                                <MiniBibSvg color="violet" size={16} />
                                                <span>Rois du Dossard Violet</span>
                                            </div>
                                            {activeStats.violetKings.length > 0 ? (
                                                <div className="space-y-1.5">
                                                    {activeStats.violetKings.map((k, idx) => (
                                                        <div key={k.cid} className="flex items-center justify-between text-xs">
                                                            <span className="font-bold text-white inline-flex items-center gap-1.5">
                                                                <PodiumMedalSvg rank={(idx + 1) as 1 | 2 | 3} location={activeMeta.id} size={18} />
                                                                <span>{k.name}</span>
                                                            </span>
                                                            <span className="font-mono font-black text-violet-300">
                                                                {k.count} course{k.count > 1 ? 's' : ''}
                                                            </span>
                                                        </div>
                                                    ))}
                                                </div>
                                            ) : (
                                                <div className="text-xs text-slate-500 italic">Aucun Dossard Violet porté</div>
                                            )}
                                        </div>

                                        <div className="p-4 rounded-2xl bg-white/[0.03] border border-white/10 space-y-2.5">
                                            <div className="flex items-center justify-between">
                                                <span className="text-xs font-black uppercase tracking-wider text-emerald-300 flex items-center gap-1.5">
                                                    <Target className="w-3.5 h-3.5" /> Précision Moyenne du Site
                                                </span>
                                                <span className="text-[10px] font-mono text-slate-500">{activeStats.totalShots} tirs</span>
                                            </div>
                                            <div className="grid grid-cols-3 gap-2 text-center">
                                                <div className="p-2 rounded-xl bg-black/30">
                                                    <div className="text-base font-black font-mono text-emerald-300">
                                                        {activeStats.shootingGlobalPct !== null ? `${activeStats.shootingGlobalPct.toFixed(1)}%` : '—'}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">Global</div>
                                                </div>
                                                <div className="p-2 rounded-xl bg-black/30">
                                                    <div className="text-base font-black font-mono text-cyan-300">
                                                        {activeStats.shootingPronePct !== null ? `${activeStats.shootingPronePct.toFixed(1)}%` : '—'}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">Couché</div>
                                                </div>
                                                <div className="p-2 rounded-xl bg-black/30">
                                                    <div className="text-base font-black font-mono text-amber-300">
                                                        {activeStats.shootingStandPct !== null ? `${activeStats.shootingStandPct.toFixed(1)}%` : '—'}
                                                    </div>
                                                    <div className="text-[10px] text-slate-400">Debout</div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {activeStats.yearlyEvolution.length >= 2 && (
                                        <SiteChronoEvolutionChart
                                            data={activeStats.yearlyEvolution}
                                            label={activeStats.evolutionDisciplineLabel}
                                            color={activeMeta.pinColor}
                                        />
                                    )}

                                    <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-400">
                                        <span className="inline-flex items-center gap-1.5">
                                            <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                                            <strong className="text-white">{activeStats.eventsCount}</strong> épreuves · <strong className="text-white">{activeStats.startsCount}</strong> départs
                                        </span>
                                        {activeStats.lastWinnerName && (
                                            <span className="inline-flex items-center gap-1.5">
                                                <Trophy className="w-3.5 h-3.5 text-yellow-400" />
                                                Dernier vainqueur : <strong className="text-white">{activeStats.lastWinnerName}</strong>
                                            </span>
                                        )}
                                    </div>
                                </>
                            ) : (
                                <div className="p-8 rounded-2xl bg-black/25 border border-white/5 text-center text-slate-400 text-sm italic">
                                    Aucune course enregistrée sur {activeMeta.label} pour le moment.
                                </div>
                            )}
                        </div>

                        <button
                            type="button"
                            onClick={() => handleEnterSite(activeMeta.id)}
                            className={clsx(
                                'w-full py-4 rounded-2xl bg-gradient-to-r text-slate-950 font-black text-base shadow-xl hover:scale-[1.01] active:scale-[0.99] transition-transform flex items-center justify-center gap-2 cursor-pointer',
                                activeMeta.gradient
                            )}
                        >
                            <span>Entrer sur le parcours {activeMeta.label}</span>
                            <ArrowRight className="w-5 h-5" />
                        </button>
                        </div>
                    </motion.div>
                </div>
            </div>
        </div>
    );
};

const SiteChronoEvolutionChart = ({
    data,
    label,
    color,
}: {
    data: { year: number; bestMs: number; avgMs: number; count: number }[];
    label: string;
    color: string;
}) => {
    const W = 520;
    const H = 128;
    const padL = 48;
    const padR = 22;
    const padT = 18;
    const padB = 26;
    const plotW = W - padL - padR;
    const plotH = H - padT - padB;

    const allVals = data.flatMap(d => [d.bestMs, d.avgMs]);
    const minVal = Math.min(...allVals) * 0.96;
    const maxVal = Math.max(...allVals) * 1.03;
    const span = Math.max(1000, maxVal - minVal);

    const getX = (i: number) => (data.length === 1 ? padL + plotW / 2 : padL + (i / (data.length - 1)) * plotW);
    const getY = (ms: number) => padT + ((ms - minVal) / span) * plotH;

    const bestPts = data.map((d, i) => `${getX(i)},${getY(d.bestMs)}`).join(' ');
    const avgPts = data.map((d, i) => `${getX(i)},${getY(d.avgMs)}`).join(' ');

    return (
        <div className="p-4 rounded-2xl bg-black/30 border border-white/10 space-y-2">
            <div className="flex flex-wrap items-center justify-between gap-2 text-[11px]">
                <span className="font-black uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                    <TrendingDown className="w-3.5 h-3.5 text-cyan-400" />
                    Évolution des Chronos ({label})
                </span>
                <div className="flex items-center gap-3 text-[10px] font-bold">
                    <span className="inline-flex items-center gap-1 text-white">
                        <span className="w-2.5 h-0.5 rounded" style={{ backgroundColor: color }} /> Record saison
                    </span>
                    <span className="inline-flex items-center gap-1 text-slate-400">
                        <span className="w-2.5 h-0.5 rounded bg-slate-500" /> Moyenne
                    </span>
                </div>
            </div>
            <svg viewBox={`0 0 ${W} ${H}`} className="w-full h-auto">
                <line x1={padL} y1={padT} x2={W - padR} y2={padT} stroke="rgba(255,255,255,0.06)" strokeDasharray="3 4" />
                <line x1={padL} y1={padT + plotH} x2={W - padR} y2={padT + plotH} stroke="rgba(255,255,255,0.06)" />
                <text x={padL - 6} y={padT + 4} textAnchor="end" className="fill-slate-400 text-[9px] font-mono">
                    {formatClock(minVal)}
                </text>
                <text x={padL - 6} y={padT + plotH + 3} textAnchor="end" className="fill-slate-500 text-[9px] font-mono">
                    {formatClock(maxVal)}
                </text>

                <polyline fill="none" stroke="rgba(148,163,184,0.45)" strokeWidth="1.8" strokeDasharray="4 4" points={avgPts} />
                <polyline fill="none" stroke={color} strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" points={bestPts} />

                {data.map((d, i) => (
                    <g key={d.year}>
                        <circle cx={getX(i)} cy={getY(d.bestMs)} r="4" fill={color} stroke="#020617" strokeWidth="1.8" />
                        <text x={getX(i)} y={getY(d.bestMs) - 8} textAnchor="middle" fill={color} className="text-[9px] font-mono font-bold">
                            {formatClock(d.bestMs)}
                        </text>
                        <text x={getX(i)} y={H - 6} textAnchor="middle" className="fill-slate-400 text-[10px] font-mono font-bold">
                            {d.year}
                        </text>
                    </g>
                ))}
            </svg>
        </div>
    );
};
