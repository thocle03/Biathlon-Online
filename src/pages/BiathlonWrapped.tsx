import { useEffect, useMemo, useState } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { AnimatePresence, motion } from 'framer-motion';
import {
    Sparkles,
    ChevronLeft,
    ChevronRight,
    Play,
    Pause,
    Download,
    Copy,
    Check,
    Trophy,
    Snowflake,
    Target,
    Flame,
    Crown,
    Calendar,
    User,
    Globe,
} from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
// @ts-ignore
import confetti from 'canvas-confetti';
import { db } from '../db/db';
import { getFirstName } from '../utils/formatName';
import { computeAllGlobes } from '../utils/globes';
import { computeBibCarries } from '../utils/bibs';
import { computeCardsAndBadges } from '../utils/cardsAndBadges';

function formatMs(ms: number | null | undefined): string {
    if (!ms || !isFinite(ms) || ms <= 0) return '-';
    return new Date(ms).toISOString().slice(14, 21);
}

function getDuration(end: number | undefined, start: number): number | null {
    if (end === undefined) return null;
    const isEndTs = end > 1e12;
    const isStartTs = start > 1e12;
    const diff = isEndTs === isStartTs ? end - start : end;
    return diff > 0 ? diff : null;
}

interface WrappedData {
    scopeLabel: string;
    subjectName: string;
    isPersonal: boolean;
    totalEvents: number;
    totalRaces: number;
    totalShots: number;
    totalHits: number;
    globalAcc: number;
    proneAcc: number;
    standAcc: number;
    clean5Count: number;
    perfectRacesCount: number;
    sitesVisited: string[];
    favoriteSite: string;
    wins: number;
    podiums: number;
    yellowBibs: number;
    redBibs: number;
    grosGlobeWinner: string | null;
    championWins: number;
    championPodiums: number;
    fastestLapMs: number | null;
    fastestLapHolder: string;
    fastestLapEvent: string;
    fastestCleanShootMs: number | null;
    fastestCleanShootHolder: string;
    closestGapMs: number | null;
    closestMatchLabel: string;
    bestPerfLabel: string;
    cardOvr: number | null;
    cardTierLabel: string | null;
    cardArchetype: string | null;
    cardTopStats: { code: string; val: number }[];
    topRivalName: string | null;
    topRivalRecord: string | null;
    mvpName: string;
}

function roundRect(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
}

