import { useEffect, useMemo, useRef, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Play, Pause, RotateCcw, Film, Flag, Target, Trophy, X, Ghost, Maximize2, Minimize2 } from 'lucide-react';
import clsx from 'clsx';
import type { BiathlonEvent, Race } from '../db/db';
import { getFirstName } from '../utils/formatName';
import { isIndividualLike, isShortIndividual, isStandingOnlyEvent } from '../utils/raceRules';

interface ReplaySegment {
    kind: 'ski' | 'shoot' | 'penalty';
    label: string;
    tStart: number;
    tEnd: number;
    posStart: number; // 0..100
    posEnd: number;   // 0..100
    shootIndex?: number;
    errors?: number;
    penaltySec?: number;
}

interface ReplayRacer {
    key: string;
    raceId: number;
    competitorId: number;
    firstName: string;
    totalTime: number;
    finalRank: number;
    segments: ReplaySegment[];
    shootErrors: number[];
    isGhost?: boolean;
    ghostTag?: string;
}

function formatClock(ms: number): string {
    const safe = Math.max(0, ms);
    const totalSec = Math.floor(safe / 1000);
    const mins = Math.floor(totalSec / 60);
    const secs = totalSec % 60;
    const tenths = Math.floor((safe % 1000) / 100);
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}.${tenths}`;
}

function buildReplayRacers(
    event: BiathlonEvent,
    races: Race[],
    compNameMap: Map<number, string>,
    ghostOpts?: { isGhost: boolean; ghostTag: string }
): { racers: ReplayRacer[]; maxDuration: number; shootPositions: number[] } {
    const isIndividual = isIndividualLike(event.type);
    const isShortInd = isShortIndividual(event.type);
    const standingOnly = isStandingOnlyEvent(event);
    const hasPenaltyLoops = !isShortInd && Boolean((event as BiathlonEvent & { usePenaltyLoops?: boolean }).usePenaltyLoops);
    const completed = races
        .filter(r => r.totalTime !== undefined && r.totalTime > 0)
        .sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0));

    const shootPositions = isIndividual ? [18, 38, 58, 78] : [30, 64];

    const racers: ReplayRacer[] = completed.map((race, idx) => {
        const s = race.splits || {};
        const startVal = s.start || 0;
        const total = race.totalTime!;

        const rel = (v?: number): number | null => {
            if (v === undefined) return null;
            const d = (v > 1e12) === (startVal > 1e12) ? v - startVal : v;
            return d > 0 && d <= total + 300000 ? d : null;
        };

        const rawFinish = rel(s.finish);

        const shootErrors = isIndividual
            ? [
                race.shooting1?.errors ?? 0,
                race.shooting2?.errors ?? 0,
                race.shooting3?.errors ?? 0,
                race.shooting4?.errors ?? 0,
            ]
            : [race.shooting1?.errors ?? 0, race.shooting2?.errors ?? 0];

        const totalErrors = shootErrors.reduce((a, b) => a + b, 0);

        // In classic Individual (not penalty loops), totalTime = rawFinish + (errors * 15s).
        // Detect exact time penalty per miss so each penalty is applied right after its shoot!
        const penaltyPerErrorMs =
            isIndividual && !hasPenaltyLoops && rawFinish !== null && total > rawFinish + 1000 && totalErrors > 0
                ? Math.round((total - rawFinish) / totalErrors)
                : 0;

        const baseFinish = rawFinish !== null && penaltyPerErrorMs > 0 ? rawFinish : total;
        const segments: ReplaySegment[] = [];

        if (isIndividual) {
            const rawL1 = rel(s.lap1) ?? Math.round(baseFinish * 0.17);
            const rawSh1 = rel(s.shoot1) ?? Math.min(baseFinish - 4000, Math.max(rawL1 + 12000, Math.round(baseFinish * 0.23)));
            const rawL2 = rel(s.lap2) ?? Math.max(rawSh1 + 10000, Math.round(baseFinish * 0.37));
            const rawSh2 = rel(s.shoot2) ?? Math.min(baseFinish - 3000, Math.max(rawL2 + 12000, Math.round(baseFinish * 0.43)));
            const rawL3 = rel(s.lap3) ?? Math.max(rawSh2 + 10000, Math.round(baseFinish * 0.57));
            const rawSh3 = rel(s.shoot3) ?? Math.min(baseFinish - 2000, Math.max(rawL3 + 12000, Math.round(baseFinish * 0.63)));
            const rawL4 = rel(s.lap4) ?? Math.max(rawSh3 + 10000, Math.round(baseFinish * 0.77));
            const rawSh4 = rel(s.shoot4) ?? Math.min(baseFinish - 1000, Math.max(rawL4 + 12000, Math.round(baseFinish * 0.83)));

            const rawCheckpoints = [
                { lapEnd: rawL1, shootEnd: rawSh1, pos: 18, shootLabel: standingOnly ? 'Tir 1 (D)' : 'Tir 1 (C)', lapLabel: 'Tour 1', shootIdx: 0 },
                { lapEnd: rawL2, shootEnd: rawSh2, pos: 38, shootLabel: standingOnly || isShortInd ? 'Tir 2 (D)' : 'Tir 2 (C)', lapLabel: 'Tour 2', shootIdx: 1 },
                { lapEnd: rawL3, shootEnd: rawSh3, pos: 58, shootLabel: isShortInd ? 'Tir 3 (C)' : 'Tir 3 (D)', lapLabel: 'Tour 3', shootIdx: 2 },
                { lapEnd: rawL4, shootEnd: rawSh4, pos: 78, shootLabel: 'Tir 4 (D)', lapLabel: 'Tour 4', shootIdx: 3 },
            ];

            let cumPen = 0;
            let prevT = 0;
            let prevPos = 0;

            for (const cp of rawCheckpoints) {
                const lapEndAdj = cp.lapEnd + cumPen;
                const shootEndAdj = cp.shootEnd + cumPen;

                segments.push({
                    kind: 'ski',
                    label: cp.lapLabel,
                    tStart: prevT,
                    tEnd: lapEndAdj,
                    posStart: prevPos,
                    posEnd: cp.pos,
                });
                segments.push({
                    kind: 'shoot',
                    label: cp.shootLabel,
                    tStart: lapEndAdj,
                    tEnd: shootEndAdj,
                    posStart: cp.pos,
                    posEnd: cp.pos,
                    shootIndex: cp.shootIdx,
                    errors: shootErrors[cp.shootIdx],
                });

                const stageErr = shootErrors[cp.shootIdx];
                const stagePen = stageErr * penaltyPerErrorMs;
                if (stagePen > 0) {
                    segments.push({
                        kind: 'penalty',
                        label: `Pénalité (+${Math.round(stagePen / 1000)}s)`,
                        tStart: shootEndAdj,
                        tEnd: shootEndAdj + stagePen,
                        posStart: cp.pos,
                        posEnd: cp.pos,
                        shootIndex: cp.shootIdx,
                        errors: stageErr,
                        penaltySec: Math.round(stagePen / 1000),
                    });
                    cumPen += stagePen;
                    prevT = shootEndAdj + stagePen;
                } else {
                    prevT = shootEndAdj;
                }
                prevPos = cp.pos;
            }

            // Final lap (Lap 5) runs at the true real ski pace from prevT -> total
            segments.push({
                kind: 'ski',
                label: 'Dernier tour',
                tStart: prevT,
                tEnd: Math.max(prevT + 1000, total),
                posStart: prevPos,
                posEnd: 100,
            });
        } else {
            const l1 = rel(s.lap1) ?? Math.round(total * 0.27);
            const sh1 = rel(s.shoot1) ?? Math.min(total - 4000, Math.max(l1 + 12000, Math.round(total * 0.37)));
            const l2 = rel(s.lap2) ?? Math.max(sh1 + 10000, Math.round(total * 0.62));
            const sh2 = rel(s.shoot2) ?? Math.min(total - 2000, Math.max(l2 + 12000, Math.round(total * 0.72)));

            segments.push(
                { kind: 'ski', label: 'Tour 1', tStart: 0, tEnd: l1, posStart: 0, posEnd: 30 },
                { kind: 'shoot', label: standingOnly ? 'Tir 1 (D)' : 'Tir 1 (C)', tStart: l1, tEnd: sh1, posStart: 30, posEnd: 30, shootIndex: 0, errors: shootErrors[0] },
                { kind: 'ski', label: 'Tour 2', tStart: sh1, tEnd: l2, posStart: 30, posEnd: 64 },
                { kind: 'shoot', label: 'Tir 2 (D)', tStart: l2, tEnd: sh2, posStart: 64, posEnd: 64, shootIndex: 1, errors: shootErrors[1] },
                { kind: 'ski', label: 'Dernier tour', tStart: sh2, tEnd: total, posStart: 64, posEnd: 100 }
            );
        }

        return {
            key: ghostOpts?.isGhost ? `ghost-${race.id!}` : `live-${race.id!}`,
            raceId: race.id!,
            competitorId: race.competitorId,
            firstName: getFirstName(compNameMap.get(race.competitorId) || `#${race.competitorId}`),
            totalTime: total,
            finalRank: idx + 1,
            segments,
            shootErrors,
            isGhost: ghostOpts?.isGhost,
            ghostTag: ghostOpts?.ghostTag,
        };
    });

    const maxDuration = racers.length > 0 ? Math.max(...racers.map(r => r.totalTime)) : 0;
    return { racers, maxDuration, shootPositions };
}

