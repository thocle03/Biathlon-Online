import { useState, useEffect, useMemo, useRef, useCallback } from 'react';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import {
    generateQuizQuestions,
    getQuizPoolSummary,
    type QuizDifficulty,
    type QuizQuestion,
} from '../utils/quizGenerator';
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
    SlidersHorizontal,
    User,
    Users,
    Globe,
    Shield,
    Zap,
    Crown,
    Play,
    Timer,
    Volume2,
    VolumeX,
    Copy,
    Check,
    Download,
    Scissors,
} from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';
import clsx from 'clsx';
import toast from 'react-hot-toast';
// @ts-ignore
import confetti from 'canvas-confetti';

/* ============================================================================
 * SYNTHETIC WEB AUDIO QUIZ SFX (ZERO EXTERNAL ASSETS, 100% OPTIONAL)
 * ==========================================================================*/
let quizAudioCtx: AudioContext | null = null;
function getQuizAudio(): AudioContext | null {
    try {
        if (typeof window === 'undefined') return null;
        if (!quizAudioCtx) {
            const Ctx = window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
            if (!Ctx) return null;
            quizAudioCtx = new Ctx();
        }
        if (quizAudioCtx.state === 'suspended') {
            quizAudioCtx.resume().catch(() => {});
        }
        return quizAudioCtx;
    } catch {
        return null;
    }
}

function playQuizTone(freq: number, dur: number, type: OscillatorType = 'sine', gainVal = 0.16, delay = 0) {
    const ctx = getQuizAudio();
    if (!ctx) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, now);
    g.gain.setValueAtTime(0.001, now);
    g.gain.exponentialRampToValueAtTime(gainVal, now + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, now + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(now);
    osc.stop(now + dur + 0.02);
}

function playTargetHitSfx(combo: number) {
    // Metallic biathlon target clink + rising combo harmonic
    const base = 780 + Math.min(combo, 6) * 55;
    playQuizTone(base, 0.12, 'triangle', 0.18, 0);
    playQuizTone(base * 1.498, 0.22, 'sine', 0.16, 0.06);
    if (combo >= 3) {
        playQuizTone(base * 2, 0.28, 'sine', 0.14, 0.13);
    }
}

function playMissBuzzSfx() {
    playQuizTone(185, 0.18, 'sawtooth', 0.12, 0);
    playQuizTone(140, 0.28, 'sawtooth', 0.11, 0.14);
}

function playTimerTickSfx() {
    playQuizTone(980, 0.055, 'square', 0.08, 0);
}

function playJokerSfx() {
    playQuizTone(520, 0.08, 'sine', 0.14, 0);
    playQuizTone(760, 0.12, 'sine', 0.14, 0.07);
}

function playVictoryFanfareSfx() {
    const notes = [523.25, 659.25, 783.99, 1046.5];
    notes.forEach((f, i) => playQuizTone(f, 0.26, 'triangle', 0.16, i * 0.1));
}

/* ============================================================================
 * TYPES & STORAGE
 * ==========================================================================*/
interface StoredQuizStatsV2 {
    bestByDifficulty: Record<QuizDifficulty, number>;
    bestPoints: number;
    gamesPlayed: number;
    bestStreak: number;
}

const STORAGE_KEY = 'biathlon_online_quiz_stats_v2';
const QUESTION_TIMER_SEC = 15;

const DEFAULT_STATS: StoredQuizStatsV2 = {
    bestByDifficulty: { easy: 0, medium: 0, legend: 0 },
    bestPoints: 0,
    gamesPlayed: 0,
    bestStreak: 0,
};

function loadQuizStats(): StoredQuizStatsV2 {
    try {
        const raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) return DEFAULT_STATS;
        const parsed = JSON.parse(raw);
        return {
            bestByDifficulty: {
                easy: Number(parsed?.bestByDifficulty?.easy) || 0,
                medium: Number(parsed?.bestByDifficulty?.medium) || 0,
                legend: Number(parsed?.bestByDifficulty?.legend) || 0,
            },
            bestPoints: Number(parsed?.bestPoints) || 0,
            gamesPlayed: Number(parsed?.gamesPlayed) || 0,
            bestStreak: Number(parsed?.bestStreak) || 0,
        };
    } catch {
        return DEFAULT_STATS;
    }
}

function saveQuizStats(stats: StoredQuizStatsV2) {
    try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(stats));
    } catch {
        // ignore storage errors
    }
}

interface PlayerState {
    name: string;
    correct: number;
    points: number;
    streak: number;
    maxStreak: number;
    jokersLeft: number;
    answered: number;
}

type QuizPlayMode = 'solo' | 'party';
type PartyFormat = 'alternating' | 'same_set';

const DIFFICULTY_META: Record<
    QuizDifficulty,
    {
        label: string;
        subtitle: string;
        description: string;
        badgeClass: string;
        cardActiveClass: string;
        icon: typeof Shield;
    }
> = {
    easy: {
        label: 'Facile',
        subtitle: 'Échauffement',
        description: 'Vainqueurs, podiums, globes, terrains fétiches et duels accessibles.',
        badgeClass: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/40',
        cardActiveClass: 'border-emerald-400 bg-emerald-500/15 ring-2 ring-emerald-400/30',
        icon: Shield,
    },
    medium: {
        label: 'Moyen',
        subtitle: 'Coupe du Monde',
        description: 'Dauphins (2e/3e), temps de ski, records du tour, scores au tir et face-à-face.',
        badgeClass: 'bg-blue-500/20 text-blue-300 border-blue-500/40',
        cardActiveClass: 'border-blue-400 bg-blue-500/15 ring-2 ring-blue-400/30',
        icon: Zap,
    },
    legend: {
        label: 'Légende',
        subtitle: 'Expert Absolu',
        description: 'Palmarès précis (podiums, victoires, globes, dossards), duels à 4 athlètes, H2H serrés et précision couché/debout !',
        badgeClass: 'bg-rose-500/20 text-rose-300 border-rose-500/40',
        cardActiveClass: 'border-rose-400 bg-gradient-to-br from-rose-500/20 to-amber-500/15 ring-2 ring-rose-400/30',
        icon: Crown,
    },
};

function getComboMultiplier(nextStreak: number): number {
    if (nextStreak >= 5) return 2.0;
    if (nextStreak >= 3) return 1.5;
    if (nextStreak >= 2) return 1.25;
    return 1.0;
}

