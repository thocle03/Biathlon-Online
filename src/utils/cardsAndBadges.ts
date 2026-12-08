import type { Competitor, BiathlonEvent, Race } from '../db/db';
import { getFirstName } from './formatName';
import { computeAllGlobes } from './globes';
import { computeBibCarries } from './bibs';
import { computeDataSignature, getCachedAiAnalysis } from './aiEngine';

export type CardTier = 'legend' | 'gold' | 'silver' | 'bronze';

export interface BadgeDefinition {
    id: string;
    title: string;
    emoji: string;
    description: string;
    rarity: 'commun' | 'rare' | 'epique' | 'legendaire';
    category: 'tir' | 'ski' | 'palmares' | 'special';
}

export interface UnlockedBadge extends BadgeDefinition {
    detail?: string;
}

export interface AthleteCardData {
    id: number;
    name: string;
    firstName: string;
    tier: CardTier;
    tierLabel: string;
    ovr: number;
    stats: {
        SKI: number; // Temps de Ski Pur (somme des tours hors tir & classements ski)
        VIT: number; // Vitesse (pointe sur les meilleurs tours & records, hors pires courses)
        PAL: number; // Palmarès (Globes, victoires, podiums, dossards jaunes)
        COU: number; // Précision Tir Couché
        DEB: number; // Précision Tir Debout
        TIR: number; // Rapidité au Pas de Tir
    };
    races: number;
    wins: number;
    podiums: number;
    grosGlobes: number;
    petitsGlobes: number;
    yellowBibs: number;
    redBibs: number;
    shootingPct: number;
    archetype: string;
    archetypeEmoji: string;
    badges: UnlockedBadge[];
}

export const CARD_STAT_DESCRIPTIONS: Record<keyof AthleteCardData['stats'], { name: string; desc: string }> = {
    SKI: { name: 'Temps de Ski', desc: 'Temps total sur les skis (hors tir/pénalités) et classements ski' },
    VIT: { name: 'Vitesse', desc: 'Pointe sur les meilleurs tours & records (hors pires courses)' },
    PAL: { name: 'Palmarès', desc: 'Gros & Petits Globes, victoires, podiums, dossards' },
    COU: { name: 'Tir Couché', desc: 'Précision réelle au tir couché' },
    DEB: { name: 'Tir Debout', desc: 'Précision réelle au tir debout' },
    TIR: { name: 'Rapidité Tir', desc: 'Vitesse d\'exécution et efficacité au pas de tir' },
};

export const ALL_BADGES: BadgeDefinition[] = [
    { id: 'first_win', title: 'Première Victoire', emoji: '🥇', description: 'Remporter au moins une course officielle', rarity: 'commun', category: 'palmares' },
    { id: 'veteran', title: 'Vétéran du Circuit', emoji: '⛷️', description: 'Disputer au moins 10 courses officielles', rarity: 'commun', category: 'special' },
    { id: 'globetrotter', title: 'Globe-Trotter', emoji: '🌍', description: 'Courir sur au moins 3 sites différents', rarity: 'rare', category: 'special' },
    { id: 'sniper_clean', title: 'Sniper Absolu', emoji: '🎯', description: 'Réaliser un sans-faute (10/10 ou 20/20)', rarity: 'rare', category: 'tir' },
    { id: 'sniper_gold', title: 'Sniper d\'Or', emoji: '💎', description: 'Réaliser au moins 3 sans-faute en carrière', rarity: 'epique', category: 'tir' },
    { id: 'centurion', title: 'Centurion des Cibles', emoji: '🔫', description: 'Blanchir au moins 100 cibles en carrière', rarity: 'rare', category: 'tir' },
    { id: 'clutch_last_shoot', title: 'Nerfs d\'Acier', emoji: '🧊', description: 'Réussir 5/5 au dernier tir dans une course gagnée', rarity: 'epique', category: 'tir' },
    { id: 'ski_rocket', title: 'Fusée sur Skis', emoji: '🚀', description: 'Signer le meilleur temps ski sur au moins 3 courses', rarity: 'epique', category: 'ski' },
    { id: 'fastest_lap', title: 'Éclair en Piste', emoji: '⚡', description: 'Signer le tour le plus rapide d\'un événement', rarity: 'rare', category: 'ski' },
    { id: 'finisher', title: 'Roi du Dernier Tour', emoji: '🔥', description: 'Signer le meilleur dernier tour d\'un événement', rarity: 'rare', category: 'ski' },
    { id: 'photo_finish', title: 'Chasseur de Photo-Finish', emoji: '📸', description: 'Gagner une course avec moins de 2 secondes d\'avance', rarity: 'epique', category: 'special' },
    { id: 'blowout', title: 'Domination Totale', emoji: '💥', description: 'Gagner une course avec plus de 15 secondes d\'avance', rarity: 'rare', category: 'palmares' },
    { id: 'podium_streak', title: 'M. Régularité', emoji: '📈', description: 'Enchaîner au moins 3 podiums consécutifs', rarity: 'epique', category: 'palmares' },
    { id: 'nemesis', title: 'Bête Noire', emoji: '😈', description: 'Invaincu face à un rival sur au moins 4 duels directs', rarity: 'epique', category: 'special' },
    { id: 'yellow_carrier', title: 'Porteur du Jaune', emoji: '🟡', description: 'Prendre le départ avec le Dossard Jaune de n°1 mondial', rarity: 'rare', category: 'palmares' },
    { id: 'crystal_legend', title: 'Légende de Cristal', emoji: '👑', description: 'Remporter au moins un Gros Globe de Cristal', rarity: 'legendaire', category: 'palmares' },
];

const clamp = (v: number, min: number, max: number) => Math.max(min, Math.min(max, Math.round(v)));

function median(arr: number[]): number {
    if (arr.length === 0) return 0;
    const s = [...arr].sort((a, b) => a - b);
    const m = Math.floor(s.length / 2);
    return s.length % 2 ? s[m] : (s[m - 1] + s[m]) / 2;
}

