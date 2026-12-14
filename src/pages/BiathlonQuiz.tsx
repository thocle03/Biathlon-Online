import { useState, useEffect, useMemo } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db, type BiathlonEvent, type Competitor, type Race } from '../db/db';
import { getFirstName } from '../utils/formatName';
import { computeAllGlobes } from '../utils/globes';
import {
    HelpCircle,
    Trophy,
    Flame,
    CheckCircle2,
    XCircle,
    ArrowRight,
    RotateCcw,
    Sparkles,
    Award,
    Brain,
} from 'lucide-react';
import clsx from 'clsx';
// @ts-ignore
import confetti from 'canvas-confetti';

interface QuizQuestion {
    id: string;
    category: string;
    categoryColor: string;
    prompt: string;
    options: string[];
    correctIndex: number;
    explanation: string;
}

interface StoredQuizStats {
    bestScore: number;
    gamesPlayed: number;
    bestStreak: number;
}

const STORAGE_KEY = 'biathlon_online_quiz_stats_v1';

function loadQuizStats(): StoredQuizStats {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return { bestScore: 0, gamesPlayed: 0, bestStreak: 0 };
        const parsed = JSON.parse(raw);
        return {
            bestScore: Number(parsed.bestScore) || 0,
            gamesPlayed: Number(parsed.gamesPlayed) || 0,
            bestStreak: Number(parsed.bestStreak) || 0,
        };
    } catch {
        return { bestScore: 0, gamesPlayed: 0, bestStreak: 0 };
    }
}

function saveQuizStats(stats: StoredQuizStats) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
        // ignore storage errors
    }
}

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
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

function buildOptions(correct: string, pool: string[]): { options: string[]; correctIndex: number } | null {
    const uniqueDistractors = shuffle(Array.from(new Set(pool.filter(p => p && p !== correct))));
    if (uniqueDistractors.length < 3) return null;
    const raw = shuffle([correct, ...uniqueDistractors.slice(0, 3)]);
    return { options: raw, correctIndex: raw.indexOf(correct) };
}

const DISCIPLINE_FR: Record<string, string> = {
    sprint: 'Sprint',
    pursuit: 'Poursuite',
    individual: 'Individuel',
    relay: 'Relais',
};