function downloadPartyPodiumPng(players: PlayerState[], diffLabel: string, questionsPerPlayer: number) {
    const sorted = [...players].sort((a, b) => b.points - a.points || b.correct - a.correct);
    const W = 1080;
    const H = 1080;
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.5, '#1e1b4b');
    bg.addColorStop(1, '#0f172a');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    ctx.strokeStyle = 'rgba(250,204,21,0.45)';
    ctx.lineWidth = 4;
    ctx.strokeRect(32, 32, W - 64, H - 64);

    ctx.textAlign = 'center';
    ctx.fillStyle = '#fde047';
    ctx.font = '900 26px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('🎮  SOIRÉE QUIZ BIATHLON  •  PODIUM FINAL', W / 2, 110);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`NIVEAU ${diffLabel.toUpperCase()}`, W / 2, 178);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 22px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`${sorted.length} joueurs · ${questionsPerPlayer} questions par joueur`, W / 2, 222);

    const medals = ['🥇', '🥈', '🥉', '4.'];
    sorted.forEach((p, idx) => {
        const y = 290 + idx * 165;
        ctx.fillStyle = idx === 0 ? 'rgba(250,204,21,0.18)' : 'rgba(255,255,255,0.06)';
        ctx.fillRect(90, y, W - 180, 134);
        ctx.strokeStyle = idx === 0 ? 'rgba(250,204,21,0.7)' : 'rgba(255,255,255,0.12)';
        ctx.lineWidth = 2;
        ctx.strokeRect(90, y, W - 180, 134);

        ctx.textAlign = 'left';
        ctx.fillStyle = '#ffffff';
        ctx.font = '900 40px system-ui, sans-serif';
        ctx.fillText(`${medals[idx] || `${idx + 1}.`}  ${p.name}`, 130, y + 66);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 22px ui-monospace, monospace';
        ctx.fillText(`${p.correct}/${p.answered} bonnes réponses · Série max ${p.maxStreak}`, 134, y + 106);

        ctx.textAlign = 'right';
        ctx.fillStyle = idx === 0 ? '#fde047' : '#38bdf8';
        ctx.font = '900 44px ui-monospace, monospace';
        ctx.fillText(`${p.points} pts`, W - 130, y + 82);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148,163,184,0.6)';
    ctx.font = '800 20px system-ui, sans-serif';
    ctx.fillText('BIATHLONPRO  •  QUIZ SOIRÉE ENTRE POTES', W / 2, H - 64);

    const link = document.createElement('a');
    link.download = `quiz_biathlon_podium.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

export const BiathlonQuiz = () => {
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const events = useLiveQuery(() => db.events.toArray());
    const races = useLiveQuery(() => db.races.toArray());

    // Lobby / settings state
    const [phase, setPhase] = useState<'setup' | 'handoff' | 'playing' | 'finished'>('setup');
    const [playMode, setPlayMode] = useState<QuizPlayMode>('solo');
    const [partyFormat, setPartyFormat] = useState<PartyFormat>('same_set');
    const [playerCount, setPlayerCount] = useState<2 | 3 | 4>(2);
    const [playerNames, setPlayerNames] = useState<string[]>(['Joueur 1', 'Joueur 2', 'Joueur 3', 'Joueur 4']);

    const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
    const [focusCompetitorId, setFocusCompetitorId] = useState<number | null>(null);
    const [timerEnabled, setTimerEnabled] = useState<boolean>(true);
    const [sfxEnabled, setSfxEnabled] = useState<boolean>(true);

    // Active round state
    const [questions, setQuestions] = useState<QuizQuestion[]>([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [activePlayerIdx, setActivePlayerIdx] = useState(0);
    const [players, setPlayers] = useState<PlayerState[]>([]);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [timedOut, setTimedOut] = useState(false);
    const [eliminatedOptions, setEliminatedOptions] = useState<number[]>([]);
    const [lastPointsGain, setLastPointsGain] = useState<number>(0);
    const [timeLeftMs, setTimeLeftMs] = useState<number>(QUESTION_TIMER_SEC * 1000);
    const [answersLog, setAnswersLog] = useState<{ prompt: string; correct: boolean; rightAnswer: string; playerName: string }[]>([]);
    const [stats, setStats] = useState<StoredQuizStatsV2>(loadQuizStats);
    const [copied, setCopied] = useState(false);

    const lastTickSecRef = useRef<number>(QUESTION_TIMER_SEC);

    const summary = useMemo(() => {
        if (!competitors || !events || !races) return null;
        return getQuizPoolSummary(competitors, events, races);
    }, [competitors, events, races]);

    const selectedAthlete = useMemo(() => {
        if (focusCompetitorId === null || !summary) return null;
        return summary.athletes.find(a => a.id === focusCompetitorId) || null;
    }, [focusCompetitorId, summary]);

    const activePlayer = players[activePlayerIdx] || null;
    const currentQuestion = questions[currentIdx];

    const startQuiz = (diff = difficulty, focusId = focusCompetitorId) => {
        if (!competitors || !events || !races) return;
        const isParty = playMode === 'party';
        const qCount = isParty && partyFormat === 'alternating' ? playerCount * 5 : 10;

        const generated = generateQuizQuestions(competitors, events, races, {
            difficulty: diff,
            focusCompetitorId: focusId,
            count: qCount,
        });

        const initialPlayers: PlayerState[] = isParty
            ? Array.from({ length: playerCount }).map((_, idx) => ({
                name: playerNames[idx]?.trim() || `Joueur ${idx + 1}`,
                correct: 0,
                points: 0,
                streak: 0,
                maxStreak: 0,
                jokersLeft: 2,
                answered: 0,
            }))
            : [
                {
                    name: selectedAthlete ? selectedAthlete.firstName : 'Solo',
                    correct: 0,
                    points: 0,
                    streak: 0,
                    maxStreak: 0,
                    jokersLeft: 2,
                    answered: 0,
                },
            ];

        setQuestions(generated);
        setPlayers(initialPlayers);
        setActivePlayerIdx(0);
        setCurrentIdx(0);
        setSelectedOption(null);
        setTimedOut(false);
        setEliminatedOptions([]);
        setLastPointsGain(0);
        setTimeLeftMs(QUESTION_TIMER_SEC * 1000);
        lastTickSecRef.current = QUESTION_TIMER_SEC;
        setAnswersLog([]);
        setPhase(isParty ? 'handoff' : 'playing');
    };

    const handleSelect = useCallback(
        (optIdx: number, isTimeout = false) => {
            if (selectedOption !== null || timedOut || !currentQuestion) return;

            if (isTimeout) {
                setTimedOut(true);
            } else {
                setSelectedOption(optIdx);
            }

            const isCorrect = !isTimeout && optIdx === currentQuestion.correctIndex;
            const curPlayer = players[activePlayerIdx];
            if (!curPlayer) return;

            let gained = 0;
            const nextStreak = isCorrect ? curPlayer.streak + 1 : 0;

            if (isCorrect) {
                const speedBonus = timerEnabled
                    ? Math.round((Math.max(0, timeLeftMs) / (QUESTION_TIMER_SEC * 1000)) * 100)
                    : 50;
                const mult = getComboMultiplier(nextStreak);
                gained = Math.round((100 + speedBonus) * mult);
                if (sfxEnabled) playTargetHitSfx(nextStreak);
            } else {
                if (sfxEnabled) playMissBuzzSfx();
            }

            setLastPointsGain(gained);

            setPlayers(prev =>
                prev.map((p, idx) =>
                    idx === activePlayerIdx
                        ? {
                            ...p,
                            correct: p.correct + (isCorrect ? 1 : 0),
                            points: p.points + gained,
                            streak: nextStreak,
                            maxStreak: Math.max(p.maxStreak, nextStreak),
                            answered: p.answered + 1,
                        }
                        : p
                )
            );

            setAnswersLog(prev => [
                ...prev,
                {
                    prompt: currentQuestion.prompt,
                    correct: isCorrect,
                    rightAnswer: currentQuestion.options[currentQuestion.correctIndex],
                    playerName: curPlayer.name,
                },
            ]);
        },
        [selectedOption, timedOut, currentQuestion, players, activePlayerIdx, timerEnabled, timeLeftMs, sfxEnabled]
    );

    // Kahoot Countdown Timer Effect
    useEffect(() => {
        if (phase !== 'playing' || !timerEnabled || selectedOption !== null || timedOut || !currentQuestion) return;

        const startedAt = Date.now();
        const initialRemaining = timeLeftMs;

        const id = window.setInterval(() => {
            const elapsed = Date.now() - startedAt;
            const rem = Math.max(0, initialRemaining - elapsed);
            setTimeLeftMs(rem);

            const secLeft = Math.ceil(rem / 1000);
            if (secLeft <= 4 && secLeft > 0 && secLeft < lastTickSecRef.current) {
                lastTickSecRef.current = secLeft;
                if (sfxEnabled) playTimerTickSfx();
            }

            if (rem <= 0) {
                window.clearInterval(id);
                handleSelect(-1, true);
            }
        }, 50);

        return () => window.clearInterval(id);
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [phase, timerEnabled, currentIdx, activePlayerIdx, selectedOption, timedOut]);

    const handleUseJoker5050 = () => {
        if (!currentQuestion || selectedOption !== null || timedOut || eliminatedOptions.length > 0) return;
        if (!activePlayer || activePlayer.jokersLeft <= 0) return;

        const wrongIndices = currentQuestion.options
            .map((_, idx) => idx)
            .filter(idx => idx !== currentQuestion.correctIndex);
        const shuffled = [...wrongIndices].sort(() => Math.random() - 0.5);
        const toRemove = shuffled.slice(0, 2);

        setEliminatedOptions(toRemove);
        setPlayers(prev =>
            prev.map((p, idx) => (idx === activePlayerIdx ? { ...p, jokersLeft: Math.max(0, p.jokersLeft - 1) } : p))
        );
        if (sfxEnabled) playJokerSfx();
    };

    const handleNext = () => {
        const isParty = playMode === 'party';

        if (!isParty) {
            if (currentIdx + 1 >= questions.length) {
                finishGame(players);
            } else {
                advanceQuestion(currentIdx + 1, 0, false);
            }
            return;
        }

        if (partyFormat === 'same_set') {
            // Each player finishes all 10 questions, then handoff to next player on question 0
            if (currentIdx + 1 < questions.length) {
                advanceQuestion(currentIdx + 1, activePlayerIdx, false);
            } else if (activePlayerIdx + 1 < players.length) {
                advanceQuestion(0, activePlayerIdx + 1, true);
            } else {
                finishGame(players);
            }
        } else {
            // Alternating turn-by-turn
            if (currentIdx + 1 >= questions.length) {
                finishGame(players);
            } else {
                const nextPlayer = (activePlayerIdx + 1) % players.length;
                advanceQuestion(currentIdx + 1, nextPlayer, true);
            }
        }
    };

    const advanceQuestion = (nextQIdx: number, nextPIdx: number, needHandoff: boolean) => {
        setCurrentIdx(nextQIdx);
        setActivePlayerIdx(nextPIdx);
        setSelectedOption(null);
        setTimedOut(false);
        setEliminatedOptions([]);
        setLastPointsGain(0);
        setTimeLeftMs(QUESTION_TIMER_SEC * 1000);
        lastTickSecRef.current = QUESTION_TIMER_SEC;
        if (needHandoff) setPhase('handoff');
    };

    const finishGame = (finalPlayers: PlayerState[]) => {
        setPhase('finished');
        if (playMode === 'solo' && finalPlayers[0]) {
            const p0 = finalPlayers[0];
            const nextStats: StoredQuizStatsV2 = {
                bestByDifficulty: {
                    ...stats.bestByDifficulty,
                    [difficulty]: Math.max(stats.bestByDifficulty[difficulty] || 0, p0.correct),
                },
                bestPoints: Math.max(stats.bestPoints, p0.points),
                gamesPlayed: stats.gamesPlayed + 1,
                bestStreak: Math.max(stats.bestStreak, p0.maxStreak),
            };
            setStats(nextStats);
            saveQuizStats(nextStats);
        }
    };

    useEffect(() => {
        if (phase === 'finished' && players.length > 0) {
            const top = [...players].sort((a, b) => b.points - a.points || b.correct - a.correct)[0];
            const threshold = difficulty === 'legend' ? 7 : 8;
            if (playMode === 'party' || (top && top.correct >= threshold)) {
                if (sfxEnabled) playVictoryFanfareSfx();
                confetti({
                    particleCount: playMode === 'party' ? 160 : 120,
                    spread: 85,
                    origin: { y: 0.55 },
                });
            }
        }
    }, [phase, players, playMode, difficulty, sfxEnabled]);

    const getRankBadge = (sc: number, total: number, diff: QuizDifficulty) => {
        const pct = total > 0 ? sc / total : 0;
        if (diff === 'legend' && pct >= 0.8) {
            return {
                title: '💎 Dieu du Biathlon (Légende)',
                color: 'text-cyan-300',
                desc: 'Score stratosphérique en mode Légende ! Tu connais chaque dixième de la base par cœur.',
            };
        }
        if (pct === 1) {
            return {
                title: '👑 Légende du Pas de Tir',
                color: 'text-yellow-300',
                desc: 'Un sans-faute absolu ! Tu connais l’historique mieux que la base de données.',
            };
        }
        if (pct >= 0.8) {
            return {
                title: '🥇 Maître Biathlète',
                color: 'text-emerald-300',
                desc: 'Impressionnant ! Un vrai expert du circuit.',
            };
        }
        if (pct >= 0.6) {
            return {
                title: '🎯 Tireur Solide',
                color: 'text-cyan-300',
                desc: 'Belle culture biathlon, encore un petit effort pour le Globe !',
            };
        }
        if (pct >= 0.4) {
            return {
                title: '🎿 En Échauffement',
                color: 'text-amber-300',
                desc: 'Quelques erreurs au tir debout, mais tu es dans le coup.',
            };
        }
        return {
            title: '❄️ Tour de Pénalité !',
            color: 'text-rose-300',
            desc: 'Direction l’anneau de pénalité… Relance une manche pour te refaire !',
        };
    };

    const handleCopyPartyWhatsapp = async () => {
        const sorted = [...players].sort((a, b) => b.points - a.points || b.correct - a.correct);
        const diffMeta = DIFFICULTY_META[difficulty];
        const lines = [
            `🎮 *QUIZ BIATHLON — PODIUM SOIRÉE*`,
            `Niveau : *${diffMeta.label}*${timerEnabled ? ' · Mode Chrono Kahoot' : ''}`,
            ``,
            ...sorted.map((p, i) =>
                `${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`} *${p.name}* — *${p.points} pts* (${p.correct}/${p.answered} · série max ${p.maxStreak})`
            ),
        ];
        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            setCopied(true);
            toast.success('Podium copié pour WhatsApp !');
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Impossible de copier');
        }
    };

    if (!competitors || !events || !races || !summary) {
        return <div className="p-10 text-center text-slate-400">Chargement de la base de questions...</div>;
    }

    const diffMeta = DIFFICULTY_META[difficulty];
    const soloPlayer = players[0];
    const sortedPartyPlayers = [...players].sort((a, b) => b.points - a.points || b.correct - a.correct);
    const timerPct = Math.max(0, Math.min(100, (timeLeftMs / (QUESTION_TIMER_SEC * 1000)) * 100));
    const timerSecDisplay = Math.ceil(timeLeftMs / 1000);

    return (
        <div className="max-w-4xl mx-auto space-y-6 pb-14">
            {/* HERO HEADER */}
            <div className="relative overflow-hidden rounded-3xl border border-indigo-500/30 bg-gradient-to-br from-slate-950 via-indigo-950/45 to-slate-900 p-6 sm:p-8 shadow-2xl">
                <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-indigo-500/20 blur-3xl" />
                <div className="relative flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/15 border border-indigo-400/35 text-indigo-300 text-xs font-black uppercase tracking-wider mb-3">
                            <Brain className="w-3.5 h-3.5" />
                            <span>Plateau TV · Solo &amp; Soirée entre Potes</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-indigo-300 via-white to-cyan-300">
                            Quiz Biathlon
                        </h1>
                        <p className="text-slate-400 text-sm mt-1">
                            Chrono Kahoot, combos de feu, joker 50/50, effets sonores et mode Duel Canapé jusqu&apos;à 4 joueurs !
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                        <button
                            type="button"
                            onClick={() => setSfxEnabled(s => !s)}
                            title={sfxEnabled ? 'Couper les effets sonores' : 'Activer les effets sonores'}
                            className={clsx(
                                'p-3 rounded-2xl border transition-all cursor-pointer',
                                sfxEnabled
                                    ? 'bg-emerald-500/15 border-emerald-400/40 text-emerald-300'
                                    : 'bg-slate-950/70 border-white/10 text-slate-500'
                            )}
                        >
                            {sfxEnabled ? <Volume2 className="w-5 h-5" /> : <VolumeX className="w-5 h-5" />}
                        </button>
                        <div className="px-4 py-2.5 rounded-2xl bg-slate-950/70 border border-white/10 text-center">
                            <div className="text-[10px] uppercase font-bold text-slate-400">Record {diffMeta.label}</div>
                            <div className="text-xl font-black font-mono text-yellow-400">
                                {stats.bestByDifficulty[difficulty] || 0}/10
                            </div>
                        </div>
                        {stats.bestPoints > 0 && (
                            <div className="px-4 py-2.5 rounded-2xl bg-slate-950/70 border border-white/10 text-center hidden sm:block">
                                <div className="text-[10px] uppercase font-bold text-slate-400">Top Score</div>
                                <div className="text-xl font-black font-mono text-cyan-300">{stats.bestPoints}</div>
                            </div>
                        )}
                    </div>
                </div>
            </div>

            {/* =================================================================
             * PHASE 1 : SETUP / LOBBY
             * ===============================================================*/}
            {phase === 'setup' && (
                <div className="glass-panel rounded-3xl border border-white/10 bg-slate-900/75 p-6 sm:p-8 space-y-7 shadow-2xl">
                    {/* 0. Play Mode: Solo vs Party */}
                    <div className="space-y-3">
                        <div className="flex items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                                <Users className="w-4 h-4" />
                                <span>Mode de Jeu</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <button
                                    type="button"
                                    onClick={() => setTimerEnabled(t => !t)}
                                    className={clsx(
                                        'px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-all cursor-pointer',
                                        timerEnabled
                                            ? 'bg-cyan-500/20 border-cyan-400/50 text-cyan-200'
                                            : 'bg-white/5 border-white/10 text-slate-400'
                                    )}
                                >
                                    <Timer className="w-3.5 h-3.5" />
                                    <span>Chrono {QUESTION_TIMER_SEC}s : {timerEnabled ? 'ON' : 'OFF'}</span>
                                </button>
                            </div>
                        </div>

                        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                            <button
                                type="button"
                                onClick={() => setPlayMode('solo')}
                                className={clsx(
                                    'p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3.5',
                                    playMode === 'solo'
                                        ? 'bg-indigo-500/20 border-indigo-400 ring-2 ring-indigo-400/25'
                                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                                )}
                            >
                                <div className="p-3 rounded-xl bg-indigo-500/20 text-indigo-300 shrink-0">
                                    <User className="w-6 h-6" />
                                </div>
                                <div>
                                    <div className="font-black text-white text-base">Solo — Défi Personnel</div>
                                    <div className="text-xs text-slate-400">10 questions, jokers 50/50 &amp; record personnel.</div>
                                </div>
                            </button>

                            <button
                                type="button"
                                onClick={() => setPlayMode('party')}
                                className={clsx(
                                    'p-4 rounded-2xl border text-left transition-all cursor-pointer flex items-center gap-3.5',
                                    playMode === 'party'
                                        ? 'bg-gradient-to-r from-amber-500/20 to-fuchsia-500/20 border-amber-400 ring-2 ring-amber-400/25'
                                        : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.06]'
                                )}
                            >
                                <div className="p-3 rounded-xl bg-amber-500/20 text-amber-300 shrink-0">
                                    <Users className="w-6 h-6" />
                                </div>
                                <div>
                                    <div className="font-black text-white text-base">Duel Canapé / Soirée (2–4 joueurs)</div>
                                    <div className="text-xs text-slate-400">Affronte tes potes sur le même écran + podium exportable !</div>
                                </div>
                            </button>
                        </div>

                        {/* Party Players Setup */}
                        {playMode === 'party' && (
                            <div className="p-4 sm:p-5 rounded-2xl bg-slate-950/75 border border-amber-400/25 space-y-4">
                                <div className="flex flex-wrap items-center justify-between gap-3">
                                    <div className="flex items-center gap-2">
                                        <span className="text-xs font-bold text-slate-300">Joueurs :</span>
                                        {([2, 3, 4] as const).map(cnt => (
                                            <button
                                                key={cnt}
                                                type="button"
                                                onClick={() => setPlayerCount(cnt)}
                                                className={clsx(
                                                    'px-3 py-1 rounded-lg text-xs font-black border cursor-pointer transition-all',
                                                    playerCount === cnt
                                                        ? 'bg-amber-400 text-slate-950 border-amber-300'
                                                        : 'bg-white/5 text-slate-400 border-white/10 hover:text-white'
                                                )}
                                            >
                                                {cnt}
                                            </button>
                                        ))}
                                    </div>

                                    <div className="flex items-center gap-1.5 text-xs">
                                        <button
                                            type="button"
                                            onClick={() => setPartyFormat('same_set')}
                                            className={clsx(
                                                'px-3 py-1.5 rounded-lg font-bold border cursor-pointer',
                                                partyFormat === 'same_set'
                                                    ? 'bg-fuchsia-500 text-white border-fuchsia-400'
                                                    : 'bg-white/5 text-slate-400 border-white/10'
                                            )}
                                        >
                                            Même série (10 Q chacun)
                                        </button>
                                        <button
                                            type="button"
                                            onClick={() => setPartyFormat('alternating')}
                                            className={clsx(
                                                'px-3 py-1.5 rounded-lg font-bold border cursor-pointer',
                                                partyFormat === 'alternating'
                                                    ? 'bg-fuchsia-500 text-white border-fuchsia-400'
                                                    : 'bg-white/5 text-slate-400 border-white/10'
                                            )}
                                        >
                                            Tour par tour (5 Q chacun)
                                        </button>
                                    </div>
                                </div>

                                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                                    {Array.from({ length: playerCount }).map((_, idx) => (
                                        <div key={idx} className="flex items-center gap-2 bg-white/[0.04] rounded-xl px-3 py-2 border border-white/10">
                                            <span className="text-xs font-black font-mono text-amber-300 w-6">J{idx + 1}</span>
                                            <input
                                                type="text"
                                                value={playerNames[idx]}
                                                onChange={e =>
                                                    setPlayerNames(prev => prev.map((v, i) => (i === idx ? e.target.value : v)))
                                                }
                                                placeholder={`Prénom Joueur ${idx + 1}`}
                                                className="w-full bg-transparent text-sm font-bold text-white focus:outline-none"
                                            />
                                        </div>
                                    ))}
                                </div>

                                {/* Quick-pick friend names */}
                                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                                    <span className="text-slate-500 font-bold mr-1">Remplir vite :</span>
                                    {summary.athletes.slice(0, 8).map(a => (
                                        <button
                                            key={a.id}
                                            type="button"
                                            onClick={() => {
                                                setPlayerNames(prev => {
                                                    const next = [...prev];
                                                    const emptyIdx = next.slice(0, playerCount).findIndex(n => n.startsWith('Joueur ') || !n.trim());
                                                    const target = emptyIdx !== -1 ? emptyIdx : 0;
                                                    next[target] = a.firstName;
                                                    return next;
                                                });
                                            }}
                                            className="px-2 py-0.5 rounded-lg bg-white/5 hover:bg-amber-500/20 text-slate-300 hover:text-amber-200 border border-white/10 font-bold cursor-pointer"
                                        >
                                            + {a.firstName}
                                        </button>
                                    ))}
                                </div>
                            </div>
                        )}
                    </div>

                    {/* 1. Difficulty Selection */}
                    <div className="space-y-3 pt-2 border-t border-white/10">
                        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-indigo-300">
                            <SlidersHorizontal className="w-4 h-4" />
                            <span>1. Choisis le niveau de difficulté</span>
                        </div>
                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                            {(['easy', 'medium', 'legend'] as QuizDifficulty[]).map(diff => {
                                const meta = DIFFICULTY_META[diff];
                                const Icon = meta.icon;
                                const active = difficulty === diff;
                                const best = stats.bestByDifficulty[diff] || 0;
                                return (
                                    <button
                                        key={diff}
                                        type="button"
                                        onClick={() => setDifficulty(diff)}
                                        className={clsx(
                                            'text-left p-4 rounded-2xl border transition-all cursor-pointer flex flex-col justify-between gap-2.5',
                                            active
                                                ? meta.cardActiveClass
                                                : 'bg-white/[0.03] border-white/10 hover:bg-white/[0.07] hover:border-white/25'
                                        )}
                                    >
                                        <div className="flex items-center justify-between gap-2">
                                            <div className="flex items-center gap-2">
                                                <Icon className="w-4 h-4 text-white" />
                                                <span className="font-black text-white text-base">{meta.label}</span>
                                            </div>
                                            <span className={clsx('px-2 py-0.5 rounded-full text-[10px] font-black border', meta.badgeClass)}>
                                                {meta.subtitle}
                                            </span>
                                        </div>
                                        <p className="text-xs text-slate-300 leading-relaxed">{meta.description}</p>
                                        <div className="flex items-center justify-between pt-2 border-t border-white/10 text-[11px] font-mono text-slate-400">
                                            <span>{summary.totalEvents} étapes analysées</span>
                                            <span>Record : <strong className="text-yellow-300">{best}/10</strong></span>
                                        </div>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2. Athlete Focus Selection */}
                    <div className="space-y-3 pt-2 border-t border-white/10">
                        <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-300">
                                <User className="w-4 h-4" />
                                <span>2. Thème des questions (Circuit global ou Biathlète ciblé)</span>
                            </div>
                            {selectedAthlete && (
                                <span className="text-[11px] font-bold text-cyan-200 bg-cyan-500/15 border border-cyan-400/35 px-2.5 py-0.5 rounded-full">
                                    Mode Perso : focus sur {selectedAthlete.firstName}
                                </span>
                            )}
                        </div>

                        <div className="flex flex-wrap gap-2">
                            <button
                                type="button"
                                onClick={() => setFocusCompetitorId(null)}
                                className={clsx(
                                    'px-3.5 py-2 rounded-xl text-xs font-black border transition-all inline-flex items-center gap-1.5 cursor-pointer',
                                    focusCompetitorId === null
                                        ? 'bg-gradient-to-r from-indigo-500 to-cyan-500 text-slate-950 border-cyan-300 shadow-lg'
                                        : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                )}
                            >
                                <Globe className="w-3.5 h-3.5" />
                                <span>Tout le Circuit (équilibré)</span>
                            </button>

                            {summary.athletes.map(a => {
                                const active = focusCompetitorId === a.id;
                                return (
                                    <button
                                        key={a.id}
                                        type="button"
                                        onClick={() => setFocusCompetitorId(a.id)}
                                        className={clsx(
                                            'px-3 py-2 rounded-xl text-xs font-bold border transition-all inline-flex items-center gap-1.5 cursor-pointer',
                                            active
                                                ? 'bg-cyan-400 text-slate-950 border-cyan-200 font-black shadow-lg'
                                                : 'bg-white/[0.04] text-slate-300 border-white/10 hover:bg-white/10 hover:text-white'
                                        )}
                                    >
                                        <span>{a.firstName}</span>
                                        <span className={clsx('text-[10px] font-mono', active ? 'text-slate-800' : 'text-slate-500')}>
                                            ({a.racesCount})
                                        </span>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* Launch CTA */}
                    <div className="pt-3 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-t border-white/10">
                        <div className="text-xs text-slate-400">
                            {playMode === 'party' ? (
                                <>
                                    <strong className="text-amber-300">Soirée {playerCount} joueurs</strong> ·{' '}
                                    {partyFormat === 'same_set' ? 'Même série de 10 questions' : `${playerCount * 5} questions en alternance`} ·{' '}
                                    {timerEnabled ? `Chrono ${QUESTION_TIMER_SEC}s + Bonus Vitesse` : 'Sans chrono'} · 2 Jokers 50/50 chacun
                                </>
                            ) : (
                                <>
                                    Manche Solo · Niveau <strong className="text-white">{diffMeta.label}</strong> ·{' '}
                                    {timerEnabled ? `Chrono ${QUESTION_TIMER_SEC}s` : 'Sans chrono'} · 2 Jokers 50/50
                                </>
                            )}
                        </div>
                        <button
                            type="button"
                            onClick={() => startQuiz()}
                            className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 via-violet-500 to-cyan-400 hover:brightness-110 text-white font-black text-base inline-flex items-center justify-center gap-2 shadow-xl shadow-indigo-500/30 cursor-pointer shrink-0"
                        >
                            <Play className="w-5 h-5 fill-current" />
                            <span>{playMode === 'party' ? 'Lancer la Soirée !' : 'Lancer le Quiz'}</span>
                        </button>
                    </div>
                </div>
            )}

            {/* =================================================================
             * PHASE 1.5 : PARTY HANDOFF SCREEN (PRIVACY BETWEEN PLAYERS)
             * ===============================================================*/}
            {phase === 'handoff' && activePlayer && (
                <motion.div
                    initial={{ opacity: 0, scale: 0.95 }}
                    animate={{ opacity: 1, scale: 1 }}
                    className="glass-panel rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 via-indigo-950/50 to-slate-950 p-8 sm:p-12 text-center space-y-6 shadow-2xl"
                >
                    <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-amber-500/20 border border-amber-400/40 text-amber-300 text-xs font-black uppercase tracking-widest">
                        <Users className="w-4 h-4" />
                        <span>Passage de relais · Joueur {activePlayerIdx + 1}/{players.length}</span>
                    </div>

                    <div>
                        <p className="text-slate-400 text-sm uppercase font-bold tracking-wider">Passe l&apos;écran à</p>
                        <h2 className="text-4xl sm:text-5xl font-black text-white mt-2">{activePlayer.name}</h2>
                        <p className="text-sm text-slate-400 mt-2">
                            {partyFormat === 'same_set'
                                ? `Série complète de ${questions.length} questions · Score actuel : ${activePlayer.points} pts`
                                : `Question ${currentIdx + 1}/${questions.length} · Score actuel : ${activePlayer.points} pts`}
                        </p>
                    </div>

                    <button
                        type="button"
                        onClick={() => {
                            setTimeLeftMs(QUESTION_TIMER_SEC * 1000);
                            lastTickSecRef.current = QUESTION_TIMER_SEC;
                            setPhase('playing');
                        }}
                        className="px-8 py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-400 to-orange-400 hover:brightness-110 text-slate-950 font-black text-lg inline-flex items-center gap-2.5 shadow-xl shadow-amber-500/25 cursor-pointer"
                    >
                        <Play className="w-5 h-5 fill-current" />
                        <span>C&apos;est parti {activePlayer.name} !</span>
                    </button>
                </motion.div>
            )}

            {/* =================================================================
             * PHASE 2 : PLAYING (KAHOOT TV HUD)
             * ===============================================================*/}
            {phase === 'playing' && currentQuestion && activePlayer && (
                <div className="space-y-4">
                    {/* Live Player Scoreboard Bar (Party mode) */}
                    {playMode === 'party' && (
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
                            {players.map((p, idx) => (
                                <div
                                    key={idx}
                                    className={clsx(
                                        'px-3.5 py-2.5 rounded-2xl border flex items-center justify-between transition-all',
                                        idx === activePlayerIdx
                                            ? 'bg-amber-500/20 border-amber-400 shadow-lg shadow-amber-500/15'
                                            : 'bg-slate-900/60 border-white/10 opacity-75'
                                    )}
                                >
                                    <div className="min-w-0">
                                        <div className="text-xs font-black text-white truncate flex items-center gap-1">
                                            {idx === activePlayerIdx && <span className="w-2 h-2 rounded-full bg-amber-400 animate-pulse" />}
                                            <span>{p.name}</span>
                                        </div>
                                        <div className="text-[10px] font-mono text-slate-400">{p.correct}/{p.answered} ok</div>
                                    </div>
                                    <span className="font-mono font-black text-sm text-amber-300">{p.points}</span>
                                </div>
                            ))}
                        </div>
                    )}

                    <AnimatePresence mode="wait">
                        <motion.div
                            key={`${activePlayerIdx}-${currentIdx}`}
                            initial={{ opacity: 0, x: 20 }}
                            animate={{ opacity: 1, x: 0 }}
                            exit={{ opacity: 0, x: -20 }}
                            transition={{ duration: 0.22 }}
                            className="glass-panel rounded-3xl border border-white/10 bg-slate-900/80 p-6 sm:p-8 space-y-6 shadow-2xl relative overflow-hidden"
                        >
                            {/* Top Progress & Combo HUD */}
                            <div className="flex flex-wrap items-center justify-between gap-3">
                                <div className="flex flex-wrap items-center gap-2">
                                    <span className="px-3 py-1 rounded-full bg-indigo-500/20 border border-indigo-400/35 text-indigo-200 text-xs font-black">
                                        Q {currentIdx + 1} / {questions.length}
                                    </span>
                                    <span className={clsx('px-2.5 py-1 rounded-full text-[11px] font-black border', diffMeta.badgeClass)}>
                                        {diffMeta.label}
                                    </span>
                                    <span className="px-2.5 py-1 rounded-full bg-white/5 border border-white/10 text-slate-300 text-xs font-bold">
                                        {currentQuestion.category}
                                    </span>
                                </div>

                                <div className="flex items-center gap-2.5 text-sm font-mono font-black">
                                    {activePlayer.streak >= 2 && (
                                        <span className="inline-flex items-center gap-1 px-2.5 py-1 rounded-full bg-orange-500/20 border border-orange-400/50 text-orange-300 animate-pulse">
                                            <Flame className="w-4 h-4" />
                                            <span>x{getComboMultiplier(activePlayer.streak + 1)} ({activePlayer.streak})</span>
                                        </span>
                                    )}
                                    <span className="px-3 py-1 rounded-xl bg-cyan-500/15 border border-cyan-400/30 text-cyan-300">
                                        {activePlayer.points} pts
                                    </span>
                                    <button
                                        type="button"
                                        onClick={() => setPhase('setup')}
                                        className="text-xs font-sans font-bold text-slate-400 hover:text-white px-2 py-1 rounded-lg hover:bg-white/10 cursor-pointer"
                                    >
                                        Quitter
                                    </button>
                                </div>
                            </div>

                            {/* Kahoot Timer Bar */}
                            {timerEnabled && (
                                <div className="space-y-1.5">
                                    <div className="flex items-center justify-between text-xs font-mono font-black">
                                        <span className="text-slate-400 flex items-center gap-1.5">
                                            <Timer className={clsx('w-3.5 h-3.5', timerSecDisplay <= 4 ? 'text-rose-400 animate-ping' : 'text-cyan-400')} />
                                            <span>{playMode === 'party' ? `Tour de ${activePlayer.name}` : 'Chrono Rapidité'}</span>
                                        </span>
                                        <span
                                            className={clsx(
                                                'text-base',
                                                timerSecDisplay <= 4
                                                    ? 'text-rose-400'
                                                    : timerSecDisplay <= 8
                                                        ? 'text-amber-300'
                                                        : 'text-emerald-300'
                                            )}
                                        >
                                            {timerSecDisplay}s
                                        </span>
                                    </div>
                                    <div className="w-full h-2.5 rounded-full bg-slate-800 overflow-hidden">
                                        <div
                                            className={clsx(
                                                'h-full rounded-full transition-all duration-75',
                                                timerPct <= 27
                                                    ? 'bg-gradient-to-r from-rose-500 to-red-400'
                                                    : timerPct <= 55
                                                        ? 'bg-gradient-to-r from-amber-500 to-yellow-400'
                                                        : 'bg-gradient-to-r from-emerald-400 via-cyan-400 to-indigo-400'
                                            )}
                                            style={{ width: `${timerPct}%` }}
                                        />
                                    </div>
                                </div>
                            )}

                            {/* Question Prompt + 50/50 Joker */}
                            <div className="pt-1 flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                                <h2 className="text-xl sm:text-2xl font-black text-white leading-snug">
                                    {currentQuestion.prompt}
                                </h2>

                                <button
                                    type="button"
                                    disabled={
                                        selectedOption !== null ||
                                        timedOut ||
                                        eliminatedOptions.length > 0 ||
                                        activePlayer.jokersLeft <= 0
                                    }
                                    onClick={handleUseJoker5050}
                                    className={clsx(
                                        'px-3.5 py-2 rounded-xl text-xs font-black border inline-flex items-center gap-1.5 shrink-0 transition-all',
                                        selectedOption === null &&
                                            !timedOut &&
                                            eliminatedOptions.length === 0 &&
                                            activePlayer.jokersLeft > 0
                                            ? 'bg-amber-500/20 hover:bg-amber-500/30 border-amber-400/50 text-amber-200 cursor-pointer'
                                            : 'bg-white/5 border-white/10 text-slate-600 cursor-not-allowed'
                                    )}
                                    title="Élimine 2 mauvaises réponses"
                                >
                                    <Scissors className="w-3.5 h-3.5" />
                                    <span>50/50 ({activePlayer.jokersLeft})</span>
                                </button>
                            </div>

                            {/* Answer Options */}
                            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                                {currentQuestion.options.map((opt, idx) => {
                                    const revealed = selectedOption !== null || timedOut;
                                    const isEliminated = eliminatedOptions.includes(idx);
                                    const isSelected = selectedOption === idx;
                                    const isRight = idx === currentQuestion.correctIndex;

                                    let btnStyle =
                                        'bg-white/[0.04] border-white/15 hover:bg-indigo-500/15 hover:border-indigo-400/50 text-white cursor-pointer';
                                    if (isEliminated && !revealed) {
                                        btnStyle = 'bg-slate-950/60 border-white/5 text-slate-600 line-through opacity-35 cursor-not-allowed';
                                    } else if (revealed) {
                                        if (isRight) {
                                            btnStyle = 'bg-emerald-500/20 border-emerald-400 text-emerald-100 ring-2 ring-emerald-400/30';
                                        } else if (isSelected && !isRight) {
                                            btnStyle = 'bg-rose-500/20 border-rose-400 text-rose-100';
                                        } else {
                                            btnStyle = 'bg-white/[0.02] border-white/5 text-slate-500 opacity-55';
                                        }
                                    }

                                    return (
                                        <button
                                            key={idx}
                                            type="button"
                                            disabled={revealed || isEliminated}
                                            onClick={() => handleSelect(idx)}
                                            className={clsx(
                                                'p-4 rounded-2xl border text-left font-bold text-base transition-all flex items-center justify-between gap-3',
                                                btnStyle
                                            )}
                                        >
                                            <div className="flex items-center gap-3 min-w-0">
                                                <span className="w-7 h-7 rounded-lg bg-white/10 text-xs font-mono font-black flex items-center justify-center shrink-0">
                                                    {String.fromCharCode(65 + idx)}
                                                </span>
                                                <span className="truncate">{opt}</span>
                                            </div>
                                            {revealed && isRight && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                                            {revealed && isSelected && !isRight && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                                        </button>
                                    );
                                })}
                            </div>

                            {/* Feedback + Next Button */}
                            {(selectedOption !== null || timedOut) && (
                                <div className="pt-4 border-t border-white/10 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                                    <div
                                        className={clsx(
                                            'p-3.5 rounded-2xl border text-sm flex-1',
                                            !timedOut && selectedOption === currentQuestion.correctIndex
                                                ? 'bg-emerald-500/10 border-emerald-500/35 text-emerald-200'
                                                : 'bg-rose-500/10 border-rose-500/35 text-rose-200'
                                        )}
                                    >
                                        <div className="font-black mb-0.5 flex items-center justify-between gap-2">
                                            <span>
                                                {timedOut
                                                    ? '⏰ Temps écoulé !'
                                                    : selectedOption === currentQuestion.correctIndex
                                                        ? '🎯 Cible blanchie ! Bonne réponse'
                                                        : '❌ Faute ! Tour de pénalité'}
                                            </span>
                                            {lastPointsGain > 0 && (
                                                <span className="font-mono text-xs px-2 py-0.5 rounded-lg bg-emerald-400 text-slate-950 font-black">
                                                    +{lastPointsGain} pts
                                                </span>
                                            )}
                                        </div>
                                        <div className="text-xs opacity-90">{currentQuestion.explanation}</div>
                                    </div>

                                    <button
                                        type="button"
                                        onClick={handleNext}
                                        className="px-6 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-slate-950 font-black text-sm inline-flex items-center justify-center gap-2 shadow-lg shrink-0 cursor-pointer"
                                    >
                                        <span>
                                            {playMode === 'party' && partyFormat === 'same_set' && currentIdx + 1 >= questions.length && activePlayerIdx + 1 < players.length
                                                ? `Passer à ${players[activePlayerIdx + 1].name}`
                                                : currentIdx + 1 >= questions.length
                                                    ? 'Voir le Podium Final'
                                                    : 'Question Suivante'}
                                        </span>
                                        <ArrowRight className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </motion.div>
                    </AnimatePresence>
                </div>
            )}

            {/* =================================================================
             * PHASE 3 : FINISHED (SOLO RESULT OR PARTY PODIUM)
             * ===============================================================*/}
            {phase === 'finished' && playMode === 'party' && (
                <div className="glass-panel rounded-3xl border border-amber-400/40 bg-gradient-to-b from-slate-900 via-indigo-950/35 to-slate-950 p-6 sm:p-10 space-y-7 shadow-2xl">
                    <div className="text-center space-y-2">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-yellow-400/15 border border-yellow-400/35 text-yellow-300 text-xs font-black uppercase tracking-wider">
                            <Trophy className="w-4 h-4" />
                            <span>Podium Final · Soirée Quiz ({diffMeta.label})</span>
                        </div>
                        <h2 className="text-3xl sm:text-4xl font-black text-white">
                            👑 {sortedPartyPlayers[0]?.name} remporte la soirée !
                        </h2>
                        <p className="text-sm text-slate-400">
                            {sortedPartyPlayers[0]?.points} points · {sortedPartyPlayers[0]?.correct}/{sortedPartyPlayers[0]?.answered} bonnes réponses
                        </p>
                    </div>

                    <div className="space-y-3">
                        {sortedPartyPlayers.map((p, idx) => (
                            <div
                                key={idx}
                                className={clsx(
                                    'p-4 sm:p-5 rounded-2xl border flex items-center justify-between gap-4',
                                    idx === 0
                                        ? 'bg-gradient-to-r from-yellow-500/20 to-amber-500/10 border-yellow-400/50 shadow-lg shadow-yellow-500/10'
                                        : idx === 1
                                            ? 'bg-slate-300/10 border-slate-300/30'
                                            : idx === 2
                                                ? 'bg-amber-700/15 border-amber-600/35'
                                                : 'bg-white/[0.03] border-white/10'
                                )}
                            >
                                <div className="flex items-center gap-4">
                                    <span className="text-2xl sm:text-3xl">
                                        {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : `#${idx + 1}`}
                                    </span>
                                    <div>
                                        <div className="text-xl font-black text-white">{p.name}</div>
                                        <div className="text-xs font-mono text-slate-400">
                                            {p.correct}/{p.answered} bonnes réponses · Série max {p.maxStreak}
                                        </div>
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className={clsx('text-2xl sm:text-3xl font-black font-mono', idx === 0 ? 'text-yellow-300' : 'text-cyan-300')}>
                                        {p.points}
                                    </div>
                                    <div className="text-[10px] uppercase font-bold text-slate-400">points</div>
                                </div>
                            </div>
                        ))}
                    </div>

                    <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
                        <button
                            type="button"
                            onClick={handleCopyPartyWhatsapp}
                            className="px-5 py-3 rounded-2xl bg-emerald-500 hover:bg-emerald-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 shadow-lg cursor-pointer"
                        >
                            {copied ? <Check className="w-4 h-4" /> : <Copy className="w-4 h-4" />}
                            <span>{copied ? 'Copié !' : 'Partager WhatsApp'}</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => {
                                downloadPartyPodiumPng(players, diffMeta.label, partyFormat === 'same_set' ? questions.length : 5);
                                toast.success('Affiche Podium téléchargée !');
                            }}
                            className="px-5 py-3 rounded-2xl bg-cyan-500/20 hover:bg-cyan-500/30 border border-cyan-400/40 text-cyan-200 font-black text-sm inline-flex items-center gap-2 cursor-pointer"
                        >
                            <Download className="w-4 h-4" />
                            <span>Affiche PNG</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => startQuiz()}
                            className="px-6 py-3 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 text-slate-950 font-black text-sm inline-flex items-center gap-2 shadow-lg cursor-pointer"
                        >
                            <RotateCcw className="w-4 h-4" />
                            <span>Revanche !</span>
                        </button>
                        <button
                            type="button"
                            onClick={() => setPhase('setup')}
                            className="px-5 py-3 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm cursor-pointer"
                        >
                            Changer les réglages
                        </button>
                    </div>
                </div>
            )}

            {phase === 'finished' && playMode === 'solo' && soloPlayer && (() => {
                const rank = getRankBadge(soloPlayer.correct, questions.length, difficulty);
                return (
                    <div className="glass-panel rounded-3xl border border-indigo-500/35 bg-slate-900/80 p-6 sm:p-10 text-center space-y-6 shadow-2xl">
                        <div className="inline-flex items-center gap-2 px-4 py-1.5 rounded-full bg-yellow-400/15 border border-yellow-400/35 text-yellow-300 text-xs font-black uppercase tracking-wider">
                            <Trophy className="w-4 h-4" />
                            <span>Manche Terminée · Niveau {diffMeta.label}</span>
                        </div>

                        <div>
                            <div className="text-6xl sm:text-7xl font-black font-mono text-white">
                                {soloPlayer.correct}
                                <span className="text-3xl text-slate-500">/{questions.length}</span>
                            </div>
                            <div className="text-xl font-black font-mono text-cyan-300 mt-1">
                                {soloPlayer.points} points
                            </div>
                            <div className={clsx('text-2xl sm:text-3xl font-black mt-3', rank.color)}>{rank.title}</div>
                            <p className="text-slate-400 text-sm mt-1 max-w-lg mx-auto">{rank.desc}</p>
                        </div>

                        <div className="flex flex-wrap items-center justify-center gap-3 text-xs font-bold">
                            <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-300 inline-flex items-center gap-1.5">
                                <Flame className="w-3.5 h-3.5 text-orange-400" /> Meilleure série : {soloPlayer.maxStreak}
                            </span>
                            <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-300 inline-flex items-center gap-1.5">
                                <Award className="w-3.5 h-3.5 text-yellow-400" /> Record {diffMeta.label} : {Math.max(stats.bestByDifficulty[difficulty] || 0, soloPlayer.correct)}/{questions.length}
                            </span>
                            <span className="px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-300 inline-flex items-center gap-1.5">
                                <Sparkles className="w-3.5 h-3.5 text-cyan-400" /> Top Score : {Math.max(stats.bestPoints, soloPlayer.points)} pts
                            </span>
                        </div>

                        <div className="text-left space-y-2 max-h-72 overflow-y-auto pr-1 pt-2">
                            {answersLog.map((a, i) => (
                                <div
                                    key={i}
                                    className={clsx(
                                        'p-3 rounded-xl border text-xs flex items-start justify-between gap-3',
                                        a.correct
                                            ? 'bg-emerald-500/10 border-emerald-500/25 text-emerald-100'
                                            : 'bg-rose-500/10 border-rose-500/25 text-rose-100'
                                    )}
                                >
                                    <div>
                                        <span className="font-mono font-bold opacity-60 mr-2">Q{i + 1}</span>
                                        <span className="font-semibold">{a.prompt}</span>
                                    </div>
                                    <span className="font-black shrink-0">{a.rightAnswer}</span>
                                </div>
                            ))}
                        </div>

                        <div className="pt-2 flex flex-wrap items-center justify-center gap-3">
                            <button
                                type="button"
                                onClick={() => startQuiz()}
                                className="px-7 py-3.5 rounded-2xl bg-gradient-to-r from-indigo-500 to-cyan-500 hover:from-indigo-400 hover:to-cyan-400 text-slate-950 font-black text-sm inline-flex items-center gap-2 shadow-lg cursor-pointer"
                            >
                                <RotateCcw className="w-4 h-4" />
                                <span>Rejouer ({diffMeta.label})</span>
                            </button>
                            <button
                                type="button"
                                onClick={() => setPhase('setup')}
                                className="px-5 py-3.5 rounded-2xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-sm inline-flex items-center gap-2 cursor-pointer"
                            >
                                <SlidersHorizontal className="w-4 h-4" />
                                <span>Changer de mode / niveau</span>
                            </button>
                        </div>
                    </div>
                );
            })()}

            {phase === 'playing' && !currentQuestion && (
                <div className="glass-panel rounded-3xl p-10 text-center text-slate-400 space-y-3">
                    <HelpCircle className="w-10 h-10 mx-auto text-slate-500" />
                    <p>Pas assez de courses enregistrées pour générer ce quiz.</p>
                    <button
                        type="button"
                        onClick={() => setPhase('setup')}
                        className="px-4 py-2 rounded-xl bg-white/10 text-white text-xs font-bold cursor-pointer"
                    >
                        Retour au menu
                    </button>
                </div>
            )}
        </div>
    );
};
