import type { BiathlonEvent, Competitor, Race } from '../db/db';
import { getFirstName } from './formatName';
import { computeAllGlobes } from './globes';
import { computeBibCarries } from './bibs';

export type QuizDifficulty = 'easy' | 'medium' | 'legend';

export interface QuizQuestion {
    id: string;
    difficulty: QuizDifficulty;
    category: string;
    categoryColor: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
    answerCompetitorId?: number;
    subjectCompetitorIds: number[];
    eventId?: number;
    /** True ONLY for broad circuit-wide questions (Globes, site records, event winners, 4-way comparisons) — safe as non-focus curveballs */
    isGlobalCircuitQuestion?: boolean;
}

export interface QuizConfig {
    difficulty: QuizDifficulty;
    focusCompetitorId: number | null;
    count?: number;
}

export interface QuizPoolSummary {
    totalRegulars: number;
    totalEvents: number;
    totalRaces: number;
    athletes: { id: number; firstName: string; racesCount: number }[];
}

interface EnrichedRace {
    race: Race;
    event: BiathlonEvent;
    competitorId: number;
    firstName: string;
    rank: number;
    totalParticipants: number;
    totalTime: number;
    gapMs: number;
    totalShots: number;
    proneErrors: number;
    standErrors: number;
    errors: number;
    hits: number;
    accuracy: number;
    bestLap: { num: number; time: number } | null;
    skiTime: number | null;
}

interface AthleteProfile {
    id: number;
    firstName: string;
    races: EnrichedRace[];
    racesCount: number;
    wins: number;
    podiums: number;
    cleanShoots: number;
    totalHits: number;
    totalShots: number;
    careerAccuracy: number;
    proneHits: number;
    proneShots: number;
    proneAccuracy: number;
    standHits: number;
    standShots: number;
    standAccuracy: number;
    racesByLoc: Map<string, EnrichedRace[]>;
    podiumsByLoc: Map<string, number>;
    winsByLoc: Map<string, number>;
    podiumsByDisc: Map<string, number>;
    bestRank: number;
    bestRankEvent: EnrichedRace | null;
    grosGlobes: number;
    petitsGlobes: number;
    totalGlobes: number;
    bestAnnualGlobalRank: { rank: number; year: number; points: number } | null;
    yellowBibs: number;
    redBibs: number;
}

const DISCIPLINE_FR: Record<string, string> = {
    sprint: 'Sprint',
    pursuit: 'Poursuite',
    individual: 'Individuel',
    relay: 'Relais',
};

function shuffle<T>(arr: T[]): T[] {
    const copy = [...arr];
    for (let i = copy.length - 1; i > 0; i--) {
        const j = Math.floor(Math.random() * (i + 1));
        [copy[i], copy[j]] = [copy[j], copy[i]];
    }
    return copy;
}

function getDuration(end: number | undefined, start: number): number | null {
    if (end === undefined) return null;
    const isEndTs = end > 1e12;
    const isStartTs = start > 1e12;
    const diff = isEndTs === isStartTs ? end - start : end;
    return diff > 0 ? diff : null;
}