function generateQuestionPool(
    competitors: Competitor[],
    events: BiathlonEvent[],
    races: Race[]
): QuizQuestion[] {
    const compName = new Map<number, string>();
    competitors.forEach(c => {
        if (c.id !== undefined) compName.set(c.id, getFirstName(c.name) || c.name);
    });
    const allNames = Array.from(new Set(Array.from(compName.values())));
    const eventMap = new Map<number, BiathlonEvent>();
    events.forEach(e => {
        if (e.id !== undefined) eventMap.set(e.id, e);
    });

    const nonRelayEvents = events.filter(e => e.type !== 'relay' && e.id !== undefined);
    const racesByEvent = new Map<number, Race[]>();
    races.forEach(r => {
        if (!r.totalTime || r.totalTime <= 0) return;
        const list = racesByEvent.get(r.eventId) || [];
        list.push(r);
        racesByEvent.set(r.eventId, list);
    });
    racesByEvent.forEach(list => list.sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0)));

    const questions: QuizQuestion[] = [];

    // -----------------------------------------------------------------------
    // Archetype 1: Site fastest lap records
    // -----------------------------------------------------------------------
    const bestLapByLoc = new Map<string, { time: number; compId: number; eventName: string; lapNum: number }>();
    for (const r of races) {
        const ev = eventMap.get(r.eventId);
        if (!ev || ev.type === 'relay' || !r.splits) continue;
        const loc = ev.location || 'Feucherolles';
        const s = r.splits;
        const start = s.start || 0;
        const isInd = ev.type === 'individual';
        const laps: { num: number; t: number | null }[] = [];
        const l1 = getDuration(s.lap1, start);
        if (l1) laps.push({ num: 1, t: l1 });
        if (s.shoot1 && s.lap2) {
            const d = getDuration(s.lap2, s.shoot1);
            if (d) laps.push({ num: 2, t: d });
        }
        if (isInd) {
            if (s.shoot2 && s.lap3) {
                const d = getDuration(s.lap3, s.shoot2);
                if (d) laps.push({ num: 3, t: d });
            }
            if (s.shoot3 && s.lap4) {
                const d = getDuration(s.lap4, s.shoot3);
                if (d) laps.push({ num: 4, t: d });
            }
            if (s.shoot4 && s.finish) {
                const d = getDuration(s.finish, s.shoot4);
                if (d) laps.push({ num: 5, t: d });
            }
        } else if (s.shoot2 && s.finish) {
            const d = getDuration(s.finish, s.shoot2);
            if (d) laps.push({ num: 3, t: d });
        }

        for (const lap of laps) {
            if (lap.t && lap.t > 10000) {
                const cur = bestLapByLoc.get(loc);
                if (!cur || lap.t < cur.time) {
                    bestLapByLoc.set(loc, { time: lap.t, compId: r.competitorId, eventName: ev.name, lapNum: lap.num });
                }
            }
        }
    }

    bestLapByLoc.forEach((rec, loc) => {
        const winnerName = compName.get(rec.compId);
        if (!winnerName) return;
        const built = buildOptions(winnerName, allNames);
        if (!built) return;
        questions.push({
            id: `lap-rec-${loc}`,
            category: '⚡ Record de Vitesse',
            categoryColor: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
            prompt: `Qui détient le record absolu du tour le plus rapide sur le site de ${loc} ?`,
            ...built,
            explanation: `${winnerName} détient le record du tour à ${loc} en ${fmtTime(rec.time)} (Tour ${rec.lapNum} lors de "${rec.eventName}").`,
        });
    });

    // -----------------------------------------------------------------------
    // Archetype 2: Winner of a notable event
    // -----------------------------------------------------------------------
    const richEvents = shuffle(
        nonRelayEvents.filter(ev => (racesByEvent.get(ev.id!)?.length || 0) >= 4)
    ).slice(0, 6);

    for (const ev of richEvents) {
        const list = racesByEvent.get(ev.id!) || [];
        const winner = list[0];
        const wName = compName.get(winner.competitorId);
        if (!wName) continue;
        const participants = list.map(r => compName.get(r.competitorId) || '').filter(Boolean);
        const built = buildOptions(wName, participants.length >= 4 ? participants : allNames);
        if (!built) continue;
        const dateStr = new Date(ev.date).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
        const disc = DISCIPLINE_FR[ev.type || 'sprint'] || 'Course';
        const gap2 = list[1] ? ` (+${(((list[1].totalTime || 0) - (winner.totalTime || 0)) / 1000).toFixed(1)}s sur ${compName.get(list[1].competitorId)})` : '';
        questions.push({
            id: `winner-${ev.id}`,
            category: '🏆 Vainqueur de Course',
            categoryColor: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
            prompt: `Qui a remporté "${ev.name}" (${disc} • ${ev.location || 'Feucherolles'}, ${dateStr}) ?`,
            ...built,
            explanation: `${wName} s'est imposé en ${fmtTime(winner.totalTime || 0)}${gap2}.`,
        });
    }

    // -----------------------------------------------------------------------
    // Archetype 3: Gros Globe winners of past seasons
    // -----------------------------------------------------------------------
    const globes = computeAllGlobes(competitors, events, races);
    for (const award of globes.allGlobes) {
        if (award.type === 'gros' && award.category === 'global' && !award.isTie && award.winners.length === 1) {
            const wName = getFirstName(award.winners[0].name);
            const built = buildOptions(wName, allNames);
            if (!built) continue;
            questions.push({
                id: `globe-${award.year}`,
                category: '🌍 Globe de Cristal',
                categoryColor: 'bg-yellow-500/20 text-yellow-300 border-yellow-500/30',
                prompt: `Qui a soulevé le Gros Globe de Cristal au terme de la saison ${award.year} ?`,
                ...built,
                explanation: `${wName} a remporté le Gros Globe ${award.year} avec ${award.points} points au classement général.`,
            });
        }
    }

    // -----------------------------------------------------------------------
    // Archetype 4: Most wins on a specific site
    // -----------------------------------------------------------------------
    const winsByLoc = new Map<string, Map<number, number>>();
    for (const ev of nonRelayEvents) {
        const list = racesByEvent.get(ev.id!) || [];
        if (list.length < 2) continue;
        const loc = ev.location || 'Feucherolles';
        const wId = list[0].competitorId;
        if (!winsByLoc.has(loc)) winsByLoc.set(loc, new Map());
        const m = winsByLoc.get(loc)!;
        m.set(wId, (m.get(wId) || 0) + 1);
    }

    winsByLoc.forEach((counts, loc) => {
        const sorted = Array.from(counts.entries()).sort((a, b) => b[1] - a[1]);
        if (sorted.length >= 2 && sorted[0][1] > sorted[1][1] && sorted[0][1] >= 2) {
            const kingName = compName.get(sorted[0][0]);
            if (!kingName) return;
            const built = buildOptions(kingName, allNames);
            if (!built) return;
            questions.push({
                id: `king-${loc}`,
                category: '📍 Maître des Lieux',
                categoryColor: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
                prompt: `Quel athlète compte le plus grand nombre de victoires sur le parcours de ${loc} ?`,
                ...built,
                explanation: `${kingName} règne sur ${loc} avec ${sorted[0][1]} victoire${sorted[0][1] > 1 ? 's' : ''} (devant ${compName.get(sorted[1][0])} avec ${sorted[1][1]}).`,
            });
        }
    });

    // -----------------------------------------------------------------------
    // Archetype 5: Shooting accuracy on a specific race
    // -----------------------------------------------------------------------
    const shotCandidates = shuffle(
        nonRelayEvents.filter(ev => (racesByEvent.get(ev.id!)?.length || 0) >= 3)
    ).slice(0, 4);

    for (const ev of shotCandidates) {
        const list = racesByEvent.get(ev.id!) || [];
        const pick = list[0]; // winner's shooting score is memorable!
        const pName = compName.get(pick.competitorId);
        if (!pName) continue;
        const isInd = ev.type === 'individual';
        const totalShots = isInd ? 20 : 10;
        const errors = isInd
            ? (pick.shooting1?.errors || 0) + (pick.shooting2?.errors || 0) + (pick.shooting3?.errors || 0) + (pick.shooting4?.errors || 0)
            : (pick.shooting1?.errors || 0) + (pick.shooting2?.errors || 0);
        const hits = Math.max(0, totalShots - errors);
        const correctStr = `${hits}/${totalShots}`;
        const fakePool: string[] = [];
        for (let delta = -3; delta <= 3; delta++) {
            const h = hits + delta;
            if (delta !== 0 && h >= 0 && h <= totalShots) fakePool.push(`${h}/${totalShots}`);
        }
        const built = buildOptions(correctStr, fakePool);
        if (!built) continue;
        const dateStr = new Date(ev.date).toLocaleDateString('fr-FR', { month: 'short', year: 'numeric' });
        questions.push({
            id: `shoot-${ev.id}-${pick.competitorId}`,
            category: '🎯 Pas de Tir',
            categoryColor: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
            prompt: `Quel score au tir ${pName} a-t-il réalisé pour gagner "${ev.name}" (${dateStr}) ?`,
            ...built,
            explanation: `${pName} a blanchi ${hits} cibles sur ${totalShots} (${errors} faute${errors > 1 ? 's' : ''}) lors de cette victoire.`,
        });
    }

    // -----------------------------------------------------------------------
    // Archetype 6: Fastest pure ski time in a race (where skier != winner is extra spicy!)
    // -----------------------------------------------------------------------
    const skiCandidates: { ev: BiathlonEvent; skiKingId: number; skiTime: number; participants: string[]; isTwist: boolean }[] = [];
    for (const ev of nonRelayEvents) {
        const list = racesByEvent.get(ev.id!) || [];
        if (list.length < 4) continue;
        const isInd = ev.type === 'individual';
        let best: { compId: number; time: number } | null = null;
        for (const r of list) {
            if (!r.splits) continue;
            const s = r.splits;
            const start = s.start || 0;
            const laps: number[] = [];
            const l1 = getDuration(s.lap1, start);
            if (l1) laps.push(l1);
            if (s.shoot1 && s.lap2) {
                const d = getDuration(s.lap2, s.shoot1);
                if (d) laps.push(d);
            }
            if (isInd) {
                if (s.shoot2 && s.lap3) { const d = getDuration(s.lap3, s.shoot2); if (d) laps.push(d); }
                if (s.shoot3 && s.lap4) { const d = getDuration(s.lap4, s.shoot3); if (d) laps.push(d); }
                if (s.shoot4 && s.finish) { const d = getDuration(s.finish, s.shoot4); if (d) laps.push(d); }
            } else if (s.shoot2 && s.finish) {
                const d = getDuration(s.finish, s.shoot2);
                if (d) laps.push(d);
            }
            const expected = isInd ? 5 : 3;
            if (laps.length === expected) {
                const sum = laps.reduce((a, b) => a + b, 0);
                if (!best || sum < best.time) best = { compId: r.competitorId, time: sum };
            }
        }
        if (best) {
            skiCandidates.push({
                ev,
                skiKingId: best.compId,
                skiTime: best.time,
                participants: list.map(r => compName.get(r.competitorId) || '').filter(Boolean),
                isTwist: best.compId !== list[0].competitorId,
            });
        }
    }

    const pickedSki = [
        ...shuffle(skiCandidates.filter(c => c.isTwist)).slice(0, 2),
        ...shuffle(skiCandidates.filter(c => !c.isTwist)).slice(0, 1),
    ];

    for (const item of pickedSki) {
        const kName = compName.get(item.skiKingId);
        if (!kName) continue;
        const built = buildOptions(kName, item.participants.length >= 4 ? item.participants : allNames);
        if (!built) continue;
        questions.push({
            id: `ski-${item.ev.id}`,
            category: '🎿 Fusée sur les Skis',
            categoryColor: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
            prompt: `Lors de "${item.ev.name}" (${item.ev.location || 'Feucherolles'}), qui a signé le meilleur temps de ski pur (hors tir) ?`,
            ...built,
            explanation: `${kName} a été le plus rapide sur les skis avec un cumul de ${fmtTime(item.skiTime)} hors pas de tir.`,
        });
    }

    // -----------------------------------------------------------------------
    // Archetype 7: Career records (Clean shoots, Total podiums, Total starts)
    // -----------------------------------------------------------------------
    const cleanShoots = new Map<number, number>();
    const totalPodiums = new Map<number, number>();
    const totalStarts = new Map<number, number>();

    for (const ev of nonRelayEvents) {
        const list = racesByEvent.get(ev.id!) || [];
        const isInd = ev.type === 'individual';
        list.forEach((r, idx) => {
            totalStarts.set(r.competitorId, (totalStarts.get(r.competitorId) || 0) + 1);
            if (idx < 3) totalPodiums.set(r.competitorId, (totalPodiums.get(r.competitorId) || 0) + 1);
            const errors = isInd
                ? (r.shooting1?.errors || 0) + (r.shooting2?.errors || 0) + (r.shooting3?.errors || 0) + (r.shooting4?.errors || 0)
                : (r.shooting1?.errors || 0) + (r.shooting2?.errors || 0);
            if (errors === 0) {
                cleanShoots.set(r.competitorId, (cleanShoots.get(r.competitorId) || 0) + 1);
            }
        });
    }

    const addLeaderQuestion = (
        id: string,
        map: Map<number, number>,
        category: string,
        categoryColor: string,
        prompt: string,
        unit: string
    ) => {
        const sorted = Array.from(map.entries()).sort((a, b) => b[1] - a[1]);
        if (sorted.length >= 2 && sorted[0][1] > sorted[1][1] && sorted[0][1] >= 2) {
            const leader = compName.get(sorted[0][0]);
            if (!leader) return;
            const built = buildOptions(leader, allNames);
            if (!built) return;
            questions.push({
                id,
                category,
                categoryColor,
                prompt,
                ...built,
                explanation: `${leader} mène la danse avec ${sorted[0][1]} ${unit} (devant ${compName.get(sorted[1][0])} avec ${sorted[1][1]}).`,
            });
        }
    };

    addLeaderQuestion(
        'career-clean',
        cleanShoots,
        '🎯 Sniper en Carrière',
        'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
        'Quel athlète totalise le plus grand nombre de courses avec 0 faute au tir (sans-faute) ?',
        'sans-faute'
    );
    addLeaderQuestion(
        'career-podiums',
        totalPodiums,
        '🏅 Régularité',
        'bg-amber-500/20 text-amber-300 border-amber-500/30',
        'Quel athlète cumule le plus grand nombre de podiums toutes courses confondues ?',
        'podiums'
    );
    addLeaderQuestion(
        'career-starts',
        totalStarts,
        '❄️ Fidèle au Poste',
        'bg-indigo-500/20 text-indigo-300 border-indigo-500/30',
        'Quel athlète a pris le plus grand nombre de départs en carrière dans la base ?',
        'courses disputées'
    );

    // -----------------------------------------------------------------------
    // Archetype 8: Head-to-Head Nemesis
    // -----------------------------------------------------------------------
    const h2hWins = new Map<string, number>();
    const h2hTotal = new Map<string, number>();
    for (const ev of nonRelayEvents) {
        const list = racesByEvent.get(ev.id!) || [];
        for (let i = 0; i < list.length; i++) {
            for (let j = i + 1; j < list.length; j++) {
                const winId = list[i].competitorId;
                const loseId = list[j].competitorId;
                const k = `${winId}>${loseId}`;
                h2hWins.set(k, (h2hWins.get(k) || 0) + 1);
                const pair = winId < loseId ? `${winId}-${loseId}` : `${loseId}-${winId}`;
                h2hTotal.set(pair, (h2hTotal.get(pair) || 0) + 1);
            }
        }
    }

    const h2hPairs = shuffle(Array.from(h2hTotal.entries()).filter(([, count]) => count >= 5)).slice(0, 3);
    for (const [pair, total] of h2hPairs) {
        const [aStr, bStr] = pair.split('-');
        const aId = Number(aStr);
        const bId = Number(bStr);
        const aWins = h2hWins.get(`${aId}>${bId}`) || 0;
        const bWins = h2hWins.get(`${bId}>${aId}`) || 0;
        if (aWins === bWins) continue;
        const leaderId = aWins > bWins ? aId : bId;
        const otherId = aWins > bWins ? bId : aId;
        const leaderName = compName.get(leaderId);
        const otherName = compName.get(otherId);
        if (!leaderName || !otherName) continue;
        const lWins = Math.max(aWins, bWins);
        const oWins = Math.min(aWins, bWins);

        // 4 clean numeric options for the duel score!
        const correctScore = `${leaderName} mène (${lWins} à ${oWins})`;
        const wrong1 = `${otherName} mène (${lWins} à ${oWins})`;
        const wrong2 = `Égalité parfaite (${Math.floor(total / 2)} partout)`;
        const wrong3 = `${leaderName} écrase (${total} à 0)`;
        const altWrong3 = `${otherName} mène d'un fil (${Math.ceil(total / 2)} à ${Math.floor(total / 2)})`;
        const pool = [wrong1, wrong2, lWins === total ? altWrong3 : wrong3];
        const raw = shuffle([correctScore, ...pool]);

        questions.push({
            id: `h2h-${pair}`,
            category: '⚔️ Face-à-Face',
            categoryColor: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
            prompt: `Dans les confrontations directes (${total} courses communes), quel est le bilan entre ${leaderName} et ${otherName} ?`,
            options: raw,
            correctIndex: raw.indexOf(correctScore),
            explanation: `Sur ${total} confrontations directes, ${leaderName} a terminé devant ${otherName} à ${lWins} reprises contre ${oWins}.`,
        });
    }

    return shuffle(questions).slice(0, 10);
}