function extractDetailedSplits(race: Race, event: BiathlonEvent) {
    const s = race.splits;
    if (!s || event.type === 'relay') {
        return {
            laps: [] as number[],
            skiTime: null as number | null,
            trueCleanShootsSec: [] as number[],
            estCleanShootsSec: [] as number[],
            rawShootsSec: [] as number[],
        };
    }

    const isInd = event.type === 'individual';
    const classicInd = isInd && !(event as BiathlonEvent & { usePenaltyLoops?: boolean }).usePenaltyLoops;
    const expected = isInd ? 5 : 3;
    const startVal = s.start || 0;
    const finishVal = s.finish || race.totalTime || 0;
    const totalDur = s.finish !== undefined && (s.finish > 1e12) === (startVal > 1e12)
        ? s.finish - startVal
        : (race.totalTime || finishVal);

    const vLap = (x: number | null) => (x !== null && x > 10000 && x < 3600000 ? x : null);
    const vSh = (a?: number, b?: number) => (a !== undefined && b !== undefined && b > a && b - a > 3000 && b - a < 600000 ? b - a : null);

    const rawLaps: (number | null)[] = [];
    const shoots: (number | null)[] = [];
    const errs: number[] = [race.shooting1?.errors || 0, race.shooting2?.errors || 0];

    rawLaps.push(vLap(s.lap1 !== undefined && s.lap1 > startVal ? s.lap1 - startVal : null));
    shoots.push(vSh(s.lap1, s.shoot1));

    rawLaps.push(vLap(s.lap2 !== undefined && s.shoot1 !== undefined && s.lap2 > s.shoot1 ? s.lap2 - s.shoot1 : null));
    shoots.push(vSh(s.lap2, s.shoot2));

    let lastShoot = s.shoot2;
    if (isInd) {
        rawLaps.push(vLap(s.lap3 !== undefined && s.shoot2 !== undefined && s.lap3 > s.shoot2 ? s.lap3 - s.shoot2 : null));
        shoots.push(vSh(s.lap3, s.shoot3));
        errs.push(race.shooting3?.errors || 0);

        rawLaps.push(vLap(s.lap4 !== undefined && s.shoot3 !== undefined && s.lap4 > s.shoot3 ? s.lap4 - s.shoot3 : null));
        shoots.push(vSh(s.lap4, s.shoot4));
        errs.push(race.shooting4?.errors || 0);

        lastShoot = s.shoot4;
    }

    let lastLap: number | null = null;
    if (lastShoot !== undefined) {
        if (s.finish !== undefined && (s.finish > 1e12) === (lastShoot > 1e12) && s.finish > lastShoot) {
            lastLap = s.finish - lastShoot;
        } else if (lastShoot < 1e12 && totalDur > lastShoot) {
            lastLap = totalDur - lastShoot;
        } else if (lastShoot > 1e12 && startVal > 1e12 && race.totalTime && startVal + race.totalTime > lastShoot) {
            lastLap = startVal + race.totalTime - lastShoot;
        }
    }
    rawLaps.push(vLap(lastLap));

    const cleanLaps = rawLaps.filter((x): x is number => x !== null);
    const skiTime = cleanLaps.length === expected ? cleanLaps.reduce((a, b) => a + b, 0) : null;

    const trueCleanShootsSec: number[] = [];
    const estCleanShootsSec: number[] = [];
    const rawShootsSec: number[] = [];

    shoots.forEach((t, i) => {
        if (t === null) return;
        const sec = t / 1000;
        rawShootsSec.push(sec);
        if (errs[i] === 0 || classicInd) {
            trueCleanShootsSec.push(sec);
        } else {
            estCleanShootsSec.push(Math.max(18, sec - errs[i] * 8));
        }
    });

    return {
        laps: cleanLaps.length === expected ? cleanLaps : [],
        skiTime,
        trueCleanShootsSec,
        estCleanShootsSec,
        rawShootsSec,
    };
}