function fmtTime(ms: number): string {
    const safe = Math.max(0, Math.round(ms));
    const totalSeconds = Math.floor(safe / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const tenths = Math.floor((safe % 1000) / 100);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

function fmtDateShort(date: Date | string): string {
    return new Date(date).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
}

function buildOptions(correct: string, pool: string[]): { options: string[]; correctIndex: number } | null {
    const distractors = shuffle(Array.from(new Set(pool.filter(p => p && p !== correct))));
    if (distractors.length < 3) return null;
    const raw = shuffle([correct, ...distractors.slice(0, 3)]);
    return { options: raw, correctIndex: raw.indexOf(correct) };
}

function buildCloseNumberOptions(
    realVal: number,
    minVal: number,
    maxVal: number,
    steps: number[],
    formatFn: (v: number) => string
): { options: string[]; correctIndex: number } | null {
    const correct = formatFn(realVal);
    const candidates = shuffle(steps)
        .map(delta => realVal + delta)
        .filter(v => v >= minVal && v <= maxVal);
    const fakes = new Set<string>();
    for (const v of candidates) {
        if (fakes.size >= 3) break;
        const f = formatFn(v);
        if (f !== correct) fakes.add(f);
    }
    if (fakes.size < 3) return null;
    const raw = shuffle([correct, ...Array.from(fakes).slice(0, 3)]);
    return { options: raw, correctIndex: raw.indexOf(correct) };
}

export function getQuizPoolSummary(
    competitors: Competitor[],
    events: BiathlonEvent[],
    races: Race[]
): QuizPoolSummary {
    const counts = new Map<number, number>();
    races.forEach(r => {
        if (r.totalTime && r.totalTime > 0) {
            counts.set(r.competitorId, (counts.get(r.competitorId) || 0) + 1);
        }
    });

    const athletes = competitors
        .filter(c => c.id !== undefined && (counts.get(c.id) || 0) > 0)
        .map(c => ({
            id: c.id!,
            firstName: getFirstName(c.name) || c.name,
            racesCount: counts.get(c.id!) || 0,
        }))
        .sort((a, b) => b.racesCount - a.racesCount || a.firstName.localeCompare(b.firstName));

    return {
        totalRegulars: athletes.filter(a => a.racesCount >= 5).length,
        totalEvents: events.filter(e => e.type !== 'relay').length,
        totalRaces: races.filter(r => r.totalTime && r.totalTime > 0).length,
        athletes,
    };
}

export function generateQuizQuestions(
    competitors: Competitor[],
    events: BiathlonEvent[],
    races: Race[],
    config: QuizConfig
): QuizQuestion[] {
    const { difficulty, focusCompetitorId, count = 10 } = config;

    const compName = new Map<number, string>();
    competitors.forEach(c => {
        if (c.id !== undefined) compName.set(c.id, getFirstName(c.name) || c.name);
    });

    const nonRelayEvents = events.filter(e => e.type !== 'relay' && e.id !== undefined);
    const eventMap = new Map<number, BiathlonEvent>();
    nonRelayEvents.forEach(e => eventMap.set(e.id!, e));

    const globes = computeAllGlobes(competitors, events, races);
    const bibTotals = computeBibCarries(events, races).totalsByCompetitor;

    // Group & enrich races by event
    const racesByEvent = new Map<number, EnrichedRace[]>();
    const rawByEvent = new Map<number, Race[]>();
    for (const r of races) {
        if (!eventMap.has(r.eventId) || !r.totalTime || r.totalTime <= 0) continue;
        const arr = rawByEvent.get(r.eventId) || [];
        arr.push(r);
        rawByEvent.set(r.eventId, arr);
    }

    const profilesMap = new Map<number, AthleteProfile>();
    const ensureProfile = (cid: number): AthleteProfile => {
        let p = profilesMap.get(cid);
        if (!p) {
            const gStat = globes.getCompetitorStats(cid);
            const bStat = bibTotals.get(cid);
            let bestAnnual: { rank: number; year: number; points: number } | null = null;
            (gStat?.yearlyRankings || []).forEach(yr => {
                if (yr.globalPoints > 0 && (!bestAnnual || yr.globalRank < bestAnnual.rank)) {
                    bestAnnual = { rank: yr.globalRank, year: yr.year, points: yr.globalPoints };
                }
            });

            p = {
                id: cid,
                firstName: compName.get(cid) || 'Inconnu',
                races: [],
                racesCount: 0,
                wins: 0,
                podiums: 0,
                cleanShoots: 0,
                totalHits: 0,
                totalShots: 0,
                careerAccuracy: 0,
                proneHits: 0,
                proneShots: 0,
                proneAccuracy: 0,
                standHits: 0,
                standShots: 0,
                standAccuracy: 0,
                racesByLoc: new Map(),
                podiumsByLoc: new Map(),
                winsByLoc: new Map(),
                podiumsByDisc: new Map(),
                bestRank: 999,
                bestRankEvent: null,
                grosGlobes: gStat?.grosGlobesCount || 0,
                petitsGlobes: gStat?.petitsGlobesCount || 0,
                totalGlobes: (gStat?.grosGlobesCount || 0) + (gStat?.petitsGlobesCount || 0),
                bestAnnualGlobalRank: bestAnnual,
                yellowBibs: bStat?.yellowBibRaces || 0,
                redBibs: bStat?.totalRedBibRaces || 0,
            };
            profilesMap.set(cid, p);
        }
        return p;
    };

    rawByEvent.forEach((list, evId) => {
        const ev = eventMap.get(evId)!;
        const isInd = ev.type === 'individual';
        const sorted = [...list].sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0));
        const winnerTime = sorted[0]?.totalTime || 0;
        const loc = ev.location || 'Feucherolles';
        const disc = ev.type || 'sprint';

        const enrichedList: EnrichedRace[] = sorted.map((r, idx) => {
            const rank = idx + 1;
            const totalShots = isInd ? 20 : 10;
            const proneShots = isInd ? 10 : 5;
            const standShots = isInd ? 10 : 5;
            const proneErrors = isInd
                ? (r.shooting1?.errors || 0) + (r.shooting2?.errors || 0)
                : (r.shooting1?.errors || 0);
            const standErrors = isInd
                ? (r.shooting3?.errors || 0) + (r.shooting4?.errors || 0)
                : (r.shooting2?.errors || 0);
            const errors = proneErrors + standErrors;
            const hits = Math.max(0, totalShots - errors);
            const accuracy = (hits / totalShots) * 100;

            const laps: { num: number; time: number }[] = [];
            if (r.splits) {
                const s = r.splits;
                const start = s.start || 0;
                const l1 = getDuration(s.lap1, start);
                if (l1 && l1 > 10000) laps.push({ num: 1, time: l1 });
                if (s.shoot1 && s.lap2) {
                    const d = getDuration(s.lap2, s.shoot1);
                    if (d && d > 10000) laps.push({ num: 2, time: d });
                }
                if (isInd) {
                    if (s.shoot2 && s.lap3) { const d = getDuration(s.lap3, s.shoot2); if (d && d > 10000) laps.push({ num: 3, time: d }); }
                    if (s.shoot3 && s.lap4) { const d = getDuration(s.lap4, s.shoot3); if (d && d > 10000) laps.push({ num: 4, time: d }); }
                    if (s.shoot4 && s.finish) { const d = getDuration(s.finish, s.shoot4); if (d && d > 10000) laps.push({ num: 5, time: d }); }
                } else if (s.shoot2 && s.finish) {
                    const d = getDuration(s.finish, s.shoot2);
                    if (d && d > 10000) laps.push({ num: 3, time: d });
                }
            }

            const expectedLaps = isInd ? 5 : 3;
            const skiTime = laps.length === expectedLaps ? laps.reduce((acc, l) => acc + l.time, 0) : null;
            const bestLap = laps.length > 0 ? laps.reduce((b, l) => (l.time < b.time ? l : b), laps[0]) : null;

            const er: EnrichedRace = {
                race: r,
                event: ev,
                competitorId: r.competitorId,
                firstName: compName.get(r.competitorId) || 'Inconnu',
                rank,
                totalParticipants: sorted.length,
                totalTime: r.totalTime || 0,
                gapMs: (r.totalTime || 0) - winnerTime,
                totalShots,
                proneErrors,
                standErrors,
                errors,
                hits,
                accuracy,
                bestLap,
                skiTime,
            };

            const prof = ensureProfile(r.competitorId);
            prof.races.push(er);
            prof.racesCount++;
            if (rank === 1) {
                prof.wins++;
                prof.winsByLoc.set(loc, (prof.winsByLoc.get(loc) || 0) + 1);
            }
            if (rank <= 3) {
                prof.podiums++;
                prof.podiumsByLoc.set(loc, (prof.podiumsByLoc.get(loc) || 0) + 1);
                prof.podiumsByDisc.set(disc, (prof.podiumsByDisc.get(disc) || 0) + 1);
            }
            if (errors === 0) prof.cleanShoots++;
            prof.totalHits += hits;
            prof.totalShots += totalShots;
            prof.proneHits += Math.max(0, proneShots - proneErrors);
            prof.proneShots += proneShots;
            prof.standHits += Math.max(0, standShots - standErrors);
            prof.standShots += standShots;

            const locArr = prof.racesByLoc.get(loc) || [];
            locArr.push(er);
            prof.racesByLoc.set(loc, locArr);

            if (rank < prof.bestRank) {
                prof.bestRank = rank;
                prof.bestRankEvent = er;
            }

            return er;
        });

        racesByEvent.set(evId, enrichedList);
    });

    profilesMap.forEach(p => {
        p.careerAccuracy = p.totalShots > 0 ? (p.totalHits / p.totalShots) * 100 : 0;
        p.proneAccuracy = p.proneShots > 0 ? (p.proneHits / p.proneShots) * 100 : 0;
        p.standAccuracy = p.standShots > 0 ? (p.standHits / p.standShots) * 100 : 0;
    });

    const allProfiles = Array.from(profilesMap.values());
    const regularProfiles = allProfiles.filter(p => p.racesCount >= 5);
    const activeProfiles = regularProfiles.length >= 6 ? regularProfiles : allProfiles.filter(p => p.racesCount >= 3);
    const activeNames = Array.from(new Set(activeProfiles.map(p => p.firstName)));
    const allNames = Array.from(new Set(allProfiles.map(p => p.firstName)));
    const distractorNamesPool = activeNames.length >= 4 ? activeNames : allNames;
    const allLocations = Array.from(new Set(nonRelayEvents.map(e => e.location || 'Feucherolles')));

    // Head-to-head matrix
    const h2hWins = new Map<string, number>();
    const h2hTotal = new Map<string, number>();
    racesByEvent.forEach(list => {
        for (let i = 0; i < list.length; i++) {
            for (let j = i + 1; j < list.length; j++) {
                const winId = list[i].competitorId;
                const loseId = list[j].competitorId;
                const wk = `${winId}>${loseId}`;
                h2hWins.set(wk, (h2hWins.get(wk) || 0) + 1);
                const pk = winId < loseId ? `${winId}-${loseId}` : `${loseId}-${winId}`;
                h2hTotal.set(pk, (h2hTotal.get(pk) || 0) + 1);
            }
        }
    });

    const pool: QuizQuestion[] = [];
    const isFocusedOrRegular = (cid: number) =>
        (focusCompetitorId !== null && cid === focusCompetitorId) || (profilesMap.get(cid)?.racesCount || 0) >= 5;

    // =========================================================================
    // A. RICH PALMARÈS & CAREER QUESTIONS (Easy, Medium, Legend)
    // =========================================================================
    for (const prof of allProfiles) {
        if (!isFocusedOrRegular(prof.id)) continue;

        // 1. Career Podiums (Easy: wide ±3-5 | Medium: ±2-3 | Legend: razor-close ±1-2)
        if (prof.racesCount >= 4) {
            const stepsByDiff: Record<QuizDifficulty, number[]> = {
                easy: [-6, -4, 4, 6, 9, -8],
                medium: [-4, -2, 2, 4, 6, -5],
                legend: [-2, -1, 1, 2, 3, -3],
            };
            (['easy', 'medium', 'legend'] as QuizDifficulty[]).forEach(diff => {
                const built = buildCloseNumberOptions(
                    prof.podiums,
                    0,
                    60,
                    stepsByDiff[diff],
                    v => `${v} podium${v > 1 ? 's' : ''}`
                );
                if (built) {
                    pool.push({
                        id: `${diff}-podiums-${prof.id}`,
                        difficulty: diff,
                        category: '🏅 Palmarès Podiums',
                        categoryColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
                        prompt: `Combien de podiums (Top 3) ${prof.firstName} compte-t-il en carrière ?`,
                        ...built,
                        explanation: `${prof.firstName} totalise ${prof.podiums} podium${prof.podiums > 1 ? 's' : ''} (dont ${prof.wins} victoire${prof.wins > 1 ? 's' : ''}) en ${prof.racesCount} courses.`,
                        subjectCompetitorIds: [prof.id],
                    });
                }
            });
        }

        // 2. Career Wins (Medium & Legend)
        if (prof.racesCount >= 5 && prof.wins >= 1) {
            (['medium', 'legend'] as QuizDifficulty[]).forEach(diff => {
                const steps = diff === 'legend' ? [-2, -1, 1, 2, 3] : [-4, -2, 2, 4, 6];
                const built = buildCloseNumberOptions(
                    prof.wins,
                    0,
                    40,
                    steps,
                    v => `${v} victoire${v > 1 ? 's' : ''}`
                );
                if (built) {
                    pool.push({
                        id: `${diff}-wins-${prof.id}`,
                        difficulty: diff,
                        category: '🥇 Palmarès Victoires',
                        categoryColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
                        prompt: `Combien de victoires officielles ${prof.firstName} a-t-il remportées en carrière ?`,
                        ...built,
                        explanation: `${prof.firstName} s'est imposé à ${prof.wins} reprise${prof.wins > 1 ? 's' : ''} en carrière.`,
                        subjectCompetitorIds: [prof.id],
                    });
                }
            });
        }

        // 3. Career Clean Shoots (0 faute) — Medium & Legend
        if (prof.racesCount >= 5) {
            const built = buildCloseNumberOptions(
                prof.cleanShoots,
                0,
                25,
                [-2, -1, 1, 2, 3],
                v => (v === 0 ? 'Aucun sans-faute' : `${v} sans-faute`)
            );
            if (built) {
                pool.push({
                    id: `leg-clean-${prof.id}`,
                    difficulty: 'legend',
                    category: '🎯 Palmarès Tir',
                    categoryColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                    prompt: `Combien de courses sans aucune faute au tir (10/10 ou 20/20) ${prof.firstName} a-t-il réalisées ?`,
                    ...built,
                    explanation: `${prof.firstName} compte ${prof.cleanShoots} course${prof.cleanShoots > 1 ? 's' : ''} avec 0 faute au tir.`,
                    subjectCompetitorIds: [prof.id],
                });
            }
        }

        // 4. Total Career Starts (Easy & Legend)
        if (prof.racesCount >= 5) {
            (['easy', 'legend'] as QuizDifficulty[]).forEach(diff => {
                const steps = diff === 'legend' ? [-3, -2, -1, 1, 2, 3] : [-7, -5, -3, 4, 6, 9];
                const built = buildCloseNumberOptions(
                    prof.racesCount,
                    1,
                    99,
                    steps,
                    v => `${v} courses`
                );
                if (built) {
                    pool.push({
                        id: `${diff}-starts-${prof.id}`,
                        difficulty: diff,
                        category: '❄️ Expérience',
                        categoryColor: 'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
                        prompt: `Combien de courses (hors relais) ${prof.firstName} a-t-il disputées dans toute la base ?`,
                        ...built,
                        explanation: `${prof.firstName} a pris ${prof.racesCount} départs officiels (${prof.podiums} podium${prof.podiums > 1 ? 's' : ''}).`,
                        subjectCompetitorIds: [prof.id],
                    });
                }
            });
        }

        // 5. Total Crystal Globes won (Medium & Legend)
        if (prof.totalGlobes >= 1) {
            const built = buildCloseNumberOptions(
                prof.totalGlobes,
                0,
                30,
                [-2, -1, 1, 2, 3],
                v => (v === 0 ? 'Aucun globe' : `${v} Globe${v > 1 ? 's' : ''}`)
            );
            if (built) {
                pool.push({
                    id: `leg-globes-${prof.id}`,
                    difficulty: 'legend',
                    category: '🔮 Palmarès Globes',
                    categoryColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
                    prompt: `Combien de Globes de Cristal au total (Gros + Petits) ${prof.firstName} a-t-il soulevés ?`,
                    ...built,
                    explanation: `${prof.firstName} possède ${prof.totalGlobes} Globe${prof.totalGlobes > 1 ? 's' : ''} (${prof.grosGlobes} Gros + ${prof.petitsGlobes} Petit${prof.petitsGlobes > 1 ? 's' : ''}).`,
                    subjectCompetitorIds: [prof.id],
                });
            }
        }

        // 6. Best Annual Super Classement Général rank (Easy & Medium)
        if (prof.bestAnnualGlobalRank) {
            const best = prof.bestAnnualGlobalRank;
            const built = buildCloseNumberOptions(
                best.rank,
                1,
                12,
                [-2, -1, 1, 2, 3],
                v => `${v}${v === 1 ? 'er' : 'e'}`
            );
            if (built) {
                pool.push({
                    id: `med-bestyearrank-${prof.id}`,
                    difficulty: 'medium',
                    category: '🌍 Super Classement',
                    categoryColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
                    prompt: `Quel est le meilleur classement final de ${prof.firstName} au Super Classement Général annuel ?`,
                    ...built,
                    explanation: `${prof.firstName} a atteint la ${best.rank}${best.rank === 1 ? 're' : 'e'} place mondiale lors de la saison ${best.year} (${best.points} pts).`,
                    subjectCompetitorIds: [prof.id],
                });
            }
        }

        // 7. Best Single-Race Rank (Easy — great for non-winners!)
        if (prof.bestRankEvent && prof.racesCount >= 4) {
            const built = buildCloseNumberOptions(
                prof.bestRank,
                1,
                8,
                [-2, -1, 1, 2, 3],
                v => `${v}${v === 1 ? 'er' : 'e'}`
            );
            if (built) {
                pool.push({
                    id: `easy-bestrank-${prof.id}`,
                    difficulty: 'easy',
                    category: '🏅 Meilleur Rang',
                    categoryColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
                    prompt: `Quel est le meilleur classement jamais atteint par ${prof.firstName} sur une course ?`,
                    ...built,
                    explanation: `${prof.firstName} a signé sa meilleure place (${prof.bestRank}${prof.bestRank === 1 ? 'er' : 'e'}) lors de "${prof.bestRankEvent.event.name}".`,
                    subjectCompetitorIds: [prof.id],
                });
            }
        }

        // 8. Yellow/Red Bib Carries (Legend)
        if (prof.yellowBibs >= 1) {
            const built = buildCloseNumberOptions(
                prof.yellowBibs,
                0,
                35,
                [-3, -2, -1, 1, 2, 4],
                v => `${v} course${v > 1 ? 's' : ''}`
            );
            if (built) {
                pool.push({
                    id: `leg-yellow-${prof.id}`,
                    difficulty: 'legend',
                    category: '💛 Dossard Jaune',
                    categoryColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
                    prompt: `Sur combien de courses ${prof.firstName} a-t-il pris le départ avec le Dossard Jaune de N°1 ?`,
                    ...built,
                    explanation: `${prof.firstName} a porté le Dossard Jaune au départ de ${prof.yellowBibs} course${prof.yellowBibs > 1 ? 's' : ''}.`,
                    subjectCompetitorIds: [prof.id],
                });
            }
        }

        // 9. Site-specific podium count (Legend)
        prof.podiumsByLoc.forEach((pCount, loc) => {
            if (pCount < 2) return;
            const built = buildCloseNumberOptions(
                pCount,
                0,
                30,
                [-2, -1, 1, 2, 3],
                v => `${v} podium${v > 1 ? 's' : ''}`
            );
            if (built) {
                pool.push({
                    id: `leg-locpod-${prof.id}-${loc}`,
                    difficulty: 'legend',
                    category: '📍 Palmarès Site',
                    categoryColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                    prompt: `Combien de podiums ${prof.firstName} a-t-il décrochés sur le site de ${loc} ?`,
                    ...built,
                    explanation: `${prof.firstName} compte ${pCount} podiums (dont ${prof.winsByLoc.get(loc) || 0} victoire${(prof.winsByLoc.get(loc) || 0) > 1 ? 's' : ''}) à ${loc}.`,
                    subjectCompetitorIds: [prof.id],
                });
            }
        });

        // 10. Career Shooting Accuracy (Medium: ±7-12% | Legend: ±4-6%, rounded to integer % — doable!)
        if (prof.totalShots >= 40) {
            const rounded = Math.round(prof.careerAccuracy);
            const medBuilt = buildCloseNumberOptions(rounded, 25, 100, [-12, -7, 7, 12, -16, 16], v => `${v}%`);
            if (medBuilt) {
                pool.push({
                    id: `med-acc-${prof.id}`,
                    difficulty: 'medium',
                    category: '🎯 Précision Tir',
                    categoryColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                    prompt: `Quelle est la précision moyenne en carrière de ${prof.firstName} au pas de tir ?`,
                    ...medBuilt,
                    explanation: `${prof.firstName} affiche ${prof.careerAccuracy.toFixed(1)}% de réussite (${prof.totalHits}/${prof.totalShots} cibles blanchies).`,
                    subjectCompetitorIds: [prof.id],
                });
            }

            // Legend: Prone vs Standing accuracy rounded to integer (±4-6%)
            if (prof.standShots >= 25) {
                const isProne = prof.id % 2 === 0;
                const val = Math.round(isProne ? prof.proneAccuracy : prof.standAccuracy);
                const label = isProne ? 'tir couché' : 'tir debout';
                const hits = isProne ? prof.proneHits : prof.standHits;
                const shots = isProne ? prof.proneShots : prof.standShots;
                const built = buildCloseNumberOptions(val, 20, 100, [-7, -4, 4, 7, -10, 10], v => `${v}%`);
                if (built) {
                    pool.push({
                        id: `leg-stance-${prof.id}`,
                        difficulty: 'legend',
                        category: '🎯 Spécialité Tir',
                        categoryColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
                        prompt: `En ${label}, quel est le pourcentage de réussite en carrière de ${prof.firstName} ?`,
                        ...built,
                        explanation: `En ${label}, ${prof.firstName} réussit ${(isProne ? prof.proneAccuracy : prof.standAccuracy).toFixed(1)}% (${hits}/${shots} cibles).`,
                        subjectCompetitorIds: [prof.id],
                    });
                }
            }
        }

        // 11. Favorite Site (Easy)
        if (allLocations.length >= 3 && prof.racesByLoc.size >= 2) {
            const sortedLocs = Array.from(prof.racesByLoc.entries()).sort((a, b) => b[1].length - a[1].length);
            if (sortedLocs[0][1].length > sortedLocs[1][1].length) {
                const favLoc = sortedLocs[0][0];
                const extraLocs = [...allLocations, 'Annecy', 'Les Contamines'];
                const built = buildOptions(favLoc, extraLocs);
                if (built) {
                    pool.push({
                        id: `easy-favloc-${prof.id}`,
                        difficulty: 'easy',
                        category: '📍 Terrain Fétiche',
                        categoryColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                        prompt: `Sur quel parcours ${prof.firstName} a-t-il disputé le plus grand nombre de courses ?`,
                        ...built,
                        explanation: `${prof.firstName} a pris ${sortedLocs[0][1].length} départs à ${favLoc} (sur ${prof.racesCount} courses).`,
                        subjectCompetitorIds: [prof.id],
                    });
                }
            }
        }
    }

    // =========================================================================
    // B. 4-WAY PALMARÈS COMPARISONS (Global Circuit Questions — Medium & Legend!)
    // =========================================================================
    const buildFourWayComparison = (
        idPrefix: string,
        diff: QuizDifficulty,
        category: string,
        categoryColor: string,
        promptText: string,
        candidates: AthleteProfile[],
        getVal: (p: AthleteProfile) => number,
        formatVal: (p: AthleteProfile, v: number) => string,
        countToGenerate = 4
    ) => {
        const eligible = candidates.filter(p => getVal(p) > 0);
        if (eligible.length < 4) return;
        for (let i = 0; i < countToGenerate; i++) {
            const group = shuffle(eligible).slice(0, 4).sort((a, b) => getVal(b) - getVal(a));
            // Must have a strictly unique winner in the 4-athlete group
            if (getVal(group[0]) <= getVal(group[1])) continue;
            const winner = group[0];
            const runnerUp = group[1];
            const opts = shuffle(group.map(p => p.firstName));
            pool.push({
                id: `${idPrefix}-${winner.id}-${i}`,
                difficulty: diff,
                category,
                categoryColor,
                prompt: promptText,
                options: opts,
                correctIndex: opts.indexOf(winner.firstName),
                explanation: `${winner.firstName} devance le groupe avec ${formatVal(winner, getVal(winner))} (devant ${runnerUp.firstName} : ${formatVal(runnerUp, getVal(runnerUp))}).`,
                answerCompetitorId: winner.id,
                subjectCompetitorIds: group.map(p => p.id),
                isGlobalCircuitQuestion: true,
            });
        }
    };

    buildFourWayComparison(
        'leg-cmp-pod',
        'legend',
        '🏅 Duel Palmarès',
        'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
        'Parmi ces 4 athlètes, qui compte le plus grand nombre de podiums en carrière ?',
        activeProfiles,
        p => p.podiums,
        (_, v) => `${v} podium${v > 1 ? 's' : ''}`,
        5
    );
    buildFourWayComparison(
        'leg-cmp-stand',
        'legend',
        '🎯 Duel Debout',
        'bg-blue-500/20 text-blue-300 border-blue-500/30',
        'Parmi ces 4 athlètes, qui affiche la meilleure précision au tir debout en carrière ?',
        activeProfiles.filter(p => p.standShots >= 25),
        p => Math.round(p.standAccuracy * 10) / 10,
        (_, v) => `${v.toFixed(1)}%`,
        5
    );
    buildFourWayComparison(
        'leg-cmp-prone',
        'legend',
        '🎯 Duel Couché',
        'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        'Parmi ces 4 athlètes, qui affiche la meilleure précision au tir couché en carrière ?',
        activeProfiles.filter(p => p.proneShots >= 25),
        p => Math.round(p.proneAccuracy * 10) / 10,
        (_, v) => `${v.toFixed(1)}%`,
        4
    );
    buildFourWayComparison(
        'med-cmp-starts',
        'medium',
        '❄️ Duel Expérience',
        'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
        'Parmi ces 4 athlètes, qui a disputé le plus grand nombre de courses officielles ?',
        activeProfiles,
        p => p.racesCount,
        (_, v) => `${v} courses`,
        4
    );
    buildFourWayComparison(
        'leg-cmp-clean',
        'legend',
        '🎯 Duel Sans-Faute',
        'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        'Parmi ces 4 athlètes, qui compte le plus de courses sans-faute (0 faute au tir) ?',
        activeProfiles,
        p => p.cleanShoots,
        (_, v) => `${v} sans-faute`,
        4
    );

    // =========================================================================
    // C. EVENT-BASED QUESTIONS (Clean, Doable — Who Won / Podium / Ski / Lap / Best Shooter)
    // =========================================================================
    racesByEvent.forEach((list, evId) => {
        const ev = eventMap.get(evId)!;
        const loc = ev.location || 'Feucherolles';
        const disc = DISCIPLINE_FR[ev.type || 'sprint'] || 'Course';
        const dateStr = fmtDateShort(ev.date);
        const participantNames = list.map(r => r.firstName);
        const eventDistractors = participantNames.length >= 4 ? participantNames : distractorNamesPool;

        // 1. [EASY] Winner of an event (Global Circuit Question)
        if (list.length >= 3) {
            const w = list[0];
            if (isFocusedOrRegular(w.competitorId)) {
                const built = buildOptions(w.firstName, eventDistractors);
                if (built) {
                    const gap2 = list[1] ? ` devant ${list[1].firstName} (+${(list[1].gapMs / 1000).toFixed(1)}s)` : '';
                    pool.push({
                        id: `easy-win-${evId}`,
                        difficulty: 'easy',
                        category: '🏆 Vainqueur',
                        categoryColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
                        prompt: `Qui a remporté "${ev.name}" (${disc} • ${loc}, ${dateStr}) ?`,
                        ...built,
                        explanation: `${w.firstName} s'est imposé en ${fmtTime(w.totalTime)} (${w.hits}/${w.totalShots})${gap2}.`,
                        answerCompetitorId: w.competitorId,
                        subjectCompetitorIds: [w.competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: true,
                    });
                }
            }
        }

        // 2. [EASY] Who finished on the Podium (2nd or 3rd spotlighted!)
        if (list.length >= 5) {
            const nonPodiumNames = list.slice(3).map(r => r.firstName);
            const extraNonPodium = distractorNamesPool.filter(n => !list.slice(0, 3).some(p => p.firstName === n));
            const safeDistractors = nonPodiumNames.length >= 3 ? nonPodiumNames : [...nonPodiumNames, ...extraNonPodium];

            for (const podiumIdx of [1, 2]) {
                const p = list[podiumIdx];
                if (!p || !isFocusedOrRegular(p.competitorId)) continue;
                const built = buildOptions(p.firstName, safeDistractors);
                if (built) {
                    pool.push({
                        id: `easy-pod-${evId}-${p.competitorId}`,
                        difficulty: 'easy',
                        category: '🏅 Podium',
                        categoryColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
                        prompt: `Parmi ces athlètes, lequel est monté sur le podium (Top 3) de "${ev.name}" (${loc}, ${dateStr}) ?`,
                        ...built,
                        explanation: `${p.firstName} a pris la ${p.rank}e place en ${fmtTime(p.totalTime)} (${p.hits}/${p.totalShots}).`,
                        answerCompetitorId: p.competitorId,
                        subjectCompetitorIds: [p.competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: true,
                    });
                }
            }
        }

        // 3. [EASY] Only Clean Shoot Hero in an event
        const cleanOnes = list.filter(r => r.errors === 0);
        const imperfectOnes = list.filter(r => r.errors > 0).map(r => r.firstName);
        if (cleanOnes.length === 1 && imperfectOnes.length >= 3) {
            const hero = cleanOnes[0];
            const built = buildOptions(hero.firstName, imperfectOnes);
            if (built) {
                pool.push({
                    id: `easy-clean-${evId}`,
                    difficulty: 'easy',
                    category: '🎯 Sans-Faute',
                    categoryColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                    prompt: `Sur "${ev.name}" (${dateStr}), qui est le seul athlète à avoir signé un sans-faute (${hero.hits}/${hero.totalShots}) ?`,
                    ...built,
                    explanation: `${hero.firstName} a réalisé un tir parfait (${hero.hits}/${hero.totalShots}) et terminé ${hero.rank}${hero.rank === 1 ? 'er' : 'e'}.`,
                    answerCompetitorId: hero.competitorId,
                    subjectCompetitorIds: [hero.competitorId],
                    eventId: evId,
                    isGlobalCircuitQuestion: true,
                });
            }
        }

        // 4. [MEDIUM & LEGEND] 2nd or 3rd place on an event
        if (list.length >= 4) {
            const second = list[1];
            const third = list[2];
            if (second && isFocusedOrRegular(second.competitorId)) {
                const others = participantNames.filter(n => n !== list[0].firstName);
                const built = buildOptions(second.firstName, others.length >= 4 ? others : distractorNamesPool.filter(n => n !== list[0].firstName));
                if (built) {
                    pool.push({
                        id: `med-2nd-${evId}`,
                        difficulty: 'medium',
                        category: '🥈 Dauphin',
                        categoryColor: 'bg-slate-400/20 text-slate-200 border-slate-400/30',
                        prompt: `Qui a terminé 2e (juste derrière ${list[0].firstName}) lors de "${ev.name}" (${loc}, ${dateStr}) ?`,
                        ...built,
                        explanation: `${second.firstName} a fini 2e à +${(second.gapMs / 1000).toFixed(1)}s de ${list[0].firstName} (${second.hits}/${second.totalShots}).`,
                        answerCompetitorId: second.competitorId,
                        subjectCompetitorIds: [second.competitorId, list[0].competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: true,
                    });
                }
            }
            if (third && isFocusedOrRegular(third.competitorId)) {
                const others = participantNames.filter(n => n !== list[0].firstName && n !== second.firstName);
                const built = buildOptions(third.firstName, others.length >= 4 ? others : distractorNamesPool.filter(n => n !== list[0].firstName && n !== second.firstName));
                if (built) {
                    pool.push({
                        id: `leg-3rd-${evId}`,
                        difficulty: 'legend',
                        category: '🥉 Podium',
                        categoryColor: 'bg-orange-500/20 text-orange-300 border-orange-500/30',
                        prompt: `Qui a pris la 3e place sur "${ev.name}" (${loc}, ${dateStr}) ?`,
                        ...built,
                        explanation: `${third.firstName} a complété le podium en ${fmtTime(third.totalTime)} (${third.hits}/${third.totalShots}).`,
                        answerCompetitorId: third.competitorId,
                        subjectCompetitorIds: [third.competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: true,
                    });
                }
            }
        }

        // 5. [MEDIUM] Fastest pure ski time in the event (WHO, not exact clock!)
        const withSki = list.filter(r => r.skiTime !== null);
        if (withSki.length >= 4) {
            const bestSki = [...withSki].sort((a, b) => (a.skiTime || 0) - (b.skiTime || 0))[0];
            if (isFocusedOrRegular(bestSki.competitorId)) {
                const built = buildOptions(bestSki.firstName, withSki.map(r => r.firstName));
                if (built) {
                    pool.push({
                        id: `med-ski-${evId}`,
                        difficulty: 'medium',
                        category: '🎿 Temps de Ski',
                        categoryColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
                        prompt: `Lors de "${ev.name}" (${loc}, ${dateStr}), qui a signé le meilleur temps de ski pur (hors tir) ?`,
                        ...built,
                        explanation: `${bestSki.firstName} a été le plus rapide sur les skis en ${fmtTime(bestSki.skiTime!)} (rang final : ${bestSki.rank}${bestSki.rank === 1 ? 'er' : 'e'}).`,
                        answerCompetitorId: bestSki.competitorId,
                        subjectCompetitorIds: [bestSki.competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: true,
                    });
                }
            }
        }

        // 6. [MEDIUM] Fastest lap in the event (WHO)
        const withLap = list.filter(r => r.bestLap !== null);
        if (withLap.length >= 4) {
            const bestLapRacer = [...withLap].sort((a, b) => a.bestLap!.time - b.bestLap!.time)[0];
            if (isFocusedOrRegular(bestLapRacer.competitorId)) {
                const built = buildOptions(bestLapRacer.firstName, withLap.map(r => r.firstName));
                if (built) {
                    pool.push({
                        id: `med-flap-${evId}`,
                        difficulty: 'medium',
                        category: '⚡ Tour Record',
                        categoryColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
                        prompt: `Sur "${ev.name}" (${loc}, ${dateStr}), qui a claqué le tour le plus rapide de la journée ?`,
                        ...built,
                        explanation: `${bestLapRacer.firstName} a signé le meilleur tour en ${fmtTime(bestLapRacer.bestLap!.time)} (Tour ${bestLapRacer.bestLap!.num}).`,
                        answerCompetitorId: bestLapRacer.competitorId,
                        subjectCompetitorIds: [bestLapRacer.competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: true,
                    });
                }
            }
        }

        // 7. [MEDIUM] Unique best shooter in the event (WHO)
        if (list.length >= 4) {
            const maxHits = Math.max(...list.map(r => r.hits));
            const bestShooters = list.filter(r => r.hits === maxHits);
            if (bestShooters.length === 1 && isFocusedOrRegular(bestShooters[0].competitorId)) {
                const bs = bestShooters[0];
                const built = buildOptions(bs.firstName, eventDistractors);
                if (built) {
                    pool.push({
                        id: `med-shooter-${evId}`,
                        difficulty: 'medium',
                        category: '🎯 Meilleur Tireur',
                        categoryColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                        prompt: `Sur "${ev.name}" (${dateStr}), qui a réalisé la meilleure copie au tir (${bs.hits}/${bs.totalShots}) ?`,
                        ...built,
                        explanation: `${bs.firstName} a dominé le pas de tir avec ${bs.hits}/${bs.totalShots} (${bs.accuracy.toFixed(0)}%).`,
                        answerCompetitorId: bs.competitorId,
                        subjectCompetitorIds: [bs.competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: true,
                    });
                }
            }
        }

        // 8. [MEDIUM] Focus-only shooting score of the FOCUSED athlete (never asked about someone else in focus mode!)
        if (focusCompetitorId !== null) {
            const r = list.find(x => x.competitorId === focusCompetitorId);
            if (r) {
                const built = buildCloseNumberOptions(
                    r.hits,
                    0,
                    r.totalShots,
                    [-3, -2, -1, 1, 2, 3],
                    v => `${v}/${r.totalShots}`
                );
                if (built) {
                    pool.push({
                        id: `med-score-${evId}-${r.competitorId}`,
                        difficulty: 'medium',
                        category: '🎯 Score au Tir',
                        categoryColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
                        prompt: `Quel score au tir ${r.firstName} a-t-il réalisé sur "${ev.name}" (${loc}, ${dateStr}) ?`,
                        ...built,
                        explanation: `${r.firstName} a signé ${r.hits}/${r.totalShots} (${r.errors} faute${r.errors > 1 ? 's' : ''}) et terminé ${r.rank}${r.rank === 1 ? 'er' : 'e'}.`,
                        subjectCompetitorIds: [r.competitorId],
                        eventId: evId,
                        isGlobalCircuitQuestion: false,
                    });
                }
            }
        }
    });

    // =========================================================================
    // D. GLOBES & SITE RECORDS (Global Circuit Questions — Easy, Medium, Legend)
    // =========================================================================
    for (const award of globes.allGlobes) {
        if (award.isTie || award.winners.length !== 1) continue;
        const w = award.winners[0];
        const wFirst = getFirstName(w.name);
        const built = buildOptions(wFirst, distractorNamesPool);
        if (!built) continue;

        if (award.type === 'gros' && award.category === 'global') {
            pool.push({
                id: `easy-globe-${award.year}`,
                difficulty: 'easy',
                category: '🌍 Gros Globe',
                categoryColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
                prompt: `Qui a remporté le Gros Globe de Cristal de la saison ${award.year} ?`,
                ...built,
                explanation: `${wFirst} a soulevé le Gros Globe ${award.year} avec ${award.points} points au général.`,
                answerCompetitorId: w.id,
                subjectCompetitorIds: [w.id],
                isGlobalCircuitQuestion: true,
            });
        } else if (award.type === 'petit' && award.location) {
            const label = award.discipline
                ? `Petit Globe ${DISCIPLINE_FR[award.discipline] || award.discipline} à ${award.location}`
                : `Globe du parcours de ${award.location}`;
            pool.push({
                id: `leg-pglobe-${award.id}`,
                difficulty: award.discipline ? 'legend' : 'medium',
                category: '🏆 Petit Globe',
                categoryColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
                prompt: `Qui a remporté le ${label} lors de la saison ${award.year} ?`,
                ...built,
                explanation: `${wFirst} a décroché ce globe en ${award.year} avec ${award.points} points.`,
                answerCompetitorId: w.id,
                subjectCompetitorIds: [w.id],
                isGlobalCircuitQuestion: true,
            });
        }
    }

    // Site lap records
    const siteLapRec = new Map<string, { time: number; compId: number; eventName: string; lapNum: number }>();
    racesByEvent.forEach((list, evId) => {
        const ev = eventMap.get(evId)!;
        const loc = ev.location || 'Feucherolles';
        for (const r of list) {
            if (r.bestLap) {
                const cur = siteLapRec.get(loc);
                if (!cur || r.bestLap.time < cur.time) {
                    siteLapRec.set(loc, { time: r.bestLap.time, compId: r.competitorId, eventName: ev.name, lapNum: r.bestLap.num });
                }
            }
        }
    });
    siteLapRec.forEach((rec, loc) => {
        const nm = compName.get(rec.compId);
        if (!nm) return;
        const built = buildOptions(nm, distractorNamesPool);
        if (built) {
            pool.push({
                id: `med-sitelap-${loc}`,
                difficulty: 'medium',
                category: '⚡ Record de Site',
                categoryColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
                prompt: `Qui détient le record absolu du tour le plus rapide sur le site de ${loc} ?`,
                ...built,
                explanation: `${nm} détient le record du tour à ${loc} en ${fmtTime(rec.time)} (Tour ${rec.lapNum} sur "${rec.eventName}").`,
                answerCompetitorId: rec.compId,
                subjectCompetitorIds: [rec.compId],
                isGlobalCircuitQuestion: true,
            });
        }
    });

    // =========================================================================
    // E. HEAD-TO-HEAD DUELS (Easy, Medium, Legend)
    // =========================================================================
    h2hTotal.forEach((total, pairKey) => {
        if (total < 4) return;
        const [aStr, bStr] = pairKey.split('-');
        const aId = Number(aStr);
        const bId = Number(bStr);
        if (!isFocusedOrRegular(aId) || !isFocusedOrRegular(bId)) return;

        const aWins = h2hWins.get(`${aId}>${bId}`) || 0;
        const bWins = h2hWins.get(`${bId}>${aId}`) || 0;
        if (aWins === bWins) return;

        const leaderId = aWins > bWins ? aId : bId;
        const otherId = aWins > bWins ? bId : aId;
        const lName = compName.get(leaderId) || '';
        const oName = compName.get(otherId) || '';
        const lWins = Math.max(aWins, bWins);
        const oWins = Math.min(aWins, bWins);

        if (lWins - oWins >= 2) {
            const correct = `${lName} mène le duel`;
            const opts = shuffle([
                correct,
                `${oName} mène le duel`,
                'Égalité parfaite entre les deux',
                'Ils ne se sont jamais affrontés',
            ]);
            pool.push({
                id: `easy-h2h-${pairKey}`,
                difficulty: 'easy',
                category: '⚔️ Face-à-Face',
                categoryColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
                prompt: `Sur leurs ${total} confrontations directes en course, qui a l'avantage entre ${lName} et ${oName} ?`,
                options: opts,
                correctIndex: opts.indexOf(correct),
                explanation: `${lName} mène ${lWins} à ${oWins} face à ${oName} sur leurs ${total} courses communes.`,
                answerCompetitorId: leaderId,
                subjectCompetitorIds: [aId, bId],
            });
        }

        {
            const correct = `${lName} mène (${lWins} à ${oWins})`;
            const w1 = `${oName} mène (${lWins} à ${oWins})`;
            const w2 = `Égalité (${Math.floor(total / 2)} à ${Math.ceil(total / 2)})`;
            const w3 = lWins === total
                ? `${lName} mène d'un fil (${Math.ceil(total / 2)} à ${Math.floor(total / 2)})`
                : `${lName} écrase (${total} à 0)`;
            const built = buildOptions(correct, [w1, w2, w3]);
            if (built) {
                pool.push({
                    id: `med-h2h-${pairKey}`,
                    difficulty: 'medium',
                    category: '⚔️ Duel Direct',
                    categoryColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
                    prompt: `Quel est le bilan des confrontations directes (${total} courses communes) entre ${lName} et ${oName} ?`,
                    ...built,
                    explanation: `Sur ${total} duels directs, ${lName} a devancé ${oName} à ${lWins} reprises contre ${oWins}.`,
                    answerCompetitorId: leaderId,
                    subjectCompetitorIds: [aId, bId],
                });
            }
        }

        if (total >= 6) {
            const correct = `${lName} ${lWins} - ${oWins} ${oName}`;
            const fakes: string[] = [];
            for (const delta of [-2, -1, 1, 2, 3, -3]) {
                const nl = lWins + delta;
                const no = total - nl;
                if (nl >= 0 && no >= 0 && nl !== lWins) {
                    fakes.push(`${lName} ${nl} - ${no} ${oName}`);
                }
            }
            const built = buildOptions(correct, fakes);
            if (built) {
                pool.push({
                    id: `leg-h2h-${pairKey}`,
                    difficulty: 'legend',
                    category: '⚔️ H2H Précis',
                    categoryColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
                    prompt: `Score exact des ${total} confrontations directes entre ${lName} et ${oName} ?`,
                    ...built,
                    explanation: `Bilan exact sur ${total} courses communes : ${lName} ${lWins} - ${oWins} ${oName}.`,
                    subjectCompetitorIds: [aId, bId],
                });
            }
        }
    });

    // =========================================================================
    // F. SMART SELECTION, ANTI-MONOPOLY & CLEAN FOCUS MODE
    // =========================================================================
    const diffOrder: Record<QuizDifficulty, QuizDifficulty[]> = {
        easy: ['easy', 'medium', 'legend'],
        medium: ['medium', 'easy', 'legend'],
        legend: ['legend', 'medium', 'easy'],
    };

    const pickFromCandidates = (
        candidates: QuizQuestion[],
        targetCount: number,
        maxPerAnswerAthlete: number,
        maxPerCategory: number,
        usedIds: Set<string>,
        usedEventIds: Set<number>,
        answerAthleteCount: Map<number, number>,
        categoryCount: Map<string, number>,
        allowSameEvent = false
    ): QuizQuestion[] => {
        const chosen: QuizQuestion[] = [];
        for (const q of shuffle(candidates)) {
            if (chosen.length >= targetCount) break;
            if (usedIds.has(q.id)) continue;
            if (!allowSameEvent && q.eventId !== undefined && usedEventIds.has(q.eventId)) continue;
            if ((categoryCount.get(q.category) || 0) >= maxPerCategory) continue;
            if (q.answerCompetitorId !== undefined) {
                if ((answerAthleteCount.get(q.answerCompetitorId) || 0) >= maxPerAnswerAthlete) continue;
            }

            chosen.push(q);
            usedIds.add(q.id);
            if (q.eventId !== undefined) usedEventIds.add(q.eventId);
            categoryCount.set(q.category, (categoryCount.get(q.category) || 0) + 1);
            if (q.answerCompetitorId !== undefined) {
                answerAthleteCount.set(q.answerCompetitorId, (answerAthleteCount.get(q.answerCompetitorId) || 0) + 1);
            }
        }
        return chosen;
    };

    const selected: QuizQuestion[] = [];
    const usedIds = new Set<string>();
    const usedEventIds = new Set<number>();
    const answerAthleteCount = new Map<number, number>();
    const categoryCount = new Map<string, number>();

    if (focusCompetitorId !== null) {
        // FOCUS ATHLETE MODE:
        // - 7 to 8 questions centered on focusCompetitorId (Palmarès + H2H + questions where focus athlete is the answer!)
        // - 2 to 3 non-focus questions ONLY from broad global circuit questions (NEVER ultra-specific personal stats of someone else!)
        const primaryPool = pool.filter(q => q.difficulty === difficulty);
        const fallbackPool = pool.filter(q => q.difficulty !== difficulty);

        const isAnswerFocus = (q: QuizQuestion) => q.answerCompetitorId === focusCompetitorId;
        const isSubjectFocus = (q: QuizQuestion) =>
            q.subjectCompetitorIds.includes(focusCompetitorId) && q.answerCompetitorId !== focusCompetitorId;
        const isSafeGlobalCurveball = (q: QuizQuestion) =>
            q.isGlobalCircuitQuestion === true &&
            !q.subjectCompetitorIds.includes(focusCompetitorId) &&
            q.answerCompetitorId !== focusCompetitorId;

        // 1) Up to 4 questions ABOUT the focused athlete (Palmarès: podiums, wins, clean shoots, globes, site podiums, shooting %, H2H)
        selected.push(
            ...pickFromCandidates(
                primaryPool.filter(isSubjectFocus),
                4,
                4,
                1,
                usedIds,
                usedEventIds,
                answerAthleteCount,
                categoryCount
            )
        );
        if (selected.length < 4) {
            selected.push(
                ...pickFromCandidates(
                    fallbackPool.filter(isSubjectFocus),
                    4 - selected.length,
                    4,
                    1,
                    usedIds,
                    usedEventIds,
                    answerAthleteCount,
                    categoryCount
                )
            );
        }

        // 2) Up to 4 questions where the focused athlete IS the right answer
        const targetFocusTotal = Math.min(8, count - 2);
        const needAnswer = Math.max(0, targetFocusTotal - selected.length);
        selected.push(
            ...pickFromCandidates(
                primaryPool.filter(isAnswerFocus),
                needAnswer,
                4,
                2,
                usedIds,
                usedEventIds,
                answerAthleteCount,
                categoryCount
            )
        );
        if (selected.length < targetFocusTotal) {
            selected.push(
                ...pickFromCandidates(
                    fallbackPool.filter(isAnswerFocus),
                    targetFocusTotal - selected.length,
                    4,
                    2,
                    usedIds,
                    usedEventIds,
                    answerAthleteCount,
                    categoryCount,
                    true
                )
            );
        }

        // 3) Remaining 2-3 questions: ONLY safe global circuit questions (Globes, site records, 4-way comparisons, big winners)
        const remaining = count - selected.length;
        if (remaining > 0) {
            selected.push(
                ...pickFromCandidates(
                    primaryPool.filter(isSafeGlobalCurveball),
                    remaining,
                    1,
                    1,
                    usedIds,
                    usedEventIds,
                    answerAthleteCount,
                    categoryCount
                )
            );
        }
        if (selected.length < count) {
            selected.push(
                ...pickFromCandidates(
                    fallbackPool.filter(isSafeGlobalCurveball),
                    count - selected.length,
                    1,
                    2,
                    usedIds,
                    usedEventIds,
                    answerAthleteCount,
                    categoryCount,
                    true
                )
            );
        }
    } else {
        // BALANCED GENERAL MODE: strictly cap EVERY athlete to MAX 1 right-answer appearance!
        const sortedDiffs = diffOrder[difficulty];
        const topWinnerId = [...allProfiles].sort((a, b) => b.wins - a.wins)[0]?.id;

        for (const d of sortedDiffs) {
            if (selected.length >= count) break;
            const cands = pool.filter(q => q.difficulty === d);
            const nonTopFirst = [
                ...shuffle(cands.filter(q => q.answerCompetitorId !== topWinnerId)),
                ...shuffle(cands.filter(q => q.answerCompetitorId === topWinnerId)),
            ];
            for (const q of nonTopFirst) {
                if (selected.length >= count) break;
                if (usedIds.has(q.id)) continue;
                if (q.eventId !== undefined && usedEventIds.has(q.eventId)) continue;
                if ((categoryCount.get(q.category) || 0) >= 2) continue;
                if (q.answerCompetitorId !== undefined && (answerAthleteCount.get(q.answerCompetitorId) || 0) >= 1) continue;

                selected.push(q);
                usedIds.add(q.id);
                if (q.eventId !== undefined) usedEventIds.add(q.eventId);
                categoryCount.set(q.category, (categoryCount.get(q.category) || 0) + 1);
                if (q.answerCompetitorId !== undefined) {
                    answerAthleteCount.set(q.answerCompetitorId, (answerAthleteCount.get(q.answerCompetitorId) || 0) + 1);
                }
            }
        }

        if (selected.length < count) {
            selected.push(
                ...pickFromCandidates(
                    pool,
                    count - selected.length,
                    2,
                    3,
                    usedIds,
                    usedEventIds,
                    answerAthleteCount,
                    categoryCount,
                    true
                )
            );
        }
    }

    return shuffle(selected).slice(0, count);
}