interface RaceReplayProps {
    event: BiathlonEvent;
    races: Race[];
    compNameMap: Map<number, string>;
    allEvents?: BiathlonEvent[];
    allRaces?: Race[];
    onClose: () => void;
}

export const RaceReplay = ({
    event,
    races,
    compNameMap,
    allEvents = [],
    allRaces = [],
    onClose,
}: RaceReplayProps) => {
    const navigate = useNavigate();
    const [ghostMode, setGhostMode] = useState<'none' | 'site_record' | 'event'>('none');
    const [ghostEventId, setGhostEventId] = useState<number | ''>('');
    const [ghostScope, setGhostScope] = useState<'winner' | 'top3' | 'all'>('winner');
    const [isTvMode, setIsTvMode] = useState(false);

    useEffect(() => {
        if (!isTvMode) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') setIsTvMode(false);
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isTvMode]);

    // Find comparable events & all-time site record on the exact same (location, discipline)
    const { comparableEvents, siteRecord } = useMemo(() => {
        const loc = event.location || 'Feucherolles';
        const disc = event.type || 'sprint';
        const sameSite = allEvents
            .filter(e => (e.location || 'Feucherolles') === loc && (e.type || 'sprint') === disc && e.type !== 'relay')
            .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());

        const sameSiteMap = new Map(sameSite.map(e => [e.id!, e]));
        const racesByEv = new Map<number, Race[]>();
        let bestRace: Race | null = null;
        let bestEv: BiathlonEvent | null = null;

        for (const r of allRaces) {
            const ev = sameSiteMap.get(r.eventId);
            if (!ev || !r.totalTime || r.totalTime <= 0) continue;
            const list = racesByEv.get(r.eventId) || [];
            list.push(r);
            racesByEv.set(r.eventId, list);
            if (!bestRace || r.totalTime < bestRace.totalTime!) {
                bestRace = r;
                bestEv = ev;
            }
        }

        const others = sameSite
            .filter(e => e.id !== event.id && (racesByEv.get(e.id!)?.length || 0) > 0)
            .map(e => ({
                event: e,
                year: new Date(e.date).getFullYear(),
                races: (racesByEv.get(e.id!) || []).sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0)),
            }));

        return {
            comparableEvents: others,
            siteRecord: bestRace && bestEv ? { race: bestRace, event: bestEv } : null,
        };
    }, [event, allEvents, allRaces]);

    const { racers, maxDuration, shootPositions } = useMemo(() => {
        const base = buildReplayRacers(event, races, compNameMap);
        let ghostRacers: ReplayRacer[] = [];

        if (ghostMode === 'site_record' && siteRecord) {
            const recYear = new Date(siteRecord.event.date).getFullYear();
            const built = buildReplayRacers(siteRecord.event, [siteRecord.race], compNameMap, {
                isGhost: true,
                ghostTag: `Record Site (${recYear})`,
            });
            ghostRacers = built.racers;
        } else if (ghostMode === 'event' && ghostEventId !== '') {
            const found = comparableEvents.find(c => c.event.id === ghostEventId);
            if (found) {
                const slice =
                    ghostScope === 'winner'
                        ? found.races.slice(0, 1)
                        : ghostScope === 'top3'
                            ? found.races.slice(0, 3)
                            : found.races;
                const built = buildReplayRacers(found.event, slice, compNameMap, {
                    isGhost: true,
                    ghostTag: `${found.event.name} (${found.year})`,
                });
                ghostRacers = built.racers;
            }
        }

        const combined = [...base.racers, ...ghostRacers];
        const combinedMax = combined.length > 0 ? Math.max(...combined.map(r => r.totalTime)) : 0;
        return { racers: combined, maxDuration: combinedMax, shootPositions: base.shootPositions };
    }, [event, races, compNameMap, ghostMode, ghostEventId, ghostScope, siteRecord, comparableEvents]);

    const [currentMs, setCurrentMs] = useState(0);
    const [isPlaying, setIsPlaying] = useState(true);
    const [speed, setSpeed] = useState<number>(10);
    const lastTickRef = useRef<number | null>(null);

    useEffect(() => {
        if (!isPlaying || maxDuration <= 0) {
            lastTickRef.current = null;
            return;
        }
        let rafId: number;
        const tick = (now: number) => {
            if (lastTickRef.current !== null) {
                const dt = now - lastTickRef.current;
                setCurrentMs(prev => {
                    const next = prev + dt * speed;
                    if (next >= maxDuration) {
                        setIsPlaying(false);
                        return maxDuration;
                    }
                    return next;
                });
            }
            lastTickRef.current = now;
            rafId = requestAnimationFrame(tick);
        };
        rafId = requestAnimationFrame(tick);
        return () => cancelAnimationFrame(rafId);
    }, [isPlaying, speed, maxDuration]);

    const handleReset = () => {
        setCurrentMs(0);
        setIsPlaying(true);
    };

    const togglePlay = () => {
        if (currentMs >= maxDuration) {
            setCurrentMs(0);
            setIsPlaying(true);
        } else {
            setIsPlaying(p => !p);
        }
    };

    // Compute live state for every racer at currentMs
    const liveRacers = useMemo(() => {
        return racers
            .map(r => {
                const finished = currentMs >= r.totalTime;
                let progress = finished ? 100 : 0;
                let phaseLabel = finished ? 'Arrivé' : 'Départ';
                let isShooting = false;
                let isPenalized = false;
                let activeShootIdx = -1;
                let targetsRevealed = 0;
                let completedShoots = 0;

                if (!finished) {
                    for (const seg of r.segments) {
                        if (seg.kind === 'shoot' && currentMs >= seg.tEnd) {
                            completedShoots += 1;
                        }
                        if (currentMs >= seg.tStart && currentMs <= seg.tEnd) {
                            const span = Math.max(1, seg.tEnd - seg.tStart);
                            const ratio = Math.min(1, Math.max(0, (currentMs - seg.tStart) / span));
                            progress = seg.posStart + (seg.posEnd - seg.posStart) * ratio;
                            phaseLabel = seg.label;
                            if (seg.kind === 'shoot') {
                                isShooting = true;
                                activeShootIdx = seg.shootIndex ?? 0;
                                targetsRevealed = Math.min(5, Math.max(0, Math.floor(((ratio - 0.12) / 0.72) * 5) + 1));
                            } else if (seg.kind === 'penalty') {
                                isPenalized = true;
                                activeShootIdx = seg.shootIndex ?? 0;
                                targetsRevealed = 5;
                            }
                            break;
                        } else if (currentMs > seg.tEnd) {
                            progress = seg.posEnd;
                        }
                    }
                } else {
                    completedShoots = r.shootErrors.length;
                }

                // Errors accumulated so far
                let errorsSoFar = 0;
                r.shootErrors.forEach((err, i) => {
                    if (i < completedShoots) {
                        errorsSoFar += err;
                    } else if (i === activeShootIdx && isShooting && targetsRevealed > 0) {
                        const hitsTotal = 5 - err;
                        for (let t = 0; t < targetsRevealed; t++) {
                            if (t >= hitsTotal) errorsSoFar += 1;
                        }
                    }
                });

                return {
                    ...r,
                    finished,
                    progress,
                    phaseLabel,
                    isShooting,
                    isPenalized,
                    activeShootIdx,
                    targetsRevealed,
                    completedShoots,
                    errorsSoFar,
                };
            })
            .sort((a, b) => {
                if (a.finished && b.finished) return a.totalTime - b.totalTime;
                if (a.finished) return -1;
                if (b.finished) return 1;
                if (Math.abs(b.progress - a.progress) > 0.05) return b.progress - a.progress;
                // If tied at the same shooting range, whoever is NOT penalized (or finishes earlier) is ahead
                if (a.isPenalized !== b.isPenalized) return a.isPenalized ? 1 : -1;
                return a.totalTime - b.totalTime;
            });
    }, [racers, currentMs]);

    const winnerMs = useMemo(() => {
        const min = Math.min(...racers.map(r => r.totalTime));
        return Number.isFinite(min) ? min : 0;
    }, [racers]);

    if (racers.length === 0) return null;

    return (
        <section
            className={clsx(
                'border border-cyan-500/35 bg-gradient-to-br from-slate-900/95 via-slate-900/90 to-blue-950/60 shadow-2xl space-y-5',
                isTvMode
                    ? 'fixed inset-0 z-[180] rounded-none border-0 bg-slate-950/98 backdrop-blur-xl overflow-y-auto p-6 sm:p-10'
                    : 'rounded-3xl p-5 sm:p-6'
            )}
        >
            {/* Top Bar */}
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-white/10">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-cyan-500/20 border border-cyan-400/40 flex items-center justify-center text-cyan-300">
                        <Film className="w-5 h-5" />
                    </div>
                    <div>
                        <h2 className="text-xl font-black text-white flex items-center gap-2">
                            Replay Animé · {event.name}
                        </h2>
                        <p className="text-xs text-slate-400">
                            Simulation temps réel des tours, passages au tir, pénalités et classements en direct
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="px-3.5 py-2 rounded-xl bg-black/40 border border-white/10 font-mono text-lg font-black text-cyan-300 tabular-nums min-w-[105px] text-center">
                        {formatClock(currentMs)}
                    </div>
                    <button
                        type="button"
                        onClick={togglePlay}
                        className="px-4 py-2 rounded-xl bg-cyan-500 hover:bg-cyan-400 text-slate-950 font-black text-xs flex items-center gap-1.5 transition-all"
                    >
                        {isPlaying ? <Pause className="w-4 h-4" /> : <Play className="w-4 h-4" />}
                        <span>{isPlaying ? 'Pause' : currentMs >= maxDuration ? 'Rejouer' : 'Lecture'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={handleReset}
                        title="Recommencer"
                        className="p-2 rounded-xl bg-white/10 hover:bg-white/20 text-white transition-all"
                    >
                        <RotateCcw className="w-4 h-4" />
                    </button>
                    <div className="flex bg-black/40 p-1 rounded-xl border border-white/10 text-xs font-mono">
                        {[5, 10, 20, 40].map(sp => (
                            <button
                                key={sp}
                                type="button"
                                onClick={() => setSpeed(sp)}
                                className={clsx(
                                    'px-2 py-1 rounded-lg font-bold transition-all',
                                    speed === sp ? 'bg-cyan-500 text-slate-950' : 'text-slate-400 hover:text-white'
                                )}
                            >
                                ×{sp}
                            </button>
                        ))}
                    </div>
                    <button
                        type="button"
                        onClick={() => setIsTvMode(v => !v)}
                        title={isTvMode ? 'Quitter le Mode Plein Écran TV (Échap)' : 'Mode Plein Écran TV'}
                        className={clsx(
                            'px-3 py-2 rounded-xl text-xs font-black inline-flex items-center gap-1.5 border transition-all cursor-pointer',
                            isTvMode
                                ? 'bg-amber-400 text-slate-950 border-amber-300'
                                : 'bg-white/10 hover:bg-white/20 text-white border-white/10'
                        )}
                    >
                        {isTvMode ? <Minimize2 className="w-4 h-4" /> : <Maximize2 className="w-4 h-4" />}
                        <span className="hidden sm:inline">{isTvMode ? 'Quitter TV' : 'Mode TV'}</span>
                    </button>
                    <button
                        type="button"
                        onClick={() => {
                            setIsTvMode(false);
                            onClose();
                        }}
                        title="Fermer le replay"
                        className="p-2 rounded-xl bg-white/5 hover:bg-rose-500/20 text-slate-400 hover:text-rose-300 transition-all"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>
            </div>

            {/* Ghost Mode Bar */}
            {(siteRecord || comparableEvents.length > 0) && (
                <div className="flex flex-wrap items-center justify-between gap-3 p-3 rounded-2xl bg-fuchsia-950/25 border border-fuchsia-500/25">
                    <div className="flex flex-wrap items-center gap-2">
                        <span className="inline-flex items-center gap-1.5 text-xs font-black uppercase tracking-wider text-fuchsia-300 mr-1">
                            <Ghost className="w-4 h-4" />
                            <span>Mode Fantôme :</span>
                        </span>
                        <button
                            type="button"
                            onClick={() => setGhostMode('none')}
                            className={clsx(
                                'px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                                ghostMode === 'none'
                                    ? 'bg-white text-slate-950 border-white font-black'
                                    : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                            )}
                        >
                            Désactivé
                        </button>
                        {siteRecord && (
                            <button
                                type="button"
                                onClick={() => setGhostMode('site_record')}
                                className={clsx(
                                    'px-2.5 py-1 rounded-lg text-xs font-bold border transition-all cursor-pointer',
                                    ghostMode === 'site_record'
                                        ? 'bg-gradient-to-r from-fuchsia-500 to-cyan-500 text-white border-fuchsia-300 font-black shadow-md shadow-fuchsia-500/25'
                                        : 'bg-fuchsia-500/10 text-fuchsia-200 border-fuchsia-400/30 hover:bg-fuchsia-500/20'
                                )}
                            >
                                👻 Record du Site ({getFirstName(compNameMap.get(siteRecord.race.competitorId))} · {formatClock(siteRecord.race.totalTime || 0)})
                            </button>
                        )}
                        {comparableEvents.length > 0 && (
                            <select
                                value={ghostMode === 'event' ? String(ghostEventId) : ''}
                                onChange={(e) => {
                                    const val = e.target.value;
                                    if (!val) {
                                        setGhostMode('none');
                                        setGhostEventId('');
                                    } else {
                                        setGhostEventId(Number(val));
                                        setGhostMode('event');
                                    }
                                }}
                                className={clsx(
                                    'px-2.5 py-1 rounded-lg text-xs font-bold border cursor-pointer focus:outline-none',
                                    ghostMode === 'event'
                                        ? 'bg-fuchsia-500/25 text-white border-fuchsia-400'
                                        : 'bg-slate-900/90 text-slate-200 border-white/15'
                                )}
                            >
                                <option value="" className="bg-slate-900">Comparer une autre course du site...</option>
                                {comparableEvents.map(ce => (
                                    <option key={ce.event.id} value={ce.event.id} className="bg-slate-900">
                                        👻 {ce.event.name} ({ce.year} · {ce.races.length} c.)
                                    </option>
                                ))}
                            </select>
                        )}
                    </div>

                    {ghostMode === 'event' && ghostEventId !== '' && (
                        <div className="flex items-center gap-1 bg-black/40 p-1 rounded-xl border border-white/10 text-[11px]">
                            {([
                                { id: 'winner', label: 'Vainqueur' },
                                { id: 'top3', label: 'Top 3' },
                                { id: 'all', label: 'Tous' },
                            ] as const).map(opt => (
                                <button
                                    key={opt.id}
                                    type="button"
                                    onClick={() => setGhostScope(opt.id)}
                                    className={clsx(
                                        'px-2 py-0.5 rounded-lg font-bold transition-all cursor-pointer',
                                        ghostScope === opt.id
                                            ? 'bg-fuchsia-500 text-white'
                                            : 'text-slate-400 hover:text-white'
                                    )}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    )}
                </div>
            )}

            {/* Scrubber */}
            <div className="flex items-center gap-3">
                <span className="text-[11px] font-mono text-slate-400">00:00</span>
                <input
                    type="range"
                    min={0}
                    max={maxDuration}
                    step={100}
                    value={Math.min(maxDuration, currentMs)}
                    onChange={(e) => {
                        setIsPlaying(false);
                        setCurrentMs(Number(e.target.value));
                    }}
                    className="flex-1 accent-cyan-400 cursor-pointer"
                />
                <span className="text-[11px] font-mono text-slate-400">{formatClock(maxDuration)}</span>
            </div>

            {/* Live Racers Lanes */}
            <div className="space-y-2.5">
                {liveRacers.map((r, liveIdx) => {
                    const activeErrors = r.activeShootIdx >= 0 ? r.shootErrors[r.activeShootIdx] : 0;
                    const activeHits = 5 - activeErrors;

                    return (
                        <div
                            key={r.key}
                            className={clsx(
                                'p-3.5 rounded-2xl border transition-all duration-200',
                                r.isGhost
                                    ? 'border-dashed border-fuchsia-400/55 bg-fuchsia-950/25 opacity-90'
                                    : r.finished && liveIdx === 0
                                        ? 'border-yellow-500/50 bg-yellow-500/10'
                                        : r.isPenalized
                                            ? 'border-rose-500/50 bg-rose-500/10'
                                            : r.isShooting
                                                ? 'border-emerald-500/40 bg-emerald-500/10'
                                                : 'border-white/5 bg-slate-950/55'
                            )}
                        >
                            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
                                <div className="flex items-center gap-2.5">
                                    <span className={clsx(
                                        'w-7 h-7 rounded-lg flex items-center justify-center font-black font-mono text-xs',
                                        r.isGhost
                                            ? 'bg-fuchsia-500/30 text-fuchsia-200 border border-fuchsia-400/50'
                                            : liveIdx === 0
                                                ? 'bg-yellow-500 text-slate-950'
                                                : liveIdx === 1
                                                    ? 'bg-slate-300 text-slate-950'
                                                    : liveIdx === 2
                                                        ? 'bg-amber-600 text-white'
                                                        : 'bg-white/10 text-slate-300'
                                    )}>
                                        {r.isGhost ? '👻' : liveIdx + 1}
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => navigate(`/competitors/${r.competitorId}`)}
                                        className={clsx(
                                            'font-bold hover:text-cyan-300 transition-colors text-sm sm:text-base',
                                            r.isGhost ? 'text-fuchsia-200' : 'text-white'
                                        )}
                                    >
                                        {r.firstName}
                                    </button>
                                    {r.isGhost && r.ghostTag && (
                                        <span className="px-2 py-0.5 rounded-full text-[10px] font-black bg-fuchsia-500/20 border border-fuchsia-400/40 text-fuchsia-200">
                                            Fantôme · {r.ghostTag}
                                        </span>
                                    )}
                                    <span className={clsx(
                                        'px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider',
                                        r.finished
                                            ? 'bg-emerald-500/20 text-emerald-300'
                                            : r.isPenalized
                                                ? 'bg-rose-500/25 text-rose-300 border border-rose-500/40 animate-pulse'
                                                : r.isShooting
                                                    ? 'bg-amber-500/20 text-amber-300 animate-pulse'
                                                    : 'bg-blue-500/15 text-blue-300'
                                    )}>
                                        {r.phaseLabel}
                                    </span>
                                </div>

                                {/* Live 5-Targets Display when shooting/penalized, or cumulative errors */}
                                <div className="flex items-center gap-3">
                                    {(r.isShooting || r.isPenalized) ? (
                                        <div className="flex items-center gap-1 px-2.5 py-1 rounded-xl bg-black/50 border border-white/10">
                                            <Target className={clsx('w-3.5 h-3.5 mr-1', r.isPenalized ? 'text-rose-400' : 'text-emerald-400')} />
                                            {[0, 1, 2, 3, 4].map(t => {
                                                const revealed = t < r.targetsRevealed;
                                                const isHit = t < activeHits;
                                                return (
                                                    <span
                                                        key={t}
                                                        className={clsx(
                                                            'w-3.5 h-3.5 rounded-full border transition-all duration-150',
                                                            !revealed
                                                                ? 'bg-slate-800 border-slate-600'
                                                                : isHit
                                                                    ? 'bg-white border-emerald-400 shadow-[0_0_8px_rgba(255,255,255,0.9)] scale-110'
                                                                    : 'bg-rose-600 border-rose-400'
                                                        )}
                                                    />
                                                );
                                            })}
                                        </div>
                                    ) : (
                                        <span className="text-xs font-mono text-slate-400">
                                            Fautes : <strong className={r.errorsSoFar === 0 ? 'text-emerald-400' : 'text-rose-400'}>{r.errorsSoFar}</strong>
                                        </span>
                                    )}

                                    <div className="font-mono text-xs font-bold min-w-[78px] text-right">
                                        {r.finished ? (
                                            liveIdx === 0 ? (
                                                <span className="text-yellow-300 inline-flex items-center gap-1">
                                                    <Trophy className="w-3.5 h-3.5" />
                                                    {formatClock(r.totalTime)}
                                                </span>
                                            ) : (
                                                <span className="text-slate-300">
                                                    +{((r.totalTime - winnerMs) / 1000).toFixed(1)}s
                                                </span>
                                            )
                                        ) : (
                                            <span className="text-cyan-300">{Math.round(r.progress)}%</span>
                                        )}
                                    </div>
                                </div>
                            </div>

                            {/* Track Progress Bar with Shooting Range Markers */}
                            <div className="relative h-3 rounded-full bg-slate-800/90 overflow-visible">
                                {/* Range markers */}
                                {shootPositions.map((pos, si) => (
                                    <div
                                        key={si}
                                        style={{ left: `${pos}%` }}
                                        title={`Pas de tir ${si + 1}`}
                                        className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-2.5 h-4 rounded-sm bg-slate-700 border border-white/25 z-10"
                                    />
                                ))}

                                {/* Filled Track */}
                                <div
                                    className={clsx(
                                        'h-full rounded-full transition-[width] duration-75',
                                        r.isGhost
                                            ? 'bg-gradient-to-r from-fuchsia-500/75 via-violet-400/75 to-cyan-300/75'
                                            : r.finished
                                                ? 'bg-gradient-to-r from-emerald-500 to-yellow-400'
                                                : r.isPenalized
                                                    ? 'bg-gradient-to-r from-rose-600 to-red-400'
                                                    : r.isShooting
                                                        ? 'bg-gradient-to-r from-amber-500 to-orange-400'
                                                        : 'bg-gradient-to-r from-blue-500 to-cyan-400'
                                    )}
                                    style={{ width: `${Math.min(100, Math.max(0, r.progress))}%` }}
                                />

                                {/* Skier Dot */}
                                <div
                                    style={{ left: `${Math.min(100, Math.max(0, r.progress))}%` }}
                                    className={clsx(
                                        'absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full border-2 border-slate-950 flex items-center justify-center text-[10px] shadow-lg z-20',
                                        r.isGhost
                                            ? 'bg-fuchsia-400 text-slate-950 shadow-[0_0_12px_rgba(232,121,249,0.85)]'
                                            : r.finished
                                                ? 'bg-yellow-400 text-slate-950'
                                                : r.isPenalized
                                                    ? 'bg-rose-500 text-white'
                                                    : r.isShooting
                                                        ? 'bg-amber-400 text-slate-950'
                                                        : 'bg-white text-slate-950'
                                    )}
                                >
                                    {r.isGhost ? '👻' : r.finished ? <Flag className="w-3 h-3" /> : r.isPenalized ? '⏱' : r.isShooting ? '🎯' : '⛷'}
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>
        </section>
    );
};