export function computeCardsAndBadges(
    competitors: Competitor[],
    events: BiathlonEvent[],
    races: Race[]
): AthleteCardData[] {
    const globes = computeAllGlobes(competitors, events, races);
    const bibs = computeBibCarries(events, races).totalsByCompetitor;
    const aiBundle = races.length > 0 ? getCachedAiAnalysis(competitors, events, races).analysis : null;
    const aiMap = new Map(aiBundle?.allProfiles.map(p => [p.id, p]) || []);

    const eventMap = new Map(events.map(e => [e.id!, e]));
    const completedRaces = races.filter(r => r.totalTime !== undefined && r.totalTime > 0 && eventMap.has(r.eventId));

    // Group races by event
    const racesByEvent = new Map<number, Race[]>();
    completedRaces.forEach(r => {
        const list = racesByEvent.get(r.eventId) || [];
        list.push(r);
        racesByEvent.set(r.eventId, list);
    });

    // Pass 1: Collect site lap records, site+type median total times, and per-event awards
    const siteLaps = new Map<string, number[]>();
    const siteTypeSkiTotals = new Map<string, number[]>();

    const skiWinsByComp = new Map<number, number>();
    const fastestLapWinsByComp = new Map<number, number>();
    const fastestLastLapByComp = new Map<number, number>();
    const photoFinishByComp = new Map<number, string>();
    const blowoutByComp = new Map<number, string>();
    const clutchWinByComp = new Map<number, string>();
    const h2hMap = new Map<string, { aWins: number; bWins: number; total: number }>();
    const compChronoRanks = new Map<number, number[]>();

    const sortedEvents = [...events]
        .filter(e => e.id !== undefined && (racesByEvent.get(e.id)?.length || 0) > 0)
        .sort((a, b) => new Date(a.date).getTime() - new Date(b.date).getTime());

    sortedEvents.forEach(ev => {
        const evRaces = [...(racesByEvent.get(ev.id!) || [])];
        if (ev.type !== 'relay') {
            evRaces.sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0));
        } else {
            evRaces.sort((a, b) => (a.rank || 99) - (b.rank || 99));
        }

        evRaces.forEach((r, idx) => {
            const rank = ev.type === 'relay' && r.rank ? r.rank : idx + 1;
            const arr = compChronoRanks.get(r.competitorId) || [];
            arr.push(rank);
            compChronoRanks.set(r.competitorId, arr);
        });

        if (ev.type === 'relay') return;

        const loc = ev.location || 'Feucherolles';
        const stKey = `${loc}___${ev.type || 'sprint'}`;
        if (!siteLaps.has(loc)) siteLaps.set(loc, []);
        if (!siteTypeSkiTotals.has(stKey)) siteTypeSkiTotals.set(stKey, []);

        if (evRaces.length >= 2 && evRaces[0].totalTime && evRaces[1].totalTime) {
            const gapSec = (evRaces[1].totalTime - evRaces[0].totalTime) / 1000;
            const winCid = evRaces[0].competitorId;
            if (gapSec > 0 && gapSec <= 2.0 && !photoFinishByComp.has(winCid)) {
                photoFinishByComp.set(winCid, `+${gapSec.toFixed(1)}s sur ${ev.name}`);
            }
            if (gapSec >= 15.0 && !blowoutByComp.has(winCid)) {
                blowoutByComp.set(winCid, `+${gapSec.toFixed(1)}s sur ${ev.name}`);
            }
        }

        if (evRaces[0]) {
            const w = evRaces[0];
            const lastShootErr = ev.type === 'individual' ? w.shooting4?.errors : w.shooting2?.errors;
            if (lastShootErr === 0 && !clutchWinByComp.has(w.competitorId)) {
                clutchWinByComp.set(w.competitorId, `5/5 final sur ${ev.name}`);
            }
        }

        for (let i = 0; i < evRaces.length; i++) {
            for (let j = i + 1; j < evRaces.length; j++) {
                const winner = evRaces[i].competitorId;
                const loser = evRaces[j].competitorId;
                if (winner === loser) continue;
                const a = Math.min(winner, loser);
                const b = Math.max(winner, loser);
                const key = `${a}-${b}`;
                const cur = h2hMap.get(key) || { aWins: 0, bWins: 0, total: 0 };
                cur.total += 1;
                if (winner === a) cur.aWins += 1;
                else cur.bWins += 1;
                h2hMap.set(key, cur);
            }
        }

        let bestSki: { cid: number; ms: number } | null = null;
        let bestLap: { cid: number; ms: number } | null = null;
        let bestLastLap: { cid: number; ms: number } | null = null;

        evRaces.forEach(r => {
            const sp = extractDetailedSplits(r, ev);
            if (sp.skiTime) siteTypeSkiTotals.get(stKey)!.push(sp.skiTime);
            sp.laps.forEach(l => siteLaps.get(loc)!.push(l));

            if (sp.skiTime && (!bestSki || sp.skiTime < bestSki.ms)) {
                bestSki = { cid: r.competitorId, ms: sp.skiTime };
            }
            sp.laps.forEach(l => {
                if (!bestLap || l < bestLap.ms) bestLap = { cid: r.competitorId, ms: l };
            });
            if (sp.laps.length > 0) {
                const last = sp.laps[sp.laps.length - 1];
                if (!bestLastLap || last < bestLastLap.ms) bestLastLap = { cid: r.competitorId, ms: last };
            }
        });

        if (bestSki) {
            const cid = (bestSki as { cid: number; ms: number }).cid;
            skiWinsByComp.set(cid, (skiWinsByComp.get(cid) || 0) + 1);
        }
        if (bestLap) {
            const cid = (bestLap as { cid: number; ms: number }).cid;
            fastestLapWinsByComp.set(cid, (fastestLapWinsByComp.get(cid) || 0) + 1);
        }
        if (bestLastLap) {
            const cid = (bestLastLap as { cid: number; ms: number }).cid;
            fastestLastLapByComp.set(cid, (fastestLastLapByComp.get(cid) || 0) + 1);
        }
    });

    const siteBestLap = new Map<string, number>();
    siteLaps.forEach((arr, loc) => {
        const sorted = [...arr].sort((a, b) => a - b);
        siteBestLap.set(loc, sorted[0] || 60000);
    });
    const siteTypeMedianSki = new Map<string, number>();
    siteTypeSkiTotals.forEach((arr, key) => {
        siteTypeMedianSki.set(key, median(arr) || 220000);
    });

    // Pass 2: Collect per-athlete PURE SKI rank percentiles, pure ski indices, peak lap ratios, and range speed
    const compSkiPctRanks = new Map<number, number[]>();
    const compSkiPaceIdx = new Map<number, number[]>();
    const compLapVsRec = new Map<number, number[]>();
    const compTrueCleanShoots = new Map<number, number[]>();
    const compEstCleanShoots = new Map<number, number[]>();
    const compRawShoots = new Map<number, number[]>();

    sortedEvents.forEach(ev => {
        if (ev.type === 'relay') return;
        const evRaces = [...(racesByEvent.get(ev.id!) || [])].sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0));
        if (evRaces.length === 0) return;

        const loc = ev.location || 'Feucherolles';
        const stKey = `${loc}___${ev.type || 'sprint'}`;
        const medSki = siteTypeMedianSki.get(stKey) || 220000;
        const recLap = siteBestLap.get(loc) || 60000;

        // Compute pure ski ranking for this event (excluding shooting & penalty loops)
        const splitsByRaceId = new Map<number, ReturnType<typeof extractDetailedSplits>>();
        const skiRanking: { cid: number; skiMs: number }[] = [];
        evRaces.forEach(r => {
            const sp = extractDetailedSplits(r, ev);
            splitsByRaceId.set(r.id!, sp);
            if (sp.skiTime && sp.skiTime > 0) {
                skiRanking.push({ cid: r.competitorId, skiMs: sp.skiTime });
            }
        });
        skiRanking.sort((a, b) => a.skiMs - b.skiMs);
        skiRanking.forEach((item, sIdx) => {
            const skiRank = sIdx + 1;
            const skiPct = skiRanking.length > 1 ? ((skiRanking.length - skiRank + 0.5) / skiRanking.length) * 100 : 60;
            if (!compSkiPctRanks.has(item.cid)) compSkiPctRanks.set(item.cid, []);
            compSkiPctRanks.get(item.cid)!.push(skiPct);
            if (!compSkiPaceIdx.has(item.cid)) compSkiPaceIdx.set(item.cid, []);
            compSkiPaceIdx.get(item.cid)!.push((medSki / item.skiMs) * 100);
        });

        evRaces.forEach(r => {
            const cid = r.competitorId;
            const sp = splitsByRaceId.get(r.id!)!;
            if (sp.laps.length > 0) {
                if (!compLapVsRec.has(cid)) compLapVsRec.set(cid, []);
                sp.laps.forEach(l => compLapVsRec.get(cid)!.push((recLap / l) * 100));
            }
            if (sp.trueCleanShootsSec.length > 0) {
                if (!compTrueCleanShoots.has(cid)) compTrueCleanShoots.set(cid, []);
                compTrueCleanShoots.get(cid)!.push(...sp.trueCleanShootsSec);
            }
            if (sp.estCleanShootsSec.length > 0) {
                if (!compEstCleanShoots.has(cid)) compEstCleanShoots.set(cid, []);
                compEstCleanShoots.get(cid)!.push(...sp.estCleanShootsSec);
            }
            if (sp.rawShootsSec.length > 0) {
                if (!compRawShoots.has(cid)) compRawShoots.set(cid, []);
                compRawShoots.get(cid)!.push(...sp.rawShootsSec);
            }
        });
    });

    const compNameMap = new Map(competitors.map(c => [c.id!, c.name]));

    // Build Cards & Badges
    const cards: AthleteCardData[] = competitors
        .map(comp => {
            const cid = comp.id!;
            const myRaces = completedRaces.filter(r => r.competitorId === cid);
            if (myRaces.length === 0) return null;

            const gStats = globes.getCompetitorStats(cid);
            const bStats = bibs.get(cid);
            const ai = aiMap.get(cid);

            let proneHits = 0, proneShots = 0;
            let standHits = 0, standShots = 0;
            let cleanRaces = 0;
            const sitesVisited = new Set<string>();

            myRaces.forEach(r => {
                const ev = eventMap.get(r.eventId)!;
                sitesVisited.add(ev.location || 'Feucherolles');
                if (ev.type === 'relay') return;

                let err = 0;
                let shots = 0;
                if (ev.type === 'individual') {
                    if (r.shooting1) { proneShots += 5; proneHits += 5 - r.shooting1.errors; err += r.shooting1.errors; shots += 5; }
                    if (r.shooting2) { proneShots += 5; proneHits += 5 - r.shooting2.errors; err += r.shooting2.errors; shots += 5; }
                    if (r.shooting3) { standShots += 5; standHits += 5 - r.shooting3.errors; err += r.shooting3.errors; shots += 5; }
                    if (r.shooting4) { standShots += 5; standHits += 5 - r.shooting4.errors; err += r.shooting4.errors; shots += 5; }
                } else {
                    if (r.shooting1) { proneShots += 5; proneHits += 5 - r.shooting1.errors; err += r.shooting1.errors; shots += 5; }
                    if (r.shooting2) { standShots += 5; standHits += 5 - r.shooting2.errors; err += r.shooting2.errors; shots += 5; }
                }
                if (shots > 0 && err === 0) cleanRaces += 1;
            });

            const totalHits = proneHits + standHits;
            const totalShots = proneShots + standShots;
            const shootingPct = totalShots > 0 ? (totalHits / totalShots) * 100 : 0;

            const wins = gStats?.totalWins || 0;
            const podiums = gStats?.totalPodiums || 0;
            const grosGlobes = gStats?.grosGlobesCount || 0;
            const petitsGlobes = gStats?.petitsGlobesCount || 0;
            const yellowBibs = bStats?.yellowBibRaces || 0;
            const redBibs = bStats?.totalRedBibRaces || 0;

            // Helper: drop worst off-day performances (e.g. sick days) for athletes with many races
            const keepBest = (arr: number[], keepRatio: number, minCount = 5) => {
                if (arr.length < minCount) return arr;
                const sortedDesc = [...arr].sort((a, b) => b - a);
                const keepN = Math.max(minCount - 1, Math.ceil(sortedDesc.length * keepRatio));
                return sortedDesc.slice(0, keepN);
            };

            // 1. SKI: Temps de Ski Pur (somme des tours hors tir/pénalités + classement ski, hors 20% pires courses)
            const skiPctRaw = compSkiPctRanks.get(cid) || [];
            const skiPaceRaw = compSkiPaceIdx.get(cid) || [];
            let SKI = 52;
            if (skiPctRaw.length > 0 && skiPaceRaw.length > 0) {
                const bestSkiPct = keepBest(skiPctRaw, 0.8, 5);
                const bestSkiPace = keepBest(skiPaceRaw, 0.8, 5);
                const avgSkiPct = bestSkiPct.reduce((a, b) => a + b, 0) / bestSkiPct.length;
                const avgSkiPace = bestSkiPace.reduce((a, b) => a + b, 0) / bestSkiPace.length;
                const rawSki = 34 + avgSkiPct * 0.10 + (avgSkiPace - 86) * 1.75;
                SKI = clamp(skiPctRaw.length === 1 ? Math.min(89, rawSki * 0.92) : rawSki, 38, 99);
            }

            // 2. VIT: Vitesse (top 20% fastest laps vs site record, completely ignoring worst/sick races + record bonuses)
            const lapRatios = compLapVsRec.get(cid) || [];
            let VIT = 52;
            if (lapRatios.length > 0) {
                const sortedRec = [...lapRatios].sort((a, b) => b - a);
                // When athlete has many laps (>= 12, i.e. >= 4 races), focus strictly on their top 20% fastest laps (ignoring off-days)
                const ratio = sortedRec.length >= 12 ? 0.20 : 0.30;
                const topK = sortedRec.slice(0, Math.max(1, Math.ceil(sortedRec.length * ratio)));
                const peakVsRec = topK.reduce((a, b) => a + b, 0) / topK.length;
                const bestSingleRec = sortedRec[0];
                const recBonus = Math.min(7, (fastestLapWinsByComp.get(cid) || 0) * 2 + (skiWinsByComp.get(cid) || 0) * 1.5);
                const rawVit = 32 + (peakVsRec - 62) * 1.45 + Math.max(0, bestSingleRec - 90) * 0.6 + recBonus;
                VIT = clamp(myRaces.length === 1 ? Math.min(89, rawVit * 0.94) : rawVit, 38, 99);
            }

            // 3. COU & 4. DEB: Bayesian-smoothed shooting % (prevents 1-race 5/5 from immediately hitting 99)
            const proneSmooth = ((proneHits + 2.75) / (proneShots + 5)) * 100;
            const standSmooth = ((standHits + 2.5) / (standShots + 5)) * 100;
            const COU = clamp(36 + proneSmooth * 0.62, 38, 99);
            const DEB = clamp(36 + standSmooth * 0.62, 38, 99);

            // 5. TIR: Rapidité au Pas de Tir (calibrated on real 16s..45s range window)
            const trueClean = compTrueCleanShoots.get(cid) || [];
            const estClean = compEstCleanShoots.get(cid) || [];
            const rawShoots = compRawShoots.get(cid) || [];
            const cleanPool = trueClean.length >= 2 ? trueClean : [...trueClean, ...estClean];
            const cleanSec = cleanPool.length > 0 ? median(cleanPool) : 34;
            const rawSec = rawShoots.length > 0 ? median(rawShoots) : 45;
            const cleanScore = 96 - (cleanSec - 16) * 2.65;
            const rawScore = 96 - (rawSec - 22) * 1.6;
            const TIR = clamp(cleanScore * 0.7 + rawScore * 0.3, 38, 97);

            // 6. PAL: Palmarès recalibré (Gros Globes fortement valorisés) + bonus de participation (+2 à +15 pour PAL < 70, bridé à 70)
            const rawPalWithoutVol =
                34
                + Math.min(28, grosGlobes * 15)
                + Math.min(12, petitsGlobes * 2.5)
                + Math.min(18, Math.log2(1 + wins) * 5.2)
                + Math.min(10, Math.log2(1 + podiums) * 2.6)
                + Math.min(6, Math.log2(1 + yellowBibs) * 2.0);
            const basePal = clamp(rawPalWithoutVol, 35, 99);
            let PAL = basePal;
            if (basePal < 70) {
                if (myRaces.length >= 2) {
                    const participationBonus = Math.min(
                        15,
                        Math.max(2, Math.round(2 + ((myRaces.length - 2) / 18) * 13))
                    );
                    PAL = Math.min(70, basePal + participationBonus);
                }
            } else {
                PAL = clamp(rawPalWithoutVol + Math.min(5, Math.log2(1 + myRaces.length) * 1.1), 70, 99);
            }

            // Overall Rating (OVR) balanced across all 6 attributes
            const rawOvr = SKI * 0.24 + VIT * 0.22 + COU * 0.15 + DEB * 0.16 + TIR * 0.10 + PAL * 0.13;
            const expFactor = myRaces.length >= 4 ? 1 : 0.91 + myRaces.length * 0.022;
            const ovr = clamp(rawOvr * expFactor, 44, 99);

            let tier: CardTier = 'bronze';
            let tierLabel = 'BRONZE';
            if (grosGlobes > 0 || ovr >= 87) {
                tier = 'legend';
                tierLabel = 'LÉGENDE';
            } else if (ovr >= 76 || petitsGlobes > 0 || wins >= 3) {
                tier = 'gold';
                tierLabel = 'OR';
            } else if (ovr >= 65 || podiums >= 2) {
                tier = 'silver';
                tierLabel = 'ARGENT';
            }

            // Compute max podium streak
            let maxPodiumStreak = 0;
            let curStreak = 0;
            (compChronoRanks.get(cid) || []).forEach(rk => {
                if (rk <= 3) {
                    curStreak += 1;
                    if (curStreak > maxPodiumStreak) maxPodiumStreak = curStreak;
                } else {
                    curStreak = 0;
                }
            });

            // Check Nemesis (undefeated against a rival over >= 4 meetings)
            let nemesisDetail: string | undefined;
            h2hMap.forEach((v, key) => {
                if (v.total < 4) return;
                const [aStr, bStr] = key.split('-');
                const a = Number(aStr);
                const b = Number(bStr);
                if (a === cid && v.bWins === 0) {
                    nemesisDetail = `${v.aWins}-0 vs ${getFirstName(compNameMap.get(b))}`;
                } else if (b === cid && v.aWins === 0) {
                    nemesisDetail = `${v.bWins}-0 vs ${getFirstName(compNameMap.get(a))}`;
                }
            });

            // Unlock Badges
            const badges: UnlockedBadge[] = [];
            const addBadge = (id: string, detail?: string) => {
                const def = ALL_BADGES.find(b => b.id === id);
                if (def) badges.push({ ...def, detail });
            };

            if (wins >= 1) addBadge('first_win', `${wins} victoire${wins > 1 ? 's' : ''}`);
            if (myRaces.length >= 10) addBadge('veteran', `${myRaces.length} courses`);
            if (sitesVisited.size >= 3) addBadge('globetrotter', `${sitesVisited.size} sites`);
            if (cleanRaces >= 1) addBadge('sniper_clean', `${cleanRaces} sans-faute`);
            if (cleanRaces >= 3) addBadge('sniper_gold', `${cleanRaces} sans-faute`);
            if (totalHits >= 100) addBadge('centurion', `${totalHits} cibles`);
            if (clutchWinByComp.has(cid)) addBadge('clutch_last_shoot', clutchWinByComp.get(cid));
            if ((skiWinsByComp.get(cid) || 0) >= 3) addBadge('ski_rocket', `${skiWinsByComp.get(cid)}× 1er ski`);
            if ((fastestLapWinsByComp.get(cid) || 0) >= 1) addBadge('fastest_lap', `${fastestLapWinsByComp.get(cid)}× meilleur tour`);
            if ((fastestLastLapByComp.get(cid) || 0) >= 1) addBadge('finisher', `${fastestLastLapByComp.get(cid)}× meilleur final`);
            if (photoFinishByComp.has(cid)) addBadge('photo_finish', photoFinishByComp.get(cid));
            if (blowoutByComp.has(cid)) addBadge('blowout', blowoutByComp.get(cid));
            if (maxPodiumStreak >= 3) addBadge('podium_streak', `${maxPodiumStreak} podiums de suite`);
            if (nemesisDetail) addBadge('nemesis', nemesisDetail);
            if (yellowBibs >= 1) addBadge('yellow_carrier', `${yellowBibs} course${yellowBibs > 1 ? 's' : ''} en jaune`);
            if (grosGlobes >= 1) addBadge('crystal_legend', `${grosGlobes} Gros Globe${grosGlobes > 1 ? 's' : ''}`);

            return {
                id: cid,
                name: comp.name,
                firstName: getFirstName(comp.name),
                tier,
                tierLabel,
                ovr,
                stats: { SKI, VIT, PAL, COU, DEB, TIR },
                races: myRaces.length,
                wins,
                podiums,
                grosGlobes,
                petitsGlobes,
                yellowBibs,
                redBibs,
                shootingPct,
                archetype: ai?.archetype || 'Biathlète',
                archetypeEmoji: ai?.archetypeEmoji || '⛷️',
                badges,
            };
        })
        .filter((x): x is AthleteCardData => x !== null)
        .sort((a, b) => b.ovr - a.ovr || b.wins - a.wins || a.firstName.localeCompare(b.firstName));

    return cards;
}