export const BiathlonQuiz = () => {
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const events = useLiveQuery(() => db.events.toArray());
    const races = useLiveQuery(() => db.races.toArray());

    const [seed, setSeed] = useState(0);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const [streak, setStreak] = useState(0);
    const [maxStreak, setMaxStreak] = useState(0);
    const [answersLog, setAnswersLog] = useState<{ prompt: string; correct: boolean; rightAnswer: string }[]>([]);
    const [finished, setFinished] = useState(false);
    const [stats, setStats] = useState<StoredQuizStats>(loadQuizStats);

    const questions = useMemo(() => {
        if (!competitors || !events || !races) return [];
        return generateQuestionPool(competitors, events, races);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [competitors, events, races, seed]);

    const currentQuestion = questions[currentIdx];

    const handleSelect = (optIdx: number) => {
        if (selectedOption !== null || !currentQuestion) return;
        setSelectedOption(optIdx);
        const isCorrect = optIdx === currentQuestion.correctIndex;
        if (isCorrect) {
            setScore(s => s + 1);
            setStreak(st => {
                const next = st + 1;
                setMaxStreak(ms => Math.max(ms, next));
                return next;
            });
        } else {
            setStreak(0);
        }
        setAnswersLog(prev => [
            ...prev,
            {
                prompt: currentQuestion.prompt,
                correct: isCorrect,
                rightAnswer: currentQuestion.options[currentQuestion.correctIndex],
            },
        ]);
    };

    const handleNext = () => {
        if (currentIdx + 1 >= questions.length) {
            setFinished(true);
            const finalScore = score;
            const nextStats: StoredQuizStats = {
                bestScore: Math.max(stats.bestScore, finalScore),
                gamesPlayed: stats.gamesPlayed + 1,
                bestStreak: Math.max(stats.bestStreak, maxStreak),
            };
            setStats(nextStats);
            saveQuizStats(nextStats);
        } else {
            setCurrentIdx(i => i + 1);
            setSelectedOption(null);
        }
    };

    useEffect(() => {
        if (finished && questions.length > 0 && score >= Math.ceil(questions.length * 0.8)) {
            confetti({
                particleCount: 120,
                spread: 80,
                origin: { y: 0.55 },
            });
        }
    }, [finished, score, questions.length]);

    const handleRestart = () => {
        setSeed(s => s + 1);
        setCurrentIdx(0);
        setSelectedOption(null);
        setScore(0);
        setStreak(0);
        setMaxStreak(0);
        setAnswersLog([]);
        setFinished(false);
    };

    const getRankBadge = (sc: number, total: number) => {
        const pct = total > 0 ? sc / total : 0;
        if (pct === 1) return { title: '👑 Légende du Pas de Tir', color: 'text-yellow-300', desc: 'Un sans-faute absolu ! Tu connais l’historique mieux que la base de données.' };
        if (pct >= 0.8) return { title: '🥇 Maître Biathlète', color: 'text-emerald-300', desc: 'Impressionnant ! Un vrai expert du circuit.' };
        if (pct >= 0.6) return { title: '🎯 Tireur Solide', color: 'text-cyan-300', desc: 'Belle culture biathlon, encore un petit effort pour le Globe !' };
        if (pct >= 0.4) return { title: '🎿 En Échauffement', color: 'text-amber-300', desc: 'Quelques erreurs au tir debout, mais tu es dans le coup.' };
        return { title: '❄️ Tour de Pénalité !', color: 'text-rose-300', desc: 'Direction l’anneau de pénalité… Relance une manche pour te refaire !' };
    };

    if (!competitors || !events || !races) {
        return <div className="p-8 text-slate-400">Préparation du Quiz Biathlon...</div>;
    }

    if (questions.length === 0) {
        return (
            <div className="glass-panel p-10 rounded-3xl text-center space-y-4">
                <HelpCircle className="w-12 h-12 text-slate-500 mx-auto" />
                <h1 className="text-2xl font-bold text-white">Pas encore assez de données pour le Quiz</h1>
                <p className="text-slate-400 text-sm">Ajoutez quelques courses et résultats pour débloquer les questions automatiques.</p>
            </div>
        );
    }

    return (
        <div className="max-w-4xl mx-auto space-y-8 pb-16">
            {/* Hero Header */}
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-950/90 via-slate-900 to-cyan-950/80 p-6 sm:p-8 shadow-2xl">
                <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-cyan-500/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-indigo-500/20 blur-3xl" />

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-black uppercase tracking-widest mb-3">
                            <Brain className="w-3.5 h-3.5" />
                            <span>Mini-Jeu Interactif • 100% Vraies Stats</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                            Quiz Biathlon
                        </h1>
                        <p className="text-slate-300 text-sm mt-1.5">
                            Testez vos connaissances sur les records, globes, duels et courses du groupe ({events.length} événements analysés).
                        </p>
                    </div>

                    <div className="flex items-center gap-3 shrink-0">
                        <div className="px-4 py-3 rounded-2xl bg-slate-950/60 border border-yellow-500/30 text-center">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-yellow-400">Record</div>
                            <div className="text-2xl font-black font-mono text-white">
                                {stats.bestScore}/{questions.length}
                            </div>
                        </div>
                        <div className="px-4 py-3 rounded-2xl bg-slate-950/60 border border-white/10 text-center">
                            <div className="text-[10px] font-bold uppercase tracking-wider text-slate-400">Parties</div>
                            <div className="text-2xl font-black font-mono text-cyan-300">{stats.gamesPlayed}</div>
                        </div>
                    </div>
                </div>
            </div>

            {!finished && currentQuestion ? (
                <div className="space-y-6">
                    {/* HUD: Progress + Score + Streak */}
                    <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-3">
                        <div className="flex items-center justify-between text-sm">
                            <span className="font-bold text-slate-300">
                                Question <span className="text-white font-black">{currentIdx + 1}</span> / {questions.length}
                            </span>
                            <div className="flex items-center gap-4">
                                <span className={clsx(
                                    'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black border',
                                    streak >= 2
                                        ? 'bg-orange-500/20 text-orange-300 border-orange-500/40 animate-pulse'
                                        : 'bg-white/5 text-slate-400 border-white/10'
                                )}>
                                    <Flame className="w-3.5 h-3.5" />
                                    Série {streak}
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-mono font-black text-emerald-400">
                                    <Trophy className="w-4 h-4" />
                                    {score} pt{score > 1 ? 's' : ''}
                                </span>
                            </div>
                        </div>
                        <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                                className="h-full rounded-full bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500 transition-all duration-300"
                                style={{ width: `${((currentIdx + (selectedOption !== null ? 1 : 0)) / questions.length) * 100}%` }}
                            />
                        </div>
                    </div>

                    {/* Question Card */}
                    <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-white/10 shadow-2xl space-y-6">
                        <div className="flex items-center justify-between gap-2">
                            <span className={clsx('px-3 py-1 rounded-full text-xs font-black border', currentQuestion.categoryColor)}>
                                {currentQuestion.category}
                            </span>
                        </div>

                        <h2 className="text-xl sm:text-2xl font-black text-white leading-snug">
                            {currentQuestion.prompt}
                        </h2>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                            {currentQuestion.options.map((opt, idx) => {
                                const isAnswered = selectedOption !== null;
                                const isChosen = selectedOption === idx;
                                const isRight = idx === currentQuestion.correctIndex;
                                const letter = ['A', 'B', 'C', 'D'][idx];

                                let btnClass = 'bg-slate-800/70 hover:bg-slate-800 border-white/10 hover:border-cyan-400/50 text-white';
                                if (isAnswered) {
                                    if (isRight) {
                                        btnClass = 'bg-emerald-500/20 border-emerald-400 text-emerald-200 ring-2 ring-emerald-400/30';
                                    } else if (isChosen && !isRight) {
                                        btnClass = 'bg-rose-500/20 border-rose-400 text-rose-200';
                                    } else {
                                        btnClass = 'bg-slate-900/50 border-white/5 text-slate-500 opacity-60';
                                    }
                                }

                                return (
                                    <button
                                        key={idx}
                                        type="button"
                                        disabled={isAnswered}
                                        onClick={() => handleSelect(idx)}
                                        className={clsx(
                                            'group flex items-center justify-between gap-3 p-4 rounded-2xl border text-left transition-all',
                                            !isAnswered && 'active:scale-[0.98] cursor-pointer',
                                            btnClass
                                        )}
                                    >
                                        <div className="flex items-center gap-3 min-w-0">
                                            <span className={clsx(
                                                'w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0',
                                                isAnswered && isRight
                                                    ? 'bg-emerald-500 text-slate-950'
                                                    : isAnswered && isChosen && !isRight
                                                        ? 'bg-rose-500 text-white'
                                                        : 'bg-white/10 text-slate-300 group-hover:bg-cyan-500 group-hover:text-slate-950 transition-colors'
                                            )}>
                                                {letter}
                                            </span>
                                            <span className="font-bold text-base truncate">{opt}</span>
                                        </div>
                                        {isAnswered && isRight && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                                        {isAnswered && isChosen && !isRight && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Explanation & Next Button */}
                        {selectedOption !== null && (
                            <div className={clsx(
                                'p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in',
                                selectedOption === currentQuestion.correctIndex
                                    ? 'bg-emerald-500/10 border-emerald-500/30'
                                    : 'bg-rose-500/10 border-rose-500/30'
                            )}>
                                <div className="space-y-1">
                                    <div className={clsx(
                                        'text-xs font-black uppercase tracking-wider',
                                        selectedOption === currentQuestion.correctIndex ? 'text-emerald-300' : 'text-rose-300'
                                    )}>
                                        {selectedOption === currentQuestion.correctIndex ? '✅ Bonne réponse !' : '❌ Raté — Tour de pénalité !'}
                                    </div>
                                    <p className="text-sm text-slate-200 leading-relaxed">{currentQuestion.explanation}</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleNext}
                                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-sm shadow-lg shrink-0 transition-all"
                                >
                                    <span>{currentIdx + 1 >= questions.length ? 'Voir le bilan' : 'Suivante'}</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            ) : (
                /* Final Scorecard */
                <div className="space-y-6">
                    {(() => {
                        const rank = getRankBadge(score, questions.length);
                        return (
                            <div className="glass-panel p-8 rounded-3xl border border-white/10 text-center space-y-5 relative overflow-hidden">
                                <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-yellow-400/20 to-cyan-500/20 border border-yellow-400/40 mx-auto">
                                    <Award className="w-10 h-10 text-yellow-300" />
                                </div>

                                <div>
                                    <div className="text-5xl sm:text-6xl font-black font-mono text-white">
                                        {score} <span className="text-slate-500 text-3xl">/ {questions.length}</span>
                                    </div>
                                    <div className={clsx('text-2xl font-black mt-2', rank.color)}>{rank.title}</div>
                                    <p className="text-slate-300 text-sm mt-1 max-w-md mx-auto">{rank.desc}</p>
                                </div>

                                <div className="flex flex-wrap justify-center gap-4 pt-2">
                                    <div className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
                                        🔥 Meilleure série : <span className="text-orange-300">{maxStreak}</span>
                                    </div>
                                    <div className="px-4 py-2 rounded-xl bg-white/5 border border-white/10 text-xs font-bold text-slate-300">
                                        🏆 Record perso : <span className="text-yellow-300">{stats.bestScore}/{questions.length}</span>
                                    </div>
                                </div>

                                <div className="pt-3">
                                    <button
                                        type="button"
                                        onClick={handleRestart}
                                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black shadow-xl shadow-cyan-500/20 transition-all hover:scale-[1.02]"
                                    >
                                        <RotateCcw className="w-5 h-5" />
                                        <span>Nouvelle Partie (Nouvelles Questions)</span>
                                    </button>
                                </div>
                            </div>
                        );
                    })()}

                    {/* Summary of all 10 answers */}
                    <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-3">
                        <h3 className="text-sm font-black uppercase tracking-wider text-slate-400 flex items-center gap-2">
                            <Sparkles className="w-4 h-4 text-cyan-400" />
                            <span>Récapitulatif de la manche</span>
                        </h3>
                        <div className="divide-y divide-white/5">
                            {answersLog.map((item, i) => (
                                <div key={i} className="py-3 flex items-start justify-between gap-4 text-sm">
                                    <div className="flex items-start gap-2.5">
                                        {item.correct ? (
                                            <CheckCircle2 className="w-4 h-4 text-emerald-400 mt-0.5 shrink-0" />
                                        ) : (
                                            <XCircle className="w-4 h-4 text-rose-400 mt-0.5 shrink-0" />
                                        )}
                                        <span className="text-slate-200">{item.prompt}</span>
                                    </div>
                                    <span className="font-bold text-cyan-300 shrink-0 text-xs bg-cyan-500/10 border border-cyan-500/20 px-2.5 py-1 rounded-lg">
                                        {item.rightAnswer}
                                    </span>
                                </div>
                            ))}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};
