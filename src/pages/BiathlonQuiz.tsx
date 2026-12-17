import { useState, useEffect, useMemo } from 'react';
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
    Globe,
    Shield,
    Zap,
    Crown,
    Play,
} from 'lucide-react';
import clsx from 'clsx';
// @ts-ignore
import confetti from 'canvas-confetti';

interface StoredQuizStatsV2 {
    bestByDifficulty: Record<QuizDifficulty, number>;
    gamesPlayed: number;
    bestStreak: number;
}

const STORAGE_KEY = 'biathlon_online_quiz_stats_v2';

const DEFAULT_STATS: StoredQuizStatsV2 = {
    bestByDifficulty: { easy: 0, medium: 0, legend: 0 },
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

export const BiathlonQuiz = () => {
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const events = useLiveQuery(() => db.events.toArray());
    const races = useLiveQuery(() => db.races.toArray());

    // Lobby / settings state
    const [phase, setPhase] = useState<'setup' | 'playing' | 'finished'>('setup');
    const [difficulty, setDifficulty] = useState<QuizDifficulty>('medium');
    const [focusCompetitorId, setFocusCompetitorId] = useState<number | null>(null);

    // Active round state
    const [questions, setQuestions] = useState<QuizQuestion[]>([]);
    const [currentIdx, setCurrentIdx] = useState(0);
    const [selectedOption, setSelectedOption] = useState<number | null>(null);
    const [score, setScore] = useState(0);
    const [streak, setStreak] = useState(0);
    const [maxStreak, setMaxStreak] = useState(0);
    const [answersLog, setAnswersLog] = useState<{ prompt: string; correct: boolean; rightAnswer: string }[]>([]);
    const [stats, setStats] = useState<StoredQuizStatsV2>(loadQuizStats);

    const summary = useMemo(() => {
        if (!competitors || !events || !races) return null;
        return getQuizPoolSummary(competitors, events, races);
    }, [competitors, events, races]);

    const selectedAthlete = useMemo(() => {
        if (focusCompetitorId === null || !summary) return null;
        return summary.athletes.find(a => a.id === focusCompetitorId) || null;
    }, [focusCompetitorId, summary]);

    const startQuiz = (diff = difficulty, focusId = focusCompetitorId) => {
        if (!competitors || !events || !races) return;
        const generated = generateQuizQuestions(competitors, events, races, {
            difficulty: diff,
            focusCompetitorId: focusId,
            count: 10,
        });
        setQuestions(generated);
        setCurrentIdx(0);
        setSelectedOption(null);
        setScore(0);
        setStreak(0);
        setMaxStreak(0);
        setAnswersLog([]);
        setPhase('playing');
    };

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
            setPhase('finished');
            const nextStats: StoredQuizStatsV2 = {
                bestByDifficulty: {
                    ...stats.bestByDifficulty,
                    [difficulty]: Math.max(stats.bestByDifficulty[difficulty] || 0, score),
                },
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
        if (phase === 'finished' && questions.length > 0) {
            const threshold = difficulty === 'legend' ? 7 : 8;
            if (score >= threshold) {
                confetti({
                    particleCount: difficulty === 'legend' ? 160 : 120,
                    spread: 85,
                    origin: { y: 0.55 },
                });
            }
        }
    }, [phase, score, questions.length, difficulty]);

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

    if (!competitors || !events || !races || !summary) {
        return <div className="p-8 text-slate-400">Préparation du Quiz Biathlon...</div>;
    }

    if (summary.totalEvents === 0) {
        return (
            <div className="glass-panel p-10 rounded-3xl text-center space-y-4">
                <HelpCircle className="w-12 h-12 text-slate-500 mx-auto" />
                <h1 className="text-2xl font-bold text-white">Pas encore assez de données pour le Quiz</h1>
                <p className="text-slate-400 text-sm">Ajoutez quelques courses et résultats pour débloquer les questions automatiques.</p>
            </div>
        );
    }

    const diffMeta = DIFFICULTY_META[difficulty];
    const quickAthletes = summary.athletes.filter(a => a.racesCount >= 5);
    const otherAthletes = summary.athletes.filter(a => a.racesCount < 5);

    return (
        <div className="max-w-4xl mx-auto space-y-7 pb-16">
            {/* Hero Header */}
            <div className="relative overflow-hidden rounded-3xl border border-white/10 bg-gradient-to-br from-indigo-950/90 via-slate-900 to-cyan-950/80 p-6 sm:p-8 shadow-2xl">
                <div className="pointer-events-none absolute -top-20 -right-16 w-64 h-64 rounded-full bg-cyan-500/20 blur-3xl" />
                <div className="pointer-events-none absolute -bottom-24 -left-16 w-64 h-64 rounded-full bg-indigo-500/20 blur-3xl" />

                <div className="relative z-10 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-cyan-500/15 border border-cyan-400/30 text-cyan-300 text-xs font-black uppercase tracking-widest mb-3">
                            <Brain className="w-3.5 h-3.5" />
                            <span>Mini-Jeu Interactif • {summary.totalRaces} courses analysées</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-black text-white tracking-tight">
                            Quiz Biathlon
                        </h1>
                        <p className="text-slate-300 text-sm mt-1.5">
                            Choisissez votre difficulté et jouez sur tout le circuit ou en mode spécial sur votre athlète !
                        </p>
                    </div>

                    <div className="flex items-center gap-2.5 shrink-0">
                        {(['easy', 'medium', 'legend'] as QuizDifficulty[]).map(d => (
                            <div
                                key={d}
                                className={clsx(
                                    'px-3 py-2.5 rounded-2xl bg-slate-950/60 border text-center min-w-[72px]',
                                    d === 'easy'
                                        ? 'border-emerald-500/30'
                                        : d === 'medium'
                                            ? 'border-blue-500/30'
                                            : 'border-rose-500/30'
                                )}
                            >
                                <div
                                    className={clsx(
                                        'text-[10px] font-black uppercase tracking-wider',
                                        d === 'easy' ? 'text-emerald-400' : d === 'medium' ? 'text-blue-400' : 'text-rose-400'
                                    )}
                                >
                                    {DIFFICULTY_META[d].label}
                                </div>
                                <div className="text-lg font-black font-mono text-white">
                                    {stats.bestByDifficulty[d]}/10
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </div>

            {/* ================================================================= */}
            {/* PHASE 1: SETUP LOBBY (Difficulty + Athlete Focus Selector)        */}
            {/* ================================================================= */}
            {phase === 'setup' && (
                <div className="space-y-6">
                    {/* 1. Difficulty Picker */}
                    <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-4">
                        <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-300">
                            <SlidersHorizontal className="w-4 h-4 text-cyan-400" />
                            <span>1. Niveau de difficulté</span>
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-3 gap-3.5">
                            {(['easy', 'medium', 'legend'] as QuizDifficulty[]).map(d => {
                                const meta = DIFFICULTY_META[d];
                                const Icon = meta.icon;
                                const isActive = difficulty === d;
                                return (
                                    <button
                                        key={d}
                                        type="button"
                                        onClick={() => setDifficulty(d)}
                                        className={clsx(
                                            'p-4 rounded-2xl border text-left transition-all flex flex-col justify-between gap-2.5 cursor-pointer',
                                            isActive
                                                ? meta.cardActiveClass
                                                : 'border-white/10 bg-slate-900/50 hover:bg-slate-800/70 hover:border-white/20'
                                        )}
                                    >
                                        <div className="flex items-center justify-between">
                                            <span className={clsx('inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black border', meta.badgeClass)}>
                                                <Icon className="w-3.5 h-3.5" />
                                                {meta.label}
                                            </span>
                                            <span className="text-[11px] font-bold text-slate-400">{meta.subtitle}</span>
                                        </div>
                                        <p className="text-xs text-slate-300 leading-relaxed">{meta.description}</p>
                                    </button>
                                );
                            })}
                        </div>
                    </div>

                    {/* 2. Athlete Focus Picker */}
                    <div className="glass-panel p-6 rounded-3xl border border-white/10 space-y-4">
                        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                            <div className="flex items-center gap-2 text-sm font-black uppercase tracking-wider text-slate-300">
                                <User className="w-4 h-4 text-indigo-400" />
                                <span>2. Thème des questions</span>
                            </div>
                            <span className="text-xs text-slate-400">
                                {focusCompetitorId === null
                                    ? 'Équilibré sur tous les athlètes réguliers (anti-monopole actif)'
                                    : `Majorité de questions sur ${selectedAthlete?.firstName} & avec ${selectedAthlete?.firstName} en réponse`}
                            </span>
                        </div>

                        {/* General balanced mode button */}
                        <button
                            type="button"
                            onClick={() => setFocusCompetitorId(null)}
                            className={clsx(
                                'w-full p-4 rounded-2xl border text-left transition-all flex items-center justify-between gap-4 cursor-pointer',
                                focusCompetitorId === null
                                    ? 'border-cyan-400 bg-cyan-500/15 ring-2 ring-cyan-400/25'
                                    : 'border-white/10 bg-slate-900/50 hover:bg-slate-800/70'
                            )}
                        >
                            <div className="flex items-center gap-3">
                                <div className="w-10 h-10 rounded-xl bg-cyan-500/20 text-cyan-300 flex items-center justify-center shrink-0">
                                    <Globe className="w-5 h-5" />
                                </div>
                                <div>
                                    <div className="font-black text-white">Tous les athlètes (Mode Équilibré)</div>
                                    <div className="text-xs text-slate-400">
                                        Met en avant les {summary.totalRegulars} athlètes réguliers — max 1 seule bonne réponse par athlète dans la partie !
                                    </div>
                                </div>
                            </div>
                            {focusCompetitorId === null && <CheckCircle2 className="w-5 h-5 text-cyan-400 shrink-0" />}
                        </button>

                        {/* Regular athletes quick-pick pills */}
                        <div className="space-y-2.5 pt-1">
                            <div className="text-xs font-bold text-slate-400 uppercase tracking-wider">
                                Ou sélectionnez un athlète (Mode Spécial) :
                            </div>
                            <div className="flex flex-wrap gap-2">
                                {quickAthletes.map(a => {
                                    const active = focusCompetitorId === a.id;
                                    return (
                                        <button
                                            key={a.id}
                                            type="button"
                                            onClick={() => setFocusCompetitorId(a.id)}
                                            className={clsx(
                                                'px-3.5 py-2 rounded-xl text-xs font-bold border transition-all flex items-center gap-2 cursor-pointer',
                                                active
                                                    ? 'bg-indigo-500 text-white border-indigo-300 shadow-lg shadow-indigo-500/25 scale-[1.02]'
                                                    : 'bg-slate-800/70 text-slate-200 border-white/10 hover:border-indigo-400/50 hover:bg-slate-800'
                                            )}
                                        >
                                            <span>{a.firstName}</span>
                                            <span className={clsx('text-[10px] font-mono px-1.5 py-0.5 rounded-md', active ? 'bg-white/20 text-white' : 'bg-white/5 text-slate-400')}>
                                                {a.racesCount}
                                            </span>
                                        </button>
                                    );
                                })}
                            </div>

                            {otherAthletes.length > 0 && (
                                <div className="pt-1">
                                    <select
                                        value={otherAthletes.some(a => a.id === focusCompetitorId) ? String(focusCompetitorId) : ''}
                                        onChange={e => setFocusCompetitorId(e.target.value ? Number(e.target.value) : null)}
                                        className="bg-slate-900 border border-white/10 rounded-xl px-3 py-2 text-xs text-slate-300 focus:outline-none focus:border-indigo-400"
                                    >
                                        <option value="">Autres athlètes (&lt; 5 courses)...</option>
                                        {otherAthletes.map(a => (
                                            <option key={a.id} value={a.id}>
                                                {a.firstName} ({a.racesCount} course{a.racesCount > 1 ? 's' : ''})
                                            </option>
                                        ))}
                                    </select>
                                </div>
                            )}
                        </div>
                    </div>

                    {/* Launch CTA */}
                    <div className="flex justify-center pt-1">
                        <button
                            type="button"
                            onClick={() => startQuiz()}
                            className="inline-flex items-center gap-3 px-8 py-4 rounded-2xl bg-gradient-to-r from-cyan-500 via-blue-600 to-indigo-600 hover:from-cyan-400 hover:via-blue-500 hover:to-indigo-500 text-white font-black text-base shadow-2xl shadow-cyan-500/25 transition-all hover:scale-[1.02] active:scale-[0.99] cursor-pointer"
                        >
                            <Play className="w-5 h-5 fill-current" />
                            <span>
                                Lancer le Quiz • {diffMeta.label}
                                {selectedAthlete ? ` (${selectedAthlete.firstName})` : ''}
                            </span>
                        </button>
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* PHASE 2: PLAYING                                                  */}
            {/* ================================================================= */}
            {phase === 'playing' && currentQuestion && (
                <div className="space-y-6">
                    {/* HUD: Active Mode + Progress + Score + Streak */}
                    <div className="glass-panel p-4 rounded-2xl border border-white/10 space-y-3">
                        <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                            <div className="flex flex-wrap items-center gap-2">
                                <span className="font-bold text-slate-300">
                                    Question <span className="text-white font-black">{currentIdx + 1}</span> / {questions.length}
                                </span>
                                <span className={clsx('px-2.5 py-0.5 rounded-full text-[11px] font-black border', diffMeta.badgeClass)}>
                                    {diffMeta.label}
                                </span>
                                {selectedAthlete && (
                                    <span className="px-2.5 py-0.5 rounded-full text-[11px] font-black border bg-indigo-500/20 text-indigo-300 border-indigo-400/40">
                                        🎯 Spécial {selectedAthlete.firstName}
                                    </span>
                                )}
                            </div>

                            <div className="flex items-center gap-3">
                                <span
                                    className={clsx(
                                        'inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-black border',
                                        streak >= 2
                                            ? 'bg-orange-500/20 text-orange-300 border-orange-500/40 animate-pulse'
                                            : 'bg-white/5 text-slate-400 border-white/10'
                                    )}
                                >
                                    <Flame className="w-3.5 h-3.5" />
                                    Série {streak}
                                </span>
                                <span className="inline-flex items-center gap-1.5 font-mono font-black text-emerald-400">
                                    <Trophy className="w-4 h-4" />
                                    {score} pt{score > 1 ? 's' : ''}
                                </span>
                                <button
                                    type="button"
                                    onClick={() => setPhase('setup')}
                                    className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 border border-white/10 text-xs font-bold text-slate-300 transition-colors cursor-pointer"
                                    title="Changer de difficulté ou d'athlète"
                                >
                                    ⚙️ Mode
                                </button>
                            </div>
                        </div>

                        <div className="h-2.5 w-full rounded-full bg-slate-800 overflow-hidden">
                            <div
                                className={clsx(
                                    'h-full rounded-full transition-all duration-300',
                                    difficulty === 'legend'
                                        ? 'bg-gradient-to-r from-rose-500 via-amber-500 to-yellow-400'
                                        : difficulty === 'easy'
                                            ? 'bg-gradient-to-r from-emerald-400 to-cyan-400'
                                            : 'bg-gradient-to-r from-cyan-400 via-blue-500 to-indigo-500'
                                )}
                                style={{
                                    width: `${((currentIdx + (selectedOption !== null ? 1 : 0)) / questions.length) * 100}%`,
                                }}
                            />
                        </div>
                    </div>

                    {/* Question Card */}
                    <div className="glass-panel p-6 sm:p-8 rounded-3xl border border-white/10 shadow-2xl space-y-6">
                        <div className="flex items-center justify-between gap-2">
                            <span className={clsx('px-3 py-1 rounded-full text-xs font-black border', currentQuestion.categoryColor)}>
                                {currentQuestion.category}
                            </span>
                            {currentQuestion.difficulty === 'legend' && (
                                <span className="text-[11px] font-black uppercase tracking-wider text-rose-300">
                                    🔥 Question Légende
                                </span>
                            )}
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

                                let btnClass =
                                    'bg-slate-800/70 hover:bg-slate-800 border-white/10 hover:border-cyan-400/50 text-white';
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
                                            <span
                                                className={clsx(
                                                    'w-8 h-8 rounded-xl flex items-center justify-center font-black text-xs shrink-0',
                                                    isAnswered && isRight
                                                        ? 'bg-emerald-500 text-slate-950'
                                                        : isAnswered && isChosen && !isRight
                                                            ? 'bg-rose-500 text-white'
                                                            : 'bg-white/10 text-slate-300 group-hover:bg-cyan-500 group-hover:text-slate-950 transition-colors'
                                                )}
                                            >
                                                {letter}
                                            </span>
                                            <span className="font-bold text-sm sm:text-base leading-snug">{opt}</span>
                                        </div>
                                        {isAnswered && isRight && <CheckCircle2 className="w-5 h-5 text-emerald-400 shrink-0" />}
                                        {isAnswered && isChosen && !isRight && <XCircle className="w-5 h-5 text-rose-400 shrink-0" />}
                                    </button>
                                );
                            })}
                        </div>

                        {/* Explanation & Next Button */}
                        {selectedOption !== null && (
                            <div
                                className={clsx(
                                    'p-4 sm:p-5 rounded-2xl border flex flex-col sm:flex-row sm:items-center justify-between gap-4 animate-in fade-in',
                                    selectedOption === currentQuestion.correctIndex
                                        ? 'bg-emerald-500/10 border-emerald-500/30'
                                        : 'bg-rose-500/10 border-rose-500/30'
                                )}
                            >
                                <div className="space-y-1">
                                    <div
                                        className={clsx(
                                            'text-xs font-black uppercase tracking-wider',
                                            selectedOption === currentQuestion.correctIndex ? 'text-emerald-300' : 'text-rose-300'
                                        )}
                                    >
                                        {selectedOption === currentQuestion.correctIndex
                                            ? '✅ Bonne réponse !'
                                            : '❌ Raté — Tour de pénalité !'}
                                    </div>
                                    <p className="text-sm text-slate-200 leading-relaxed">{currentQuestion.explanation}</p>
                                </div>

                                <button
                                    type="button"
                                    onClick={handleNext}
                                    className="inline-flex items-center justify-center gap-2 px-5 py-3 rounded-xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black text-sm shadow-lg shrink-0 transition-all cursor-pointer"
                                >
                                    <span>{currentIdx + 1 >= questions.length ? 'Voir le bilan' : 'Suivante'}</span>
                                    <ArrowRight className="w-4 h-4" />
                                </button>
                            </div>
                        )}
                    </div>
                </div>
            )}

            {/* ================================================================= */}
            {/* PHASE 3: FINAL SCORECARD                                          */}
            {/* ================================================================= */}
            {phase === 'finished' && (
                <div className="space-y-6">
                    {(() => {
                        const rank = getRankBadge(score, questions.length, difficulty);
                        return (
                            <div className="glass-panel p-8 rounded-3xl border border-white/10 text-center space-y-5 relative overflow-hidden">
                                <div className="inline-flex items-center justify-center w-20 h-20 rounded-3xl bg-gradient-to-br from-yellow-400/20 to-cyan-500/20 border border-yellow-400/40 mx-auto">
                                    <Award className="w-10 h-10 text-yellow-300" />
                                </div>

                                <div className="flex flex-wrap justify-center gap-2">
                                    <span className={clsx('px-3 py-1 rounded-full text-xs font-black border', diffMeta.badgeClass)}>
                                        Niveau {diffMeta.label}
                                    </span>
                                    {selectedAthlete && (
                                        <span className="px-3 py-1 rounded-full text-xs font-black border bg-indigo-500/20 text-indigo-300 border-indigo-400/40">
                                            🎯 Spécial {selectedAthlete.firstName}
                                        </span>
                                    )}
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
                                        🏆 Record ({diffMeta.label}) :{' '}
                                        <span className="text-yellow-300">{stats.bestByDifficulty[difficulty]}/10</span>
                                    </div>
                                </div>

                                <div className="pt-3 flex flex-wrap justify-center gap-3">
                                    <button
                                        type="button"
                                        onClick={() => startQuiz()}
                                        className="inline-flex items-center gap-2 px-6 py-3.5 rounded-2xl bg-gradient-to-r from-cyan-500 to-blue-600 hover:from-cyan-400 hover:to-blue-500 text-white font-black shadow-xl shadow-cyan-500/20 transition-all hover:scale-[1.02] cursor-pointer"
                                    >
                                        <RotateCcw className="w-5 h-5" />
                                        <span>Rejouer (10 nouvelles questions)</span>
                                    </button>
                                    <button
                                        type="button"
                                        onClick={() => setPhase('setup')}
                                        className="inline-flex items-center gap-2 px-5 py-3.5 rounded-2xl bg-white/5 hover:bg-white/10 border border-white/15 text-slate-200 font-bold transition-all cursor-pointer"
                                    >
                                        <SlidersHorizontal className="w-4 h-4" />
                                        <span>Changer difficulté / athlète</span>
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