/**
 * Generates a crisp high-resolution 840x1180 FIFA-style Collector Card PNG via HTML5 Canvas
 * and triggers an immediate file download.
 */
export function downloadCardAsPng(card: AthleteCardData): void {
    const W = 840;
    const H = 1180;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const themes: Record<CardTier, {
        bg1: string; bg2: string; bg3: string;
        border1: string; border2: string;
        accent: string; sub: string; text: string; pillBg: string; pillText: string;
        facetColor: string; glowColor: string; badgePrefix: string;
    }> = {
        legend: {
            // Diamond / Crystal Prism
            bg1: '#083344', bg2: '#1e1b4b', bg3: '#020617',
            border1: '#67e8f9', border2: '#c084fc',
            accent: '#a5f3fc', sub: '#e0e7ff', text: '#ffffff',
            pillBg: 'rgba(103,232,249,0.22)', pillText: '#ecfeff',
            facetColor: 'rgba(165,243,252,0.12)', glowColor: 'rgba(56,189,248,0.34)', badgePrefix: '💎 ',
        },
        gold: {
            // Brushed Royal Gold
            bg1: '#422006', bg2: '#854d0e', bg3: '#111827',
            border1: '#fde047', border2: '#d97706',
            accent: '#fde047', sub: '#fef08a', text: '#ffffff',
            pillBg: 'rgba(250,204,21,0.22)', pillText: '#fef9c3',
            facetColor: 'rgba(253,224,71,0.10)', glowColor: 'rgba(234,179,8,0.28)', badgePrefix: '★ ',
        },
        silver: {
            // Polished Platinum Silver
            bg1: '#1e293b', bg2: '#475569', bg3: '#090d16',
            border1: '#f1f5f9', border2: '#94a3b8',
            accent: '#f1f5f9', sub: '#cbd5e1', text: '#ffffff',
            pillBg: 'rgba(226,232,240,0.18)', pillText: '#f8fafc',
            facetColor: 'rgba(241,245,249,0.08)', glowColor: 'rgba(203,213,225,0.24)', badgePrefix: '◆ ',
        },
        bronze: {
            // Forged Copper Bronze
            bg1: '#2e1508', bg2: '#7c2d12', bg3: '#0c0a09',
            border1: '#fdba74', border2: '#b45309',
            accent: '#fdba74', sub: '#fed7aa', text: '#ffffff',
            pillBg: 'rgba(251,146,60,0.20)', pillText: '#ffedd5',
            facetColor: 'rgba(253,186,116,0.09)', glowColor: 'rgba(234,88,12,0.24)', badgePrefix: '● ',
        },
    };
    const t = themes[card.tier];

    const roundRect = (x: number, y: number, w: number, h: number, r: number) => {
        ctx.beginPath();
        ctx.moveTo(x + r, y);
        ctx.arcTo(x + w, y, x + w, y + h, r);
        ctx.arcTo(x + w, y + h, x, y + h, r);
        ctx.arcTo(x, y + h, x, y, r);
        ctx.arcTo(x, y, x + w, y, r);
        ctx.closePath();
    };

    const drawDivider = (y: number) => {
        const dg = ctx.createLinearGradient(90, y, W - 90, y);
        dg.addColorStop(0, 'rgba(255,255,255,0)');
        dg.addColorStop(0.5, t.border1);
        dg.addColorStop(1, 'rgba(255,255,255,0)');
        ctx.beginPath();
        ctx.moveTo(90, y);
        ctx.lineTo(W - 90, y);
        ctx.strokeStyle = dg;
        ctx.lineWidth = 2.5;
        ctx.stroke();
    };

    ctx.clearRect(0, 0, W, H);

    // Card Background
    roundRect(24, 24, W - 48, H - 48, 56);
    const grad = ctx.createLinearGradient(0, 0, W, H);
    grad.addColorStop(0, t.bg1);
    grad.addColorStop(0.45, t.bg2);
    grad.addColorStop(1, t.bg3);
    ctx.fillStyle = grad;
    ctx.fill();

    // Clipped Crystal / Diamond Facets + Glossy Sheen + Radial Aura
    ctx.save();
    roundRect(24, 24, W - 48, H - 48, 56);
    ctx.clip();

    // Geometric Crystal Facet Polygons
    const facets: [number, number][][] = [
        [[24, 24], [360, 24], [190, 260]],
        [[360, 24], [816, 24], [540, 280]],
        [[816, 24], [816, 460], [540, 280]],
        [[24, 260], [190, 260], [340, 520], [24, 480]],
        [[540, 280], [816, 460], [490, 560]],
    ];
    const diamondFacetColors = [
        'rgba(56, 189, 248, 0.22)',  // Electric Ice Cyan
        'rgba(192, 132, 252, 0.18)', // Prism Violet
        'rgba(52, 211, 153, 0.14)',  // Emerald Mint Flash
        'rgba(244, 114, 182, 0.15)', // Rose Diamond Refraction
        'rgba(255, 255, 255, 0.12)', // Pure Specular White
    ];
    facets.forEach((poly, i) => {
        ctx.beginPath();
        poly.forEach(([x, y], pi) => (pi === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y)));
        ctx.closePath();
        ctx.fillStyle = card.tier === 'legend'
            ? diamondFacetColors[i % diamondFacetColors.length]
            : (i % 2 === 0 ? t.facetColor : 'rgba(255,255,255,0.04)');
        ctx.fill();
        if (card.tier === 'legend') {
            ctx.strokeStyle = 'rgba(224, 242, 254, 0.30)';
            ctx.lineWidth = 1.8;
            ctx.stroke();
        }
    });

    // Multi-color Holographic Diamond Prism Dispersion for Legend
    if (card.tier === 'legend') {
        const holo = ctx.createLinearGradient(0, 60, W, 720);
        holo.addColorStop(0, 'rgba(34,211,238,0.0)');
        holo.addColorStop(0.24, 'rgba(56,189,248,0.20)');
        holo.addColorStop(0.42, 'rgba(192,132,252,0.22)');
        holo.addColorStop(0.56, 'rgba(244,114,182,0.16)');
        holo.addColorStop(0.72, 'rgba(52,211,153,0.16)');
        holo.addColorStop(0.86, 'rgba(255,255,255,0.14)');
        holo.addColorStop(1, 'rgba(34,211,238,0.0)');
        ctx.fillStyle = holo;
        ctx.fillRect(0, 0, W, H);

        // Diamond 4-point star sparkles
        const drawSparkle = (sx: number, sy: number, size: number, color: string) => {
            ctx.save();
            ctx.translate(sx, sy);
            ctx.beginPath();
            ctx.moveTo(0, -size);
            ctx.quadraticCurveTo(0, 0, size, 0);
            ctx.quadraticCurveTo(0, 0, 0, size);
            ctx.quadraticCurveTo(0, 0, -size, 0);
            ctx.quadraticCurveTo(0, 0, 0, -size);
            ctx.closePath();
            ctx.fillStyle = color;
            ctx.fill();
            ctx.restore();
        };
        drawSparkle(740, 118, 22, 'rgba(255,255,255,0.92)');
        drawSparkle(108, 430, 15, 'rgba(165,243,252,0.85)');
        drawSparkle(710, 445, 14, 'rgba(240,171,252,0.85)');
        drawSparkle(330, 105, 12, 'rgba(110,231,183,0.80)');
    }

    // Radial Glow behind Emblem
    const rad = ctx.createRadialGradient(530, 290, 25, 530, 290, 300);
    rad.addColorStop(0, t.glowColor);
    rad.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = rad;
    ctx.fillRect(0, 0, W, H);

    // Subtle sheen slash
    const sheen = ctx.createLinearGradient(0, 0, W * 0.85, H * 0.55);
    sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(0.45, 'rgba(255,255,255,0.02)');
    sheen.addColorStop(0.5, 'rgba(255,255,255,0.14)');
    sheen.addColorStop(0.56, 'rgba(255,255,255,0)');
    ctx.fillStyle = sheen;
    ctx.fillRect(0, 0, W, H);
    ctx.restore();

    // Metallic / Diamond Gradient Outer Border
    const borderGrad = ctx.createLinearGradient(24, 24, W - 24, H - 24);
    if (card.tier === 'legend') {
        borderGrad.addColorStop(0, '#67e8f9');
        borderGrad.addColorStop(0.28, '#ffffff');
        borderGrad.addColorStop(0.55, '#e879f9');
        borderGrad.addColorStop(0.80, '#6ee7b7');
        borderGrad.addColorStop(1, '#38bdf8');
    } else {
        borderGrad.addColorStop(0, t.border1);
        borderGrad.addColorStop(0.5, '#ffffff');
        borderGrad.addColorStop(1, t.border2);
    }
    roundRect(24, 24, W - 48, H - 48, 56);
    ctx.lineWidth = 10;
    ctx.strokeStyle = borderGrad;
    ctx.stroke();

    // Ornamental Inner Frame
    roundRect(46, 46, W - 92, H - 92, 42);
    ctx.lineWidth = 2;
    ctx.strokeStyle = card.tier === 'legend' ? 'rgba(165,243,252,0.40)' : 'rgba(255,255,255,0.22)';
    ctx.stroke();

    // Top-left OVR + Position
    ctx.fillStyle = t.accent;
    ctx.font = '900 134px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(String(card.ovr), 184, 215);

    ctx.fillStyle = t.sub;
    ctx.font = '800 32px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('BIA', 184, 263);

    // Tier Pill
    roundRect(88, 288, 192, 46, 23);
    ctx.fillStyle = t.pillBg;
    ctx.fill();
    ctx.strokeStyle = t.border1;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = t.pillText;
    ctx.font = '900 20px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`${t.badgePrefix}${card.tierLabel}`, 184, 318);

    if (card.grosGlobes > 0 || card.petitsGlobes > 0) {
        ctx.fillStyle = card.tier === 'legend' ? '#a5f3fc' : '#fde68a';
        ctx.font = '700 24px system-ui, -apple-system, Segoe UI, sans-serif';
        const gTxt = [
            card.grosGlobes > 0 ? `🏆 ${card.grosGlobes}` : '',
            card.petitsGlobes > 0 ? `🌍 ${card.petitsGlobes}` : '',
        ].filter(Boolean).join('  ');
        ctx.fillText(gTxt, 184, 374);
    }

    // Center-right Emblem Avatar (Double Ring)
    const cx = 532;
    const cy = 285;
    ctx.beginPath();
    ctx.arc(cx, cy, 162, 0, Math.PI * 2);
    ctx.strokeStyle = card.tier === 'legend' ? 'rgba(103,232,249,0.35)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 2;
    ctx.stroke();

    ctx.beginPath();
    ctx.arc(cx, cy, 148, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(8, 15, 32, 0.80)';
    ctx.fill();
    ctx.lineWidth = 6;
    ctx.strokeStyle = borderGrad;
    ctx.stroke();

    const initials = card.firstName.slice(0, 2).toUpperCase();
    ctx.fillStyle = t.accent;
    ctx.font = '900 118px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(initials, cx, cy + 38);

    for (let i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.arc(cx - 56 + i * 28, cy + 88, 8, 0, Math.PI * 2);
        ctx.fillStyle = i < Math.round(card.shootingPct / 20) ? '#ffffff' : 'rgba(255,255,255,0.22)';
        ctx.fill();
    }

    drawDivider(488);

    // Athlete First Name
    ctx.fillStyle = t.text;
    ctx.font = '900 68px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(card.firstName.toUpperCase(), W / 2, 570);

    ctx.fillStyle = t.sub;
    ctx.font = '700 28px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`${card.archetypeEmoji}  ${card.archetype}`, W / 2, 618);

    drawDivider(650);

    // 2x3 Stats Grid (SKI, VIT, PAL | COU, DEB, TIR)
    const leftStats: [string, number][] = [
        ['SKI', card.stats.SKI],
        ['VIT', card.stats.VIT],
        ['PAL', card.stats.PAL],
    ];
    const rightStats: [string, number][] = [
        ['COU', card.stats.COU],
        ['DEB', card.stats.DEB],
        ['TIR', card.stats.TIR],
    ];

    const vg = ctx.createLinearGradient(W / 2, 680, W / 2, 945);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(0.5, t.border1);
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.beginPath();
    ctx.moveTo(W / 2, 684);
    ctx.lineTo(W / 2, 940);
    ctx.strokeStyle = vg;
    ctx.lineWidth = 2;
    ctx.stroke();

    const drawStatRow = (label: string, val: number, colX: number, rowY: number) => {
        ctx.textAlign = 'right';
        ctx.fillStyle = t.accent;
        ctx.font = '900 54px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(String(val), colX - 16, rowY);

        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '800 36px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(label, colX + 12, rowY - 5);
    };

    leftStats.forEach(([lbl, v], i) => drawStatRow(lbl, v, 240, 748 + i * 86));
    rightStats.forEach(([lbl, v], i) => drawStatRow(lbl, v, 600, 748 + i * 86));

    // Bottom Career Strip
    roundRect(88, 976, W - 176, 86, 24);
    ctx.fillStyle = 'rgba(0,0,0,0.40)';
    ctx.fill();
    ctx.strokeStyle = card.tier === 'legend' ? 'rgba(103,232,249,0.35)' : 'rgba(255,255,255,0.16)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#f1f5f9';
    ctx.font = '700 25px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(
        `${card.races} Courses   •   ${card.wins} Vict.   •   ${card.podiums} Pod.   •   ${Math.round(card.shootingPct)}% Tir`,
        W / 2,
        1029
    );

    ctx.fillStyle = card.tier === 'legend' ? 'rgba(165,243,252,0.65)' : 'rgba(255,255,255,0.48)';
    ctx.font = '800 20px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`BIATHLONPRO  •  ${card.badges.length} BADGES DÉBLOQUÉS`, W / 2, 1112);

    const link = document.createElement('a');
    link.download = `${card.firstName.toLowerCase().replace(/[^a-z0-9]/gi, '_')}_carte_biathlon.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

const CARDS_CACHE_KEY = 'biathlon_online_cards_cache_v4';

export interface CachedCardsResult {
    signature: string;
    computedAt: number;
    fromCache: boolean;
    cards: AthleteCardData[];
}

/**
 * Returns cached Collector Cards & Badges if the database signature matches.
 * Automatically recalculates when new events/races/competitors are deployed.
 */
export function getCachedCardsAndBadges(
    competitors: Competitor[],
    events: BiathlonEvent[],
    races: Race[]
): CachedCardsResult {
    const signature = computeDataSignature(competitors, events, races);

    try {
        const raw = localStorage.getItem(CARDS_CACHE_KEY);
        if (raw) {
            const parsed = JSON.parse(raw);
            if (parsed && parsed.signature === signature && Array.isArray(parsed.cards)) {
                return {
                    signature,
                    computedAt: parsed.computedAt || Date.now(),
                    fromCache: true,
                    cards: parsed.cards as AthleteCardData[],
                };
            }
        }
    } catch {
        // Ignore corrupt/unreadable cache and recompute cleanly
    }

    const cards = computeCardsAndBadges(competitors, events, races);
    const computedAt = Date.now();

    try {
        localStorage.setItem(
            CARDS_CACHE_KEY,
            JSON.stringify({ signature, computedAt, cards })
        );
    } catch {
        // Ignore storage quota errors gracefully
    }

    return {
        signature,
        computedAt,
        fromCache: false,
        cards,
    };
}