function downloadWrappedStoryPng(w: WrappedData) {
    const W = 1080;
    const H = 1920;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#090d24');
    bg.addColorStop(0.35, '#1e1b4b');
    bg.addColorStop(0.7, '#3b0764');
    bg.addColorStop(1, '#020617');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Glows
    const g1 = ctx.createRadialGradient(220, 320, 40, 220, 320, 520);
    g1.addColorStop(0, 'rgba(34,211,238,0.32)');
    g1.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g1;
    ctx.fillRect(0, 0, W, H);

    const g2 = ctx.createRadialGradient(860, 1450, 40, 860, 1450, 540);
    g2.addColorStop(0, 'rgba(244,114,182,0.30)');
    g2.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = g2;
    ctx.fillRect(0, 0, W, H);

    roundRect(ctx, 44, 44, W - 88, H - 88, 56);
    ctx.strokeStyle = 'rgba(165,243,252,0.35)';
    ctx.lineWidth = 4;
    ctx.stroke();

    // Header
    ctx.textAlign = 'center';
    ctx.fillStyle = '#67e8f9';
    ctx.font = '900 30px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`✨  BIATHLON WRAPPED  •  ${w.scopeLabel.toUpperCase()}`, W / 2, 150);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 84px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(w.subjectName.toUpperCase(), W / 2, 260);

    if (w.cardArchetype) {
        ctx.fillStyle = '#f0abfc';
        ctx.font = '800 34px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(w.cardArchetype, W / 2, 322);
    }

    // Hero KPI Grid (2x2)
    const kpis = w.isPersonal
        ? [
            { label: 'COURSES', val: String(w.totalRaces), color: '#67e8f9' },
            { label: 'VICTOIRES / POD.', val: `${w.wins}V · ${w.podiums}P`, color: '#fde047' },
            { label: 'PRÉCISION TIR', val: `${w.globalAcc.toFixed(1)}%`, color: '#34d399' },
            { label: 'NOTE OVR', val: w.cardOvr ? String(w.cardOvr) : '-', color: '#f0abfc' },
        ]
        : [
            { label: 'ÉVÉNEMENTS', val: String(w.totalEvents), color: '#67e8f9' },
            { label: 'BALLES TIRÉES', val: String(w.totalShots), color: '#fde047' },
            { label: 'RÉUSSITE TIR', val: `${w.globalAcc.toFixed(1)}%`, color: '#34d399' },
            { label: 'SANS-FAUTE', val: String(w.perfectRacesCount), color: '#f0abfc' },
        ];

    kpis.forEach((k, idx) => {
        const col = idx % 2;
        const row = Math.floor(idx / 2);
        const bx = 92 + col * 462;
        const by = 400 + row * 240;
        roundRect(ctx, bx, by, 434, 210, 34);
        ctx.fillStyle = 'rgba(15,23,42,0.72)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.14)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 24px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(k.label, bx + 217, by + 66);

        ctx.fillStyle = k.color;
        ctx.font = '900 68px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillText(k.val, bx + 217, by + 158);
    });

    // Highlights List
    const rows = [
        { emoji: '👑', title: w.isPersonal ? 'Dossards portés' : 'Roi de la Saison', val: w.isPersonal ? `${w.yellowBibs} Jaune · ${w.redBibs} Rouge` : `${w.mvpName} (${w.championWins}V · ${w.championPodiums}P)` },
        { emoji: '❄️', title: 'Tour le plus rapide', val: w.fastestLapMs ? `${formatMs(w.fastestLapMs)} (${w.fastestLapHolder})` : '-' },
        { emoji: '🎯', title: 'Couché / Debout', val: `${w.proneAcc.toFixed(0)}% C  •  ${w.standAcc.toFixed(0)}% D  •  ${w.clean5Count} × 5/5` },
        { emoji: '⚡', title: 'Gâchette d’Or (5/5)', val: w.fastestCleanShootMs ? `${(w.fastestCleanShootMs / 1000).toFixed(1)}s (${w.fastestCleanShootHolder})` : '-' },
        { emoji: '📍', title: 'Site favori', val: w.favoriteSite },
        { emoji: '🔥', title: w.isPersonal ? 'Plus belle perf' : 'Course la plus serrée', val: w.isPersonal ? w.bestPerfLabel : w.closestMatchLabel },
    ];

    rows.forEach((r, idx) => {
        const ry = 920 + idx * 136;
        roundRect(ctx, 92, ry, W - 184, 114, 28);
        ctx.fillStyle = 'rgba(255,255,255,0.06)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.10)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = '#94a3b8';
        ctx.font = '800 23px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(`${r.emoji}  ${r.title.toUpperCase()}`, 130, ry + 44);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 32px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(r.val.slice(0, 42), 130, ry + 90);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(165,243,252,0.75)';
    ctx.font = '900 26px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('BIATHLONPRO  •  WRAPPED EDITION', W / 2, H - 102);

    const link = document.createElement('a');
    link.download = `biathlon_wrapped_${w.scopeLabel.toLowerCase().replace(/\s+/g, '_')}_${w.subjectName.toLowerCase().replace(/[^a-z0-9]/gi, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

export const BiathlonWrapped = () => {
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const allEvents = useLiveQuery(() => db.events.toArray());
    const allRaces = useLiveQuery(() => db.races.toArray());

    const [selectedYear, setSelectedYear] = useState<'all' | number | null>(null);
    const [selectedAthleteId, setSelectedAthleteId] = useState<'circuit' | number>('circuit');
    const [slideIdx, setSlideIdx] = useState(0);
    const [autoPlay, setAutoPlay] = useState(false);
    const [copied, setCopied] = useState(false);

    const availableYears = useMemo(() => {
        if (!allEvents || !allRaces) return [];
        const completedEvIds = new Set(allRaces.filter(r => r.totalTime && r.totalTime > 0).map(r => r.eventId));
        const ys = new Set<number>();
        allEvents.forEach(e => {
            if (e.type !== 'relay' && e.id !== undefined && completedEvIds.has(e.id)) {
                ys.add(new Date(e.date).getFullYear());
            }
        });
        return Array.from(ys).sort((a, b) => b - a);
    }, [allEvents, allRaces]);

    const effectiveYear: 'all' | number = selectedYear ?? (availableYears[0] ?? 'all');

    const wrapped = useMemo<WrappedData | null>(() => {
        if (!competitors || !allEvents || !allRaces) return null;
        const compMap = new Map(competitors.map(c => [c.id!, c]));

        const scopedEvents = allEvents.filter(e => {
            if (e.type === 'relay') return false;
            if (effectiveYear !== 'all' && new Date(e.date).getFullYear() !== effectiveYear) return false;
            return true;
        });
        const evMap = new Map(scopedEvents.map(e => [e.id!, e]));
        const scopedRaces = allRaces.filter(r => evMap.has(r.eventId) && r.totalTime && r.totalTime > 0);

        if (scopedRaces.length === 0) return null;

        // Rank races per event
        const racesByEv = new Map<number, typeof scopedRaces>();
        scopedRaces.forEach(r => {
            const arr = racesByEv.get(r.eventId) || [];
            arr.push(r);
            racesByEv.set(r.eventId, arr);
        });
        const rankByRaceId = new Map<number, number>();
        let closestGapMs: number | null = null;
        let closestMatchLabel = 'Aucune arrivée serrée';

        racesByEv.forEach((evRaces, evId) => {
            evRaces.sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0));
            evRaces.forEach((r, i) => rankByRaceId.set(r.id!, i + 1));
            if (evRaces.length >= 2) {
                const gap = (evRaces[1].totalTime || 0) - (evRaces[0].totalTime || 0);
                if (closestGapMs === null || gap < closestGapMs) {
                    closestGapMs = gap;
                    const ev = evMap.get(evId)!;
                    const wName = getFirstName(compMap.get(evRaces[0].competitorId)?.name);
                    const sName = getFirstName(compMap.get(evRaces[1].competitorId)?.name);
                    closestMatchLabel = `${wName} devant ${sName} (+${(gap / 1000).toFixed(1)}s · ${ev.name})`;
                }
            }
        });

        const isPersonal = selectedAthleteId !== 'circuit';
        const targetRaces = isPersonal
            ? scopedRaces.filter(r => r.competitorId === selectedAthleteId)
            : scopedRaces;

        if (targetRaces.length === 0) return null;

        let totalShots = 0;
        let totalHits = 0;
        let pShots = 0;
        let pHits = 0;
        let sShots = 0;
        let sHits = 0;
        let clean5Count = 0;
        let perfectRacesCount = 0;
        let wins = 0;
        let podiums = 0;
        let fastestLapMs: number | null = null;
        let fastestLapHolder = '';
        let fastestLapEvent = '';
        let fastestCleanShootMs: number | null = null;
        let fastestCleanShootHolder = '';
        let bestPerfLabel = '-';
        let bestPersonalRank = 999;

        const siteCounts = new Map<string, number>();
        const winsByComp = new Map<number, number>();
        const podByComp = new Map<number, number>();

        scopedRaces.forEach(r => {
            const rk = rankByRaceId.get(r.id!) || 99;
            if (rk === 1) winsByComp.set(r.competitorId, (winsByComp.get(r.competitorId) || 0) + 1);
            if (rk <= 3) podByComp.set(r.competitorId, (podByComp.get(r.competitorId) || 0) + 1);
        });

        for (const r of targetRaces) {
            const ev = evMap.get(r.eventId)!;
            const loc = ev.location || 'Feucherolles';
            siteCounts.set(loc, (siteCounts.get(loc) || 0) + 1);

            const rk = rankByRaceId.get(r.id!) || 99;
            if (rk === 1) wins++;
            if (rk <= 3) podiums++;
            if (rk < bestPersonalRank) {
                bestPersonalRank = rk;
                bestPerfLabel = `#${rk} sur ${ev.name} (${formatMs(r.totalTime)})`;
            }

            const isIndiv = ev.type === 'individual';
            const stages = isIndiv
                ? [
                    { posture: 'p', err: r.shooting1?.errors || 0, s: r.splits?.lap1, e: r.splits?.shoot1 },
                    { posture: 'p', err: r.shooting2?.errors || 0, s: r.splits?.lap2, e: r.splits?.shoot2 },
                    { posture: 's', err: r.shooting3?.errors || 0, s: r.splits?.lap3, e: r.splits?.shoot3 },
                    { posture: 's', err: r.shooting4?.errors || 0, s: r.splits?.lap4, e: r.splits?.shoot4 },
                ]
                : [
                    { posture: 'p', err: r.shooting1?.errors || 0, s: r.splits?.lap1, e: r.splits?.shoot1 },
                    { posture: 's', err: r.shooting2?.errors || 0, s: r.splits?.lap2, e: r.splits?.shoot2 },
                ];

            let raceErr = 0;
            for (const st of stages) {
                const hits = Math.max(0, 5 - st.err);
                totalShots += 5;
                totalHits += hits;
                raceErr += st.err;
                if (st.posture === 'p') {
                    pShots += 5;
                    pHits += hits;
                } else {
                    sShots += 5;
                    sHits += hits;
                }
                if (st.err === 0) {
                    clean5Count++;
                    if (st.s !== undefined && st.e !== undefined && st.e > st.s) {
                        const dur = st.e - st.s;
                        if (dur >= 5000 && dur <= 120000 && (fastestCleanShootMs === null || dur < fastestCleanShootMs)) {
                            fastestCleanShootMs = dur;
                            fastestCleanShootHolder = getFirstName(compMap.get(r.competitorId)?.name);
                        }
                    }
                }
            }
            if (raceErr === 0) perfectRacesCount++;

            // Laps
            const sp = r.splits || {};
            const startVal = sp.start || 0;
            const totalDur = getDuration(sp.finish || r.totalTime, startVal) || r.totalTime || 0;
            const lapTimes: number[] = [];
            const l1 = getDuration(sp.lap1, startVal);
            if (l1 && l1 > 2000 && l1 < 600000) lapTimes.push(l1);
            if (sp.lap2 && sp.shoot1 && sp.lap2 > sp.shoot1) lapTimes.push(sp.lap2 - sp.shoot1);
            if (isIndiv) {
                if (sp.lap3 && sp.shoot2 && sp.lap3 > sp.shoot2) lapTimes.push(sp.lap3 - sp.shoot2);
                if (sp.lap4 && sp.shoot3 && sp.lap4 > sp.shoot3) lapTimes.push(sp.lap4 - sp.shoot3);
            }
            const lastSh = isIndiv ? sp.shoot4 : sp.shoot2;
            if (lastSh !== undefined) {
                const fin = sp.finish !== undefined && (sp.finish > 1e12) === (lastSh > 1e12)
                    ? sp.finish - lastSh
                    : lastSh < 1e12 && totalDur > lastSh
                        ? totalDur - lastSh
                        : null;
                if (fin && fin > 2000 && fin < 600000) lapTimes.push(fin);
            }
            for (const lt of lapTimes) {
                if (fastestLapMs === null || lt < fastestLapMs) {
                    fastestLapMs = lt;
                    fastestLapHolder = getFirstName(compMap.get(r.competitorId)?.name);
                    fastestLapEvent = ev.name;
                }
            }
        }

        // Globes, Bibs, and Seasonal Card
        const globes = computeAllGlobes(competitors, scopedEvents, scopedRaces);
        const bibData = computeBibCarries(scopedEvents, scopedRaces);
        const seasonalCards = computeCardsAndBadges(competitors, scopedEvents, scopedRaces, false);

        const topCard = isPersonal
            ? seasonalCards.find(c => c.id === selectedAthleteId) || null
            : seasonalCards[0] || null;

        const grosGlobe = globes.allGlobes.find(g => g.type === 'gros');
        const grosGlobeWinnerId = grosGlobe?.winners?.[0]?.id;
        const mvpId = grosGlobeWinnerId || topCard?.id || scopedRaces[0].competitorId;
        const mvpName = getFirstName(compMap.get(mvpId)?.name);

        const subjectBibs = isPersonal ? bibData.totalsByCompetitor.get(selectedAthleteId) : bibData.totalsByCompetitor.get(mvpId);

        // Rival calculation for personal mode
        let topRivalName: string | null = null;
        let topRivalRecord: string | null = null;
        if (isPersonal) {
            const rivalMap = new Map<number, { met: number; beat: number; lost: number }>();
            targetRaces.forEach(myR => {
                const evRaces = racesByEv.get(myR.eventId) || [];
                const myRk = rankByRaceId.get(myR.id!) || 99;
                evRaces.forEach(other => {
                    if (other.competitorId === selectedAthleteId) return;
                    const oRk = rankByRaceId.get(other.id!) || 99;
                    const entry = rivalMap.get(other.competitorId) || { met: 0, beat: 0, lost: 0 };
                    entry.met++;
                    if (myRk < oRk) entry.beat++;
                    else if (myRk > oRk) entry.lost++;
                    rivalMap.set(other.competitorId, entry);
                });
            });
            const topRival = Array.from(rivalMap.entries()).sort((a, b) => b[1].met - a[1].met)[0];
            if (topRival) {
                topRivalName = getFirstName(compMap.get(topRival[0])?.name);
                topRivalRecord = `${topRival[1].beat}V - ${topRival[1].lost}D (${topRival[1].met} courses ensemble)`;
            }
        }

        const sitesVisited = Array.from(siteCounts.keys());
        const favoriteSite = Array.from(siteCounts.entries()).sort((a, b) => b[1] - a[1])[0]?.[0] || 'Feucherolles';

        const cardTopStats = topCard
            ? (Object.entries(topCard.stats) as [string, number][])
                .sort((a, b) => b[1] - a[1])
                .slice(0, 3)
                .map(([code, val]) => ({ code, val }))
            : [];

        return {
            scopeLabel: effectiveYear === 'all' ? 'Carrière Globale' : `Saison ${effectiveYear}`,
            subjectName: isPersonal ? getFirstName(compMap.get(selectedAthleteId)?.name) : 'Circuit BiathlonPro',
            isPersonal,
            totalEvents: new Set(targetRaces.map(r => r.eventId)).size,
            totalRaces: targetRaces.length,
            totalShots,
            totalHits,
            globalAcc: totalShots > 0 ? (totalHits / totalShots) * 100 : 0,
            proneAcc: pShots > 0 ? (pHits / pShots) * 100 : 0,
            standAcc: sShots > 0 ? (sHits / sShots) * 100 : 0,
            clean5Count,
            perfectRacesCount,
            sitesVisited,
            favoriteSite,
            wins,
            podiums,
            yellowBibs: subjectBibs?.yellowBibRaces || 0,
            redBibs: subjectBibs?.totalRedBibRaces || 0,
            grosGlobeWinner: grosGlobeWinnerId ? getFirstName(compMap.get(grosGlobeWinnerId)?.name) : null,
            championWins: winsByComp.get(mvpId) || 0,
            championPodiums: podByComp.get(mvpId) || 0,
            fastestLapMs,
            fastestLapHolder,
            fastestLapEvent,
            fastestCleanShootMs,
            fastestCleanShootHolder,
            closestGapMs,
            closestMatchLabel,
            bestPerfLabel,
            cardOvr: topCard?.ovr ?? null,
            cardTierLabel: topCard?.tierLabel ?? null,
            cardArchetype: topCard ? `${topCard.archetypeEmoji} ${topCard.archetype}` : null,
            cardTopStats,
            topRivalName,
            topRivalRecord,
            mvpName,
        };
    }, [competitors, allEvents, allRaces, effectiveYear, selectedAthleteId]);

    const TOTAL_SLIDES = 7;

    useEffect(() => {
        setSlideIdx(0);
    }, [effectiveYear, selectedAthleteId]);

    useEffect(() => {
        if (!autoPlay) return;
        const timer = window.setInterval(() => {
            setSlideIdx(prev => (prev + 1 >= TOTAL_SLIDES ? 0 : prev + 1));
        }, 5500);
        return () => window.clearInterval(timer);
    }, [autoPlay]);

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'ArrowRight') setSlideIdx(i => Math.min(TOTAL_SLIDES - 1, i + 1));
            if (e.key === 'ArrowLeft') setSlideIdx(i => Math.max(0, i - 1));
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, []);

    useEffect(() => {
        if (slideIdx === TOTAL_SLIDES - 1 && wrapped) {
            confetti({ particleCount: 70, spread: 75, origin: { y: 0.65 } });
        }
    }, [slideIdx, wrapped]);

    const activeAthletesInScope = useMemo(() => {
        if (!competitors || !allEvents || !allRaces) return [];
        const evIds = new Set(
            allEvents
                .filter(e => e.type !== 'relay' && (effectiveYear === 'all' || new Date(e.date).getFullYear() === effectiveYear))
                .map(e => e.id!)
        );
        const ids = new Set(allRaces.filter(r => evIds.has(r.eventId) && r.totalTime && r.totalTime > 0).map(r => r.competitorId));
        return competitors
            .filter(c => c.id !== undefined && ids.has(c.id))
            .map(c => ({ id: c.id!, firstName: getFirstName(c.name) }))
            .sort((a, b) => a.firstName.localeCompare(b.firstName));
    }, [competitors, allEvents, allRaces, effectiveYear]);

    const handleCopyWhatsApp = async () => {
        if (!wrapped) return;
        const lines = [
            `✨ *BIATHLON WRAPPED — ${wrapped.scopeLabel.toUpperCase()}*`,
            `👤 *${wrapped.subjectName}* ${wrapped.cardArchetype ? `(${wrapped.cardArchetype})` : ''}`,
            ``,
            `🏁 ${wrapped.totalEvents} événements · ${wrapped.totalRaces} courses`,
            wrapped.isPersonal
                ? `🏆 ${wrapped.wins} victoires · ${wrapped.podiums} podiums · OVR ${wrapped.cardOvr ?? '-'}`
                : `👑 Roi de la saison : ${wrapped.mvpName} (${wrapped.championWins}V · ${wrapped.championPodiums}P)`,
            `🎯 Tir : ${wrapped.globalAcc.toFixed(1)}% (${wrapped.proneAcc.toFixed(0)}% C / ${wrapped.standAcc.toFixed(0)}% D) · ${wrapped.clean5Count} × 5/5 · ${wrapped.perfectRacesCount} sans-faute`,
            wrapped.fastestLapMs ? `❄️ Meilleur tour : ${formatMs(wrapped.fastestLapMs)} (${wrapped.fastestLapHolder})` : '',
            wrapped.fastestCleanShootMs ? `⚡ Gâchette d'Or 5/5 : ${(wrapped.fastestCleanShootMs / 1000).toFixed(1)}s (${wrapped.fastestCleanShootHolder})` : '',
            `📍 Site favori : ${wrapped.favoriteSite}`,
        ].filter(Boolean);

        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            setCopied(true);
            toast.success('Bilan Wrapped copié pour WhatsApp !');
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Impossible de copier');
        }
    };

    const SLIDE_THEMES = [
        'from-indigo-950 via-violet-950 to-slate-950 border-violet-400/40',
        'from-amber-950 via-yellow-950/80 to-slate-950 border-yellow-400/45',
        'from-cyan-950 via-sky-950 to-slate-950 border-cyan-400/45',
        'from-emerald-950 via-teal-950 to-slate-950 border-emerald-400/45',
        'from-fuchsia-950 via-purple-950 to-slate-950 border-fuchsia-400/45',
        'from-rose-950 via-orange-950/80 to-slate-950 border-orange-400/45',
        'from-sky-950 via-indigo-950 to-fuchsia-950 border-cyan-300/50',
    ];

    if (!competitors || !allEvents || !allRaces) return null;

    return (
        <div className="space-y-6 pb-12 max-w-5xl mx-auto">
            {/* TOP CONTROLS */}
            <div className="glass-panel rounded-3xl p-4 sm:p-5 border border-fuchsia-500/25 bg-slate-900/80 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex items-center gap-3">
                    <div className="w-11 h-11 rounded-2xl bg-gradient-to-br from-fuchsia-500 via-violet-500 to-cyan-400 flex items-center justify-center shadow-lg shadow-fuchsia-500/25">
                        <Sparkles className="w-6 h-6 text-white" />
                    </div>
                    <div>
                        <h1 className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-fuchsia-300 via-white to-cyan-300">
                            Biathlon Wrapped
                        </h1>
                        <p className="text-xs text-slate-400">
                            Rétrospective animée façon Spotify Wrapped · partageable en Story PNG ou WhatsApp
                        </p>
                    </div>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                    <div className="inline-flex items-center gap-1.5 bg-slate-950/80 px-3 py-1.5 rounded-xl border border-white/10 text-xs">
                        <Calendar className="w-3.5 h-3.5 text-cyan-400" />
                        <select
                            value={String(effectiveYear)}
                            onChange={(e) => setSelectedYear(e.target.value === 'all' ? 'all' : Number(e.target.value))}
                            className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
                        >
                            {availableYears.map(yr => (
                                <option key={yr} value={yr} className="bg-slate-900">Saison {yr}</option>
                            ))}
                            <option value="all" className="bg-slate-900">Carrière Globale</option>
                        </select>
                    </div>

                    <div className="inline-flex items-center gap-1.5 bg-slate-950/80 px-3 py-1.5 rounded-xl border border-white/10 text-xs">
                        {selectedAthleteId === 'circuit' ? <Globe className="w-3.5 h-3.5 text-fuchsia-400" /> : <User className="w-3.5 h-3.5 text-amber-400" />}
                        <select
                            value={String(selectedAthleteId)}
                            onChange={(e) => setSelectedAthleteId(e.target.value === 'circuit' ? 'circuit' : Number(e.target.value))}
                            className="bg-transparent text-white font-bold focus:outline-none cursor-pointer"
                        >
                            <option value="circuit" className="bg-slate-900">🌍 Circuit Global</option>
                            {activeAthletesInScope.map(a => (
                                <option key={a.id} value={a.id} className="bg-slate-900">👤 Wrapped de {a.firstName}</option>
                            ))}
                        </select>
                    </div>

                    <button
                        type="button"
                        onClick={() => setAutoPlay(v => !v)}
                        className={clsx(
                            'px-3 py-1.5 rounded-xl text-xs font-black border inline-flex items-center gap-1.5 transition-all cursor-pointer',
                            autoPlay
                                ? 'bg-fuchsia-500 text-white border-fuchsia-300'
                                : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                        )}
                    >
                        {autoPlay ? <Pause className="w-3.5 h-3.5" /> : <Play className="w-3.5 h-3.5" />}
                        <span>{autoPlay ? 'Auto ON' : 'Lecture Auto'}</span>
                    </button>
                </div>
            </div>

            {!wrapped ? (
                <div className="glass-panel rounded-3xl p-12 text-center text-slate-400">
                    Aucune course terminée trouvée pour cette sélection.
                </div>
            ) : (
                <div className={clsx(
                    'relative overflow-hidden rounded-[2.2rem] border-2 bg-gradient-to-br p-6 sm:p-10 shadow-2xl min-h-[540px] flex flex-col justify-between transition-colors duration-500',
                    SLIDE_THEMES[slideIdx]
                )}>
                    {/* Ambient Glow Orbs */}
                    <div className="pointer-events-none absolute -top-24 -right-24 w-80 h-80 rounded-full bg-fuchsia-500/20 blur-3xl" />
                    <div className="pointer-events-none absolute -bottom-28 -left-24 w-80 h-80 rounded-full bg-cyan-400/20 blur-3xl" />

                    {/* Story Progress Segments */}
                    <div className="relative z-10 flex items-center gap-2 mb-6">
                        {Array.from({ length: TOTAL_SLIDES }).map((_, idx) => (
                            <button
                                key={idx}
                                type="button"
                                onClick={() => setSlideIdx(idx)}
                                aria-label={`Slide ${idx + 1}`}
                                className="flex-1 h-1.5 rounded-full bg-white/15 overflow-hidden cursor-pointer"
                            >
                                <div
                                    className={clsx(
                                        'h-full rounded-full transition-all duration-300',
                                        idx <= slideIdx ? 'bg-white w-full' : 'w-0'
                                    )}
                                />
                            </button>
                        ))}
                    </div>

                    {/* Animated Slide Body */}
                    <div className="relative z-10 flex-1 flex items-center justify-center py-4">
                        <AnimatePresence mode="wait">
                            <motion.div
                                key={`${slideIdx}-${effectiveYear}-${selectedAthleteId}`}
                                initial={{ opacity: 0, y: 24, scale: 0.96 }}
                                animate={{ opacity: 1, y: 0, scale: 1 }}
                                exit={{ opacity: 0, y: -20, scale: 0.96 }}
                                transition={{ duration: 0.35 }}
                                className="w-full text-center space-y-6"
                            >
                                {/* SLIDE 0: INTRO */}
                                {slideIdx === 0 && (
                                    <>
                                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-white/10 border border-white/20 text-xs font-black uppercase tracking-widest text-cyan-200">
                                            <Sparkles className="w-3.5 h-3.5" />
                                            <span>{wrapped.scopeLabel}</span>
                                        </div>
                                        <h2 className="text-4xl sm:text-6xl font-black tracking-tight text-white">
                                            {wrapped.isPersonal ? `Ton année, ${wrapped.subjectName} !` : `L'année BiathlonPro !`}
                                        </h2>
                                        <p className="text-slate-300 text-base sm:text-lg max-w-xl mx-auto">
                                            Prêt à revivre les chronos, les tirs clutch et les records qui ont marqué {wrapped.scopeLabel.toLowerCase()} ?
                                        </p>
                                        <div className="grid grid-cols-3 gap-4 max-w-2xl mx-auto pt-4">
                                            <div className="p-4 rounded-2xl bg-black/35 border border-white/10">
                                                <div className="text-3xl sm:text-4xl font-black font-mono text-cyan-300">{wrapped.totalEvents}</div>
                                                <div className="text-xs text-slate-400 font-bold mt-1">Événements</div>
                                            </div>
                                            <div className="p-4 rounded-2xl bg-black/35 border border-white/10">
                                                <div className="text-3xl sm:text-4xl font-black font-mono text-fuchsia-300">{wrapped.totalShots}</div>
                                                <div className="text-xs text-slate-400 font-bold mt-1">Balles tirées</div>
                                            </div>
                                            <div className="p-4 rounded-2xl bg-black/35 border border-white/10">
                                                <div className="text-3xl sm:text-4xl font-black font-mono text-amber-300">{wrapped.sitesVisited.length}</div>
                                                <div className="text-xs text-slate-400 font-bold mt-1">Sites visités</div>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* SLIDE 1: THRONE / PALMARÈS */}
                                {slideIdx === 1 && (
                                    <>
                                        <Crown className="w-16 h-16 text-yellow-400 mx-auto drop-shadow-[0_0_20px_rgba(250,204,21,0.6)]" />
                                        <div className="text-xs font-black uppercase tracking-[0.25em] text-yellow-300">
                                            {wrapped.isPersonal ? 'TON PALMARÈS DE LA SAISON' : 'LE ROI DE LA SAISON'}
                                        </div>
                                        <h2 className="text-4xl sm:text-6xl font-black text-white">
                                            {wrapped.isPersonal ? `${wrapped.wins} victoire${wrapped.wins > 1 ? 's' : ''}` : wrapped.mvpName}
                                        </h2>
                                        <div className="flex flex-wrap items-center justify-center gap-4 pt-2">
                                            <div className="px-6 py-4 rounded-2xl bg-black/35 border border-yellow-400/30">
                                                <div className="text-3xl font-black font-mono text-yellow-300">
                                                    {wrapped.isPersonal ? wrapped.podiums : wrapped.championPodiums}
                                                </div>
                                                <div className="text-xs text-slate-300 font-bold">Podiums</div>
                                            </div>
                                            <div className="px-6 py-4 rounded-2xl bg-black/35 border border-yellow-400/30">
                                                <div className="text-3xl font-black font-mono text-amber-300">
                                                    {wrapped.yellowBibs}
                                                </div>
                                                <div className="text-xs text-slate-300 font-bold">Dossards Jaunes</div>
                                            </div>
                                            <div className="px-6 py-4 rounded-2xl bg-black/35 border border-rose-400/30">
                                                <div className="text-3xl font-black font-mono text-rose-300">
                                                    {wrapped.redBibs}
                                                </div>
                                                <div className="text-xs text-slate-300 font-bold">Dossards Rouges</div>
                                            </div>
                                        </div>
                                    </>
                                )}

                                {/* SLIDE 2: ON THE SKIS */}
                                {slideIdx === 2 && (
                                    <>
                                        <Snowflake className="w-16 h-16 text-cyan-300 mx-auto drop-shadow-[0_0_20px_rgba(34,211,238,0.6)]" />
                                        <div className="text-xs font-black uppercase tracking-[0.25em] text-cyan-300">
                                            VITESSE PURE SUR LES SKIS
                                        </div>
                                        <h2 className="text-5xl sm:text-7xl font-black font-mono text-white">
                                            {formatMs(wrapped.fastestLapMs)}
                                        </h2>
                                        <p className="text-lg text-cyan-100 font-bold">
                                            {wrapped.fastestLapMs
                                                ? `Tour le plus rapide signé ${wrapped.fastestLapHolder} sur ${wrapped.fastestLapEvent}`
                                                : 'Aucun tour chronométré sur cette période'}
                                        </p>
                                        <div className="inline-flex items-center gap-2 px-5 py-2.5 rounded-2xl bg-black/40 border border-cyan-400/30 text-sm text-slate-200 font-bold">
                                            <span>📍 Terrain fétiche :</span>
                                            <span className="text-cyan-300">{wrapped.favoriteSite}</span>
                                        </div>
                                    </>
                                )}

                                {/* SLIDE 3: SHOOTING RANGE */}
                                {slideIdx === 3 && (
                                    <>
                                        <Target className="w-16 h-16 text-emerald-400 mx-auto drop-shadow-[0_0_20px_rgba(52,211,153,0.6)]" />
                                        <div className="text-xs font-black uppercase tracking-[0.25em] text-emerald-300">
                                            SANG-FROID SUR LE TAPIS
                                        </div>
                                        <h2 className="text-5xl sm:text-7xl font-black font-mono text-white">
                                            {wrapped.globalAcc.toFixed(1)}%
                                        </h2>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto">
                                            <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10">
                                                <div className="text-2xl font-black font-mono text-emerald-300">{wrapped.proneAcc.toFixed(0)}%</div>
                                                <div className="text-[11px] text-slate-400 font-bold">Couché</div>
                                            </div>
                                            <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10">
                                                <div className="text-2xl font-black font-mono text-amber-300">{wrapped.standAcc.toFixed(0)}%</div>
                                                <div className="text-[11px] text-slate-400 font-bold">Debout</div>
                                            </div>
                                            <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10">
                                                <div className="text-2xl font-black font-mono text-cyan-300">{wrapped.clean5Count}</div>
                                                <div className="text-[11px] text-slate-400 font-bold">Passages 5/5</div>
                                            </div>
                                            <div className="p-3.5 rounded-2xl bg-black/35 border border-white/10">
                                                <div className="text-2xl font-black font-mono text-yellow-300">{wrapped.perfectRacesCount}</div>
                                                <div className="text-[11px] text-slate-400 font-bold">Sans-Faute</div>
                                            </div>
                                        </div>
                                        {wrapped.fastestCleanShootMs && (
                                            <div className="text-sm text-emerald-200 font-bold">
                                                ⚡ Gâchette d&apos;Or 5/5 : <strong className="font-mono text-white">{(wrapped.fastestCleanShootMs / 1000).toFixed(1)}s</strong> ({wrapped.fastestCleanShootHolder})
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* SLIDE 4: COLLECTOR CARD & ARCHETYPE */}
                                {slideIdx === 4 && (
                                    <>
                                        <div className="text-xs font-black uppercase tracking-[0.25em] text-fuchsia-300">
                                            {wrapped.isPersonal ? 'TON PROFIL DE LA SAISON' : 'CARTE MVP DE LA SAISON'}
                                        </div>
                                        <div className="inline-flex flex-col items-center p-6 rounded-3xl bg-black/40 border-2 border-fuchsia-400/50 shadow-2xl min-w-[260px]">
                                            <div className="text-6xl font-black font-mono bg-clip-text text-transparent bg-gradient-to-br from-white via-cyan-200 to-fuchsia-300">
                                                {wrapped.cardOvr ?? '--'}
                                            </div>
                                            <div className="text-xs font-black uppercase tracking-widest text-fuchsia-200 mt-1">
                                                OVR · {wrapped.cardTierLabel || 'BIATHLÈTE'}
                                            </div>
                                            <div className="text-xl font-black text-white mt-3">
                                                {wrapped.cardArchetype || wrapped.subjectName}
                                            </div>
                                        </div>
                                        {wrapped.cardTopStats.length > 0 && (
                                            <div className="flex items-center justify-center gap-3 pt-1">
                                                {wrapped.cardTopStats.map(st => (
                                                    <div key={st.code} className="px-4 py-2 rounded-xl bg-white/10 border border-white/15 font-mono">
                                                        <span className="text-xl font-black text-cyan-200 mr-1.5">{st.val}</span>
                                                        <span className="text-xs font-bold text-slate-300">{st.code}</span>
                                                    </div>
                                                ))}
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* SLIDE 5: MOMENTS FORTS / RIVAL */}
                                {slideIdx === 5 && (
                                    <>
                                        <Flame className="w-16 h-16 text-orange-400 mx-auto drop-shadow-[0_0_20px_rgba(251,146,60,0.6)]" />
                                        <div className="text-xs font-black uppercase tracking-[0.25em] text-orange-300">
                                            ADRÉNALINE &amp; MOMENTS FORTS
                                        </div>
                                        <h2 className="text-3xl sm:text-4xl font-black text-white max-w-2xl mx-auto leading-tight">
                                            {wrapped.isPersonal ? wrapped.bestPerfLabel : wrapped.closestMatchLabel}
                                        </h2>
                                        {wrapped.isPersonal && wrapped.topRivalName && (
                                            <div className="p-4 rounded-2xl bg-black/35 border border-orange-400/30 max-w-md mx-auto">
                                                <div className="text-xs uppercase font-black text-orange-300 mb-1">
                                                    ⚔️ Ton rival n°1 de la période
                                                </div>
                                                <div className="text-xl font-black text-white">{wrapped.topRivalName}</div>
                                                <div className="text-xs font-mono text-slate-300 mt-0.5">{wrapped.topRivalRecord}</div>
                                            </div>
                                        )}
                                    </>
                                )}

                                {/* SLIDE 6: FINAL SHAREABLE SUMMARY */}
                                {slideIdx === 6 && (
                                    <>
                                        <Trophy className="w-14 h-14 text-yellow-400 mx-auto" />
                                        <div className="text-xs font-black uppercase tracking-[0.25em] text-cyan-300">
                                            RÉCAPITULATIF WRAPPED · {wrapped.scopeLabel}
                                        </div>
                                        <h2 className="text-3xl sm:text-5xl font-black text-white">
                                            {wrapped.subjectName}
                                        </h2>
                                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 max-w-2xl mx-auto text-left">
                                            <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                                                <div className="text-[10px] text-slate-400 font-bold uppercase">Courses</div>
                                                <div className="text-xl font-black font-mono text-white">{wrapped.totalRaces}</div>
                                            </div>
                                            <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                                                <div className="text-[10px] text-slate-400 font-bold uppercase">Tir Global</div>
                                                <div className="text-xl font-black font-mono text-emerald-300">{wrapped.globalAcc.toFixed(1)}%</div>
                                            </div>
                                            <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                                                <div className="text-[10px] text-slate-400 font-bold uppercase">Meilleur Tour</div>
                                                <div className="text-xl font-black font-mono text-cyan-300">{formatMs(wrapped.fastestLapMs)}</div>
                                            </div>
                                            <div className="p-3.5 rounded-2xl bg-black/40 border border-white/10">
                                                <div className="text-[10px] text-slate-400 font-bold uppercase">Note OVR</div>
                                                <div className="text-xl font-black font-mono text-fuchsia-300">{wrapped.cardOvr ?? '-'}</div>
                                            </div>
                                        </div>
                                        <div className="flex flex-wrap items-center justify-center gap-3 pt-3">
                                            <button
                                                type="button"
                                                onClick={() => {
                                                    downloadWrappedStoryPng(wrapped);
                                                    toast.success('Story Wrapped PNG téléchargée !');
                                                }}
                                                className="px-6 py-3 rounded-2xl bg-gradient-to-r from-cyan-400 via-fuchsia-400 to-amber-300 text-slate-950 font-black text-sm shadow-xl flex items-center gap-2 hover:scale-105 transition-transform cursor-pointer"
                                            >
                                                <Download className="w-4 h-4" />
                                                <span>Télécharger la Story PNG (9:16)</span>
                                            </button>
                                            <button
                                                type="button"
                                                onClick={handleCopyWhatsApp}
                                                className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/20 text-white font-bold text-sm flex items-center gap-2 transition-colors cursor-pointer"
                                            >
                                                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-cyan-300" />}
                                                <span>{copied ? 'Copié !' : 'Copier pour WhatsApp'}</span>
                                            </button>
                                        </div>
                                    </>
                                )}
                            </motion.div>
                        </AnimatePresence>
                    </div>

                    {/* Bottom Prev / Next Controls */}
                    <div className="relative z-10 flex items-center justify-between pt-4 border-t border-white/10">
                        <button
                            type="button"
                            onClick={() => setSlideIdx(i => Math.max(0, i - 1))}
                            disabled={slideIdx === 0}
                            className="px-4 py-2 rounded-xl bg-white/10 hover:bg-white/20 disabled:opacity-30 text-white font-bold text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <ChevronLeft className="w-4 h-4" />
                            <span>Précédent</span>
                        </button>

                        <span className="font-mono text-xs font-bold text-slate-300">
                            {slideIdx + 1} / {TOTAL_SLIDES}
                        </span>

                        <button
                            type="button"
                            onClick={() => setSlideIdx(i => (i + 1 >= TOTAL_SLIDES ? 0 : i + 1))}
                            className="px-4 py-2 rounded-xl bg-white text-slate-950 hover:bg-cyan-200 font-black text-xs inline-flex items-center gap-1.5 cursor-pointer"
                        >
                            <span>{slideIdx === TOTAL_SLIDES - 1 ? 'Recommencer' : 'Suivant'}</span>
                            <ChevronRight className="w-4 h-4" />
                        </button>
                    </div>
                </div>
            )}
        </div>
    );
};
