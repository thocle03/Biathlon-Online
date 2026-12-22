import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import {
    X,
    Sparkles,
    Shuffle,
    User,
    RotateCw,
    ExternalLink,
    Download,
    Gift,
    Crown,
    Globe,
    Award,
} from 'lucide-react';
import clsx from 'clsx';
import {
    ALL_BADGES,
    CARD_STAT_DESCRIPTIONS,
    downloadCardAsPng,
    type AthleteCardData,
    type CardTier,
} from '../utils/cardsAndBadges';
import { HoloTiltWrapper, HoloGlareOverlay } from './HoloTiltCard';
import { BADGE_TIER_STYLE, BadgeShieldEmblem } from './BadgeMiniCard';
import { TIER_STYLES, CardSurfaceDecoration } from './collectorCardTheme';

interface PackOpeningModalProps {
    isOpen: boolean;
    cards: AthleteCardData[];
    modeLabel: string;
    onClose: () => void;
}

type RevealStage = 'select' | 'sealed' | 'flare' | 'archetype' | 'ovr' | 'revealed';

const BADGE_TIER_ORDER: Record<'legend' | 'gold' | 'bronze' | 'locked', number> = {
    legend: 3,
    gold: 2,
    bronze: 1,
    locked: 0,
};

const RARITY_FX: Record<CardTier, {
    label: string;
    beam: string;
    glow: string;
    text: string;
    confetti: string[];
}> = {
    legend: {
        label: '💎 LÉGENDE DIAMANT',
        beam: 'from-cyan-300 via-fuchsia-400 to-emerald-300',
        glow: 'shadow-[0_0_95px_rgba(56,189,248,0.68),0_0_55px_rgba(217,70,239,0.52)]',
        text: 'bg-clip-text text-transparent bg-gradient-to-r from-cyan-200 via-white to-fuchsia-300',
        confetti: ['#38bdf8', '#e879f9', '#34d399', '#ffffff', '#facc15'],
    },
    gold: {
        label: '★ CARTE OR',
        beam: 'from-yellow-200 via-amber-400 to-yellow-600',
        glow: 'shadow-[0_0_85px_rgba(250,204,21,0.55)]',
        text: 'bg-clip-text text-transparent bg-gradient-to-r from-yellow-100 via-yellow-300 to-amber-500',
        confetti: ['#fde047', '#f59e0b', '#ffffff', '#fbbf24'],
    },
    silver: {
        label: '◆ CARTE ARGENT',
        beam: 'from-white via-slate-300 to-slate-500',
        glow: 'shadow-[0_0_70px_rgba(203,213,225,0.45)]',
        text: 'bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-slate-400',
        confetti: ['#f8fafc', '#cbd5e1', '#94a3b8'],
    },
    bronze: {
        label: '● CARTE BRONZE',
        beam: 'from-orange-300 via-amber-600 to-amber-900',
        glow: 'shadow-[0_0_65px_rgba(234,88,12,0.45)]',
        text: 'bg-clip-text text-transparent bg-gradient-to-r from-orange-200 via-amber-400 to-orange-600',
        confetti: ['#fdba74', '#ea580c', '#f59e0b'],
    },
};

export const PackOpeningModal = ({ isOpen, cards, modeLabel, onClose }: PackOpeningModalProps) => {
    const navigate = useNavigate();
    const [stage, setStage] = useState<RevealStage>('select');
    const [drawMode, setDrawMode] = useState<'random' | 'pick'>('random');
    const [pickedId, setPickedId] = useState<number | null>(null);
    const [drawnCard, setDrawnCard] = useState<AthleteCardData | null>(null);
    const [isFlipped, setIsFlipped] = useState(false);

    useEffect(() => {
        if (!isOpen) {
            setStage('select');
            setDrawnCard(null);
            setIsFlipped(false);
        }
    }, [isOpen]);

    useEffect(() => {
        if (!isOpen) return;
        const onKey = (e: KeyboardEvent) => {
            if (e.key === 'Escape') onClose();
        };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isOpen, onClose]);

    const fireConfetti = useCallback((tier: CardTier) => {
        const colors = RARITY_FX[tier].confetti;
        const count = tier === 'legend' ? 140 : tier === 'gold' ? 95 : 55;
        confetti({
            particleCount: count,
            spread: 85,
            origin: { y: 0.55 },
            colors,
            zIndex: 9999,
        });
        if (tier === 'legend' || tier === 'gold') {
            setTimeout(() => {
                confetti({
                    particleCount: Math.round(count * 0.65),
                    angle: 60,
                    spread: 60,
                    origin: { x: 0.12, y: 0.65 },
                    colors,
                    zIndex: 9999,
                });
                confetti({
                    particleCount: Math.round(count * 0.65),
                    angle: 120,
                    spread: 60,
                    origin: { x: 0.88, y: 0.65 },
                    colors,
                    zIndex: 9999,
                });
            }, 220);
        }
    }, []);

    const preparePack = (specificId?: number) => {
        if (cards.length === 0) return;
        let target: AthleteCardData | undefined;
        if (specificId !== undefined) {
            target = cards.find(c => c.id === specificId);
        } else {
            const idx = Math.floor(Math.random() * cards.length);
            target = cards[idx];
        }
        if (!target) target = cards[0];
        setDrawnCard(target);
        setIsFlipped(false);
        setStage('sealed');
    };

    const ripPackOpen = () => {
        if (!drawnCard || stage !== 'sealed') return;
        setStage('flare');
        setTimeout(() => setStage('archetype'), 650);
        setTimeout(() => setStage('ovr'), 1500);
        setTimeout(() => {
            setStage('revealed');
            fireConfetti(drawnCard.tier);
        }, 2350);
    };

    const skipToReveal = () => {
        if (!drawnCard) return;
        setStage('revealed');
        fireConfetti(drawnCard.tier);
    };

    if (!isOpen) return null;

    const fx = drawnCard ? RARITY_FX[drawnCard.tier] : RARITY_FX.gold;
    const st = drawnCard ? TIER_STYLES[drawnCard.tier] : TIER_STYLES.gold;
    const isLegend = drawnCard?.tier === 'legend';
    const initials = drawnCard ? drawnCard.firstName.slice(0, 2).toUpperCase() : '';
    const sortedBadges = drawnCard
        ? [...drawnCard.badges].sort((a, b) => BADGE_TIER_ORDER[b.tier] - BADGE_TIER_ORDER[a.tier])
        : [];

    const backEmblemSize: 'card-lg' | 'card-md' | 'card-sm' | 'card-xs' = !drawnCard
        ? 'card-md'
        : drawnCard.badges.length <= 6
            ? 'card-lg'
            : drawnCard.badges.length <= 12
                ? 'card-md'
                : drawnCard.badges.length <= 18
                    ? 'card-sm'
                    : 'card-xs';

    const backGapClass = !drawnCard
        ? 'gap-2.5'
        : drawnCard.badges.length <= 6
            ? 'gap-3'
            : drawnCard.badges.length <= 12
                ? 'gap-2.5'
                : drawnCard.badges.length <= 18
                    ? 'gap-2'
                    : 'gap-1.5';

    return (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/92 backdrop-blur-xl overflow-y-auto">
            {/* Ambient Dynamic Background Glow */}
            <div className="pointer-events-none fixed inset-0 overflow-hidden">
                <motion.div
                    animate={{
                        opacity: stage === 'flare' ? 0.95 : stage === 'revealed' ? 0.45 : 0.25,
                        scale: stage === 'flare' ? 1.5 : 1,
                    }}
                    transition={{ duration: 0.5 }}
                    className={clsx(
                        'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[540px] h-[540px] rounded-full blur-[125px] bg-gradient-to-br',
                        stage === 'select' || stage === 'sealed'
                            ? 'from-cyan-400/45 via-fuchsia-500/35 to-amber-400/40'
                            : fx.beam
                    )}
                />
            </div>

            {/* Close button */}
            <button
                type="button"
                onClick={onClose}
                className="fixed top-5 right-5 z-50 p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors cursor-pointer"
                title="Fermer (Échap)"
            >
                <X className="w-5 h-5" />
            </button>

            <div className="relative z-10 w-full max-w-2xl flex flex-col items-center justify-center py-6">
                <AnimatePresence mode="wait">
                    {/* STAGE 0: PACK SETUP */}
                    {stage === 'select' && (
                        <motion.div
                            key="select"
                            initial={{ opacity: 0, scale: 0.94, y: 18 }}
                            animate={{ opacity: 1, scale: 1, y: 0 }}
                            exit={{ opacity: 0, scale: 0.94 }}
                            className="w-full max-w-lg rounded-3xl border border-white/15 bg-slate-900/90 p-6 sm:p-8 shadow-2xl space-y-6"
                        >
                            <div className="text-center space-y-2">
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-gradient-to-r from-cyan-500/20 via-fuchsia-500/20 to-amber-500/20 border border-cyan-300/40 text-cyan-100">
                                    <Gift className="w-3.5 h-3.5 text-amber-300" /> Pack Opening · {modeLabel}
                                </span>
                                <h2 className="text-3xl font-black bg-clip-text text-transparent bg-gradient-to-r from-cyan-200 via-white to-fuchsia-300">
                                    Booster Collector
                                </h2>
                                <p className="text-xs text-slate-400">
                                    Déchire un booster holographique aléatoire ou choisis un biathlète précis pour lancer la révélation !
                                </p>
                            </div>

                            <div className="grid grid-cols-2 gap-3">
                                <button
                                    type="button"
                                    onClick={() => setDrawMode('random')}
                                    className={clsx(
                                        'p-4 rounded-2xl border text-left transition-all cursor-pointer',
                                        drawMode === 'random'
                                            ? 'bg-gradient-to-br from-amber-500/20 to-fuchsia-500/20 border-amber-400/60 shadow-lg'
                                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    <Shuffle className="w-5 h-5 text-amber-300 mb-2" />
                                    <div className="font-black text-white text-sm">Pack Aléatoire</div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">Tirage surprise parmi {cards.length} cartes</div>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        setDrawMode('pick');
                                        if (pickedId === null && cards[0]) setPickedId(cards[0].id);
                                    }}
                                    className={clsx(
                                        'p-4 rounded-2xl border text-left transition-all cursor-pointer',
                                        drawMode === 'pick'
                                            ? 'bg-gradient-to-br from-cyan-500/20 to-violet-500/20 border-cyan-400/60 shadow-lg'
                                            : 'bg-white/5 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    <User className="w-5 h-5 text-cyan-300 mb-2" />
                                    <div className="font-black text-white text-sm">Choisir l'Athlète</div>
                                    <div className="text-[11px] text-slate-400 mt-0.5">Révélation sur mesure</div>
                                </button>
                            </div>

                            {drawMode === 'pick' && (
                                <div className="space-y-2">
                                    <label className="text-xs font-bold uppercase tracking-wider text-slate-400">
                                        Athlète à révéler
                                    </label>
                                    <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-44 overflow-y-auto pr-1">
                                        {cards.map(c => (
                                            <button
                                                key={c.id}
                                                type="button"
                                                onClick={() => setPickedId(c.id)}
                                                className={clsx(
                                                    'px-3 py-2 rounded-xl text-xs font-bold border transition-all truncate text-left cursor-pointer',
                                                    pickedId === c.id
                                                        ? 'bg-cyan-500/25 border-cyan-400 text-white'
                                                        : 'bg-white/5 border-white/10 text-slate-300 hover:bg-white/10'
                                                )}
                                            >
                                                {c.firstName}
                                            </button>
                                        ))}
                                    </div>
                                </div>
                            )}

                            <button
                                type="button"
                                onClick={() => preparePack(drawMode === 'pick' && pickedId !== null ? pickedId : undefined)}
                                className="w-full py-4 rounded-2xl bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300 text-slate-950 font-black text-base shadow-2xl shadow-cyan-500/25 hover:scale-[1.02] active:scale-[0.99] transition-transform flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Sparkles className="w-5 h-5" />
                                <span>Préparer le Booster !</span>
                            </button>
                        </motion.div>
                    )}

                    {/* STAGE 1: PREMIUM DIAMOND-FACETED FOIL BOOSTER PACK */}
                    {stage === 'sealed' && drawnCard && (
                        <motion.div
                            key="sealed"
                            initial={{ opacity: 0, scale: 0.78, rotate: -5 }}
                            animate={{ opacity: 1, scale: 1, rotate: 0 }}
                            exit={{ opacity: 0, scale: 1.4 }}
                            className="flex flex-col items-center gap-6"
                        >
                            <HoloTiltWrapper tier="legend" onClick={ripPackOpen}>
                                <motion.div
                                    whileHover={{ scale: 1.03 }}
                                    whileTap={{ scale: 0.96 }}
                                    animate={{ y: [0, -8, 0] }}
                                    transition={{ duration: 3, repeat: Infinity, ease: 'easeInOut' }}
                                    className="relative w-[290px] sm:w-[310px] select-none cursor-pointer"
                                >
                                    {/* Top Metallic Foil Crimp Seal */}
                                    <div className="mx-3 h-5 rounded-t-xl bg-gradient-to-r from-cyan-200 via-white via-fuchsia-200 to-amber-200 border-x border-t border-white/60 relative overflow-hidden shadow-lg">
                                        <div
                                            className="absolute inset-0 opacity-45"
                                            style={{
                                                backgroundImage:
                                                    'repeating-linear-gradient(90deg, rgba(15,23,42,0.45) 0px, rgba(15,23,42,0.45) 3px, transparent 3px, transparent 7px)',
                                            }}
                                        />
                                        <div className="absolute inset-x-0 bottom-0 h-[2px] bg-slate-950/60" />
                                    </div>

                                    {/* Main Faceted Prismatic Pack Body (Matches Collector Card Aesthetics) */}
                                    <div className="relative rounded-[1.85rem] p-[3px] bg-gradient-to-br from-cyan-300 via-fuchsia-300 via-amber-200 to-emerald-300 shadow-[0_0_55px_rgba(56,189,248,0.42),0_0_30px_rgba(217,70,239,0.3)]">
                                        <div className="relative rounded-[1.7rem] bg-gradient-to-br from-sky-950 via-indigo-950 to-slate-950 p-6 min-h-[405px] flex flex-col items-center justify-between overflow-hidden">
                                            {/* Same Geometric Diamond Facets as Legend Collector Cards */}
                                            <CardSurfaceDecoration st={TIER_STYLES.legend} isLegend={true} />
                                            <HoloGlareOverlay tier="legend" />

                                            {/* Animated Diagonal Foil Sheen Sweep */}
                                            <motion.div
                                                animate={{ x: ['-140%', '220%'] }}
                                                transition={{ duration: 2.8, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut' }}
                                                className="pointer-events-none absolute inset-y-0 w-24 -skew-x-12 bg-gradient-to-r from-transparent via-white/25 to-transparent"
                                            />

                                            {/* Top Pack Header */}
                                            <div className="relative z-10 w-full text-center space-y-2">
                                                <div className="inline-flex items-center gap-1.5 px-3 py-0.5 rounded-full bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300 text-slate-950 text-[10px] font-black tracking-[0.2em] uppercase shadow-md">
                                                    ✦ BIATHLONPRO ✦
                                                </div>
                                                <div className="h-[1.5px] w-full bg-gradient-to-r from-cyan-400/0 via-fuchsia-300/80 to-emerald-300/0" />
                                            </div>

                                            {/* Central Collector Crest Emblem (SVG Shield + 5 Illuminated Targets) */}
                                            <div className="relative z-10 flex flex-col items-center gap-3 my-3">
                                                <div className="relative w-32 h-32 rounded-full bg-slate-950/85 border-2 border-cyan-200 shadow-[0_0_35px_rgba(103,232,249,0.5),0_0_20px_rgba(232,121,249,0.35)] flex flex-col items-center justify-center">
                                                    <div className="pointer-events-none absolute -inset-2 rounded-full border border-fuchsia-300/35" />
                                                    <svg viewBox="0 0 80 80" className="w-16 h-16 drop-shadow-[0_0_12px_rgba(165,243,252,0.85)]" fill="none">
                                                        <defs>
                                                            <linearGradient id="packCrestGrad" x1="0%" y1="0%" x2="100%" y2="100%">
                                                                <stop offset="0%" stopColor="#a5f3fc" />
                                                                <stop offset="50%" stopColor="#ffffff" />
                                                                <stop offset="100%" stopColor="#f0abfc" />
                                                            </linearGradient>
                                                        </defs>
                                                        <polygon
                                                            points="40,6 68,20 64,54 40,74 16,54 12,20"
                                                            fill="rgba(56,189,248,0.16)"
                                                            stroke="url(#packCrestGrad)"
                                                            strokeWidth="2.8"
                                                            strokeLinejoin="round"
                                                        />
                                                        <circle cx="40" cy="37" r="14" stroke="url(#packCrestGrad)" strokeWidth="2.4" />
                                                        <circle cx="40" cy="37" r="4" fill="#ffffff" />
                                                        <path d="M40 16V24M40 50V58M19 37H27M53 37H61" stroke="url(#packCrestGrad)" strokeWidth="2.4" strokeLinecap="round" />
                                                    </svg>
                                                    <div className="flex gap-1.5 mt-1">
                                                        {[0, 1, 2, 3, 4].map(i => (
                                                            <span
                                                                key={i}
                                                                className="w-1.5 h-1.5 rounded-full bg-cyan-200 shadow-[0_0_6px_rgba(165,243,252,0.95)]"
                                                            />
                                                        ))}
                                                    </div>
                                                </div>

                                                <div className="text-center">
                                                    <div className="text-2xl font-black tracking-[0.14em] uppercase bg-clip-text text-transparent bg-gradient-to-br from-white via-cyan-200 to-fuchsia-300">
                                                        PACK COLLECTOR
                                                    </div>
                                                    <div className="text-[11px] font-bold uppercase tracking-[0.18em] text-cyan-200/80 mt-0.5">
                                                        {modeLabel}
                                                    </div>
                                                </div>
                                            </div>

                                            {/* Bottom Pack Strip */}
                                            <div className="relative z-10 w-full space-y-2.5">
                                                <div className="h-[1.5px] w-full bg-gradient-to-r from-cyan-400/0 via-fuchsia-300/80 to-emerald-300/0" />
                                                <div className="flex items-center justify-center gap-2 text-[10px] font-black uppercase tracking-wider text-slate-300/90">
                                                    <span className="text-cyan-200">💎 Diamant</span>
                                                    <span>·</span>
                                                    <span className="text-yellow-300">★ Or</span>
                                                    <span>·</span>
                                                    <span className="text-slate-200">◆ Argent</span>
                                                    <span>·</span>
                                                    <span className="text-amber-400">● Bronze</span>
                                                </div>
                                                <div className="w-full py-2.5 rounded-xl bg-gradient-to-r from-cyan-400/25 via-fuchsia-400/25 to-emerald-400/25 border border-cyan-200/50 text-center text-xs font-black text-white uppercase tracking-widest animate-pulse">
                                                    Cliquer pour ouvrir ✦
                                                </div>
                                            </div>
                                        </div>
                                    </div>

                                    {/* Bottom Metallic Foil Crimp Seal */}
                                    <div className="mx-3 h-5 rounded-b-xl bg-gradient-to-r from-emerald-200 via-cyan-200 via-white to-fuchsia-200 border-x border-b border-white/60 relative overflow-hidden shadow-lg">
                                        <div
                                            className="absolute inset-0 opacity-45"
                                            style={{
                                                backgroundImage:
                                                    'repeating-linear-gradient(90deg, rgba(15,23,42,0.45) 0px, rgba(15,23,42,0.45) 3px, transparent 3px, transparent 7px)',
                                            }}
                                        />
                                        <div className="absolute inset-x-0 top-0 h-[2px] bg-slate-950/60" />
                                    </div>
                                </motion.div>
                            </HoloTiltWrapper>
                            <p className="text-xs text-slate-400 font-semibold">
                                Touche le booster pour déchirer l'emballage…
                            </p>
                        </motion.div>
                    )}

                    {/* STAGE 2: RARITY LIGHT FLARE */}
                    {stage === 'flare' && drawnCard && (
                        <motion.div
                            key="flare"
                            initial={{ opacity: 0, scale: 0.4 }}
                            animate={{ opacity: 1, scale: 1.1 }}
                            exit={{ opacity: 0, scale: 1.6 }}
                            transition={{ duration: 0.45 }}
                            onClick={skipToReveal}
                            className="text-center space-y-4 cursor-pointer"
                        >
                            <div className={clsx('px-8 py-4 rounded-3xl bg-gradient-to-r text-slate-950 font-black text-2xl sm:text-4xl tracking-widest uppercase', fx.beam, fx.glow)}>
                                {fx.label}
                            </div>
                        </motion.div>
                    )}

                    {/* STAGE 3: ARCHETYPE SUSPENSE */}
                    {stage === 'archetype' && drawnCard && (
                        <motion.div
                            key="archetype"
                            initial={{ opacity: 0, y: 30, scale: 0.8 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            exit={{ opacity: 0, y: -25 }}
                            transition={{ type: 'spring', stiffness: 260, damping: 20 }}
                            onClick={skipToReveal}
                            className="text-center space-y-4 cursor-pointer"
                        >
                            <div className="text-xs font-black uppercase tracking-[0.28em] text-slate-300">
                                {fx.label}
                            </div>
                            <div className="text-7xl drop-shadow-[0_0_30px_rgba(255,255,255,0.45)]">
                                {drawnCard.archetypeEmoji}
                            </div>
                            <div className={clsx('text-3xl sm:text-5xl font-black uppercase tracking-wide', fx.text)}>
                                {drawnCard.archetype}
                            </div>
                        </motion.div>
                    )}

                    {/* STAGE 4: OVR IMPACT SLAM */}
                    {stage === 'ovr' && drawnCard && (
                        <motion.div
                            key="ovr"
                            initial={{ opacity: 0, scale: 2.2 }}
                            animate={{ opacity: 1, scale: 1 }}
                            exit={{ opacity: 0, scale: 0.85 }}
                            transition={{ type: 'spring', stiffness: 320, damping: 18 }}
                            onClick={skipToReveal}
                            className="text-center space-y-2 cursor-pointer"
                        >
                            <div className="text-xs font-black uppercase tracking-[0.3em] text-slate-400">
                                NOTE GÉNÉRALE
                            </div>
                            <div className={clsx('text-8xl sm:text-9xl font-black font-mono leading-none', fx.text)}>
                                {drawnCard.ovr}
                            </div>
                            <div className="text-sm font-black uppercase tracking-widest text-white/80">
                                {drawnCard.tierLabel} · {drawnCard.badges.length} badges
                            </div>
                        </motion.div>
                    )}

                    {/* STAGE 5: EXACT SAME COLLECTOR CARD AS ATHLETECARDS PAGE (FRONT + BACK) */}
                    {stage === 'revealed' && drawnCard && (
                        <motion.div
                            key="revealed"
                            initial={{ opacity: 0, scale: 0.65, rotateY: -90 }}
                            animate={{ opacity: 1, scale: 1, rotateY: 0 }}
                            transition={{ type: 'spring', stiffness: 180, damping: 18 }}
                            className="flex flex-col items-center gap-6 w-full"
                        >
                            <div className="text-center">
                                <span className={clsx('px-4 py-1 rounded-full text-xs font-black uppercase tracking-widest bg-gradient-to-r text-slate-950 shadow-lg', fx.beam)}>
                                    {fx.label}
                                </span>
                            </div>

                            {/* Exact Pixel-Identical 3D Collector Card */}
                            <div className="w-[305px] sm:w-[320px]">
                                <HoloTiltWrapper tier={drawnCard.tier} onClick={() => setIsFlipped(f => !f)}>
                                    <div
                                        className="grid h-full"
                                        style={{
                                            transformStyle: 'preserve-3d',
                                            transition: 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
                                            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                                        }}
                                    >
                                        {/* ==================== FRONT FACE (IDENTICAL TO ATHLETECARDS) ==================== */}
                                        <div
                                            style={{
                                                gridArea: '1 / 1',
                                                transform: 'rotateY(0deg)',
                                                backfaceVisibility: 'hidden',
                                                WebkitBackfaceVisibility: 'hidden',
                                                pointerEvents: isFlipped ? 'none' : 'auto',
                                            }}
                                            className={clsx(
                                                'relative h-full rounded-[2.1rem] p-[2.5px] bg-gradient-to-br transition-shadow duration-300',
                                                st.outerRing
                                            )}
                                        >
                                            <div
                                                className={clsx(
                                                    'relative h-full rounded-[1.95rem] p-5 bg-gradient-to-br overflow-hidden flex flex-col justify-between',
                                                    st.bg
                                                )}
                                            >
                                                <CardSurfaceDecoration st={st} isLegend={isLegend} />
                                                <HoloGlareOverlay tier={drawnCard.tier} />

                                                {/* Floating Season / Prime Ribbon */}
                                                {drawnCard.seasonLabel && (
                                                    <div className="pointer-events-none absolute top-2.5 left-1/2 -translate-x-1/2 z-20 flex items-center gap-1.5">
                                                        <span className="px-2.5 py-0.5 rounded-full text-[9px] font-black uppercase tracking-wider border backdrop-blur-md shadow bg-cyan-500/20 border-cyan-300/50 text-cyan-100">
                                                            {drawnCard.seasonLabel}
                                                        </span>
                                                    </div>
                                                )}

                                                {/* Top Row: OVR + BIA + Pill + Globes | Avatar Ring + 5 Target Dots */}
                                                <div className="relative h-[112px] flex items-center justify-between gap-2 mb-3">
                                                    <div className="flex flex-col items-center justify-center text-center min-w-[84px]">
                                                        <div className={clsx('text-[44px] font-black font-mono leading-[0.95] tracking-tighter drop-shadow', st.ovrText)}>
                                                            {drawnCard.ovr}
                                                        </div>
                                                        <div className="text-[10px] font-black tracking-[0.22em] text-slate-300/90 mt-1">
                                                            BIA
                                                        </div>
                                                        <span className={clsx('inline-block mt-1 px-2.5 py-0.5 rounded-full text-[9px] font-black tracking-wider', st.pill)}>
                                                            {st.pillPrefix}{drawnCard.tierLabel}
                                                        </span>
                                                        {(drawnCard.grosGlobes > 0 || drawnCard.petitsGlobes > 0) && (
                                                            <div className="flex items-center justify-center gap-1.5 mt-1.5 px-2 py-0.5 rounded-full bg-black/45 border border-white/10 text-[10px] font-black leading-none">
                                                                {drawnCard.grosGlobes > 0 && (
                                                                    <span className="inline-flex items-center gap-0.5 text-amber-300">
                                                                        <Crown className="w-2.5 h-2.5" /> {drawnCard.grosGlobes}
                                                                    </span>
                                                                )}
                                                                {drawnCard.petitsGlobes > 0 && (
                                                                    <span className="inline-flex items-center gap-0.5 text-cyan-300">
                                                                        <Globe className="w-2.5 h-2.5" /> {drawnCard.petitsGlobes}
                                                                    </span>
                                                                )}
                                                            </div>
                                                        )}
                                                    </div>

                                                    <div className="relative flex flex-col items-center justify-center">
                                                        <div className={clsx(
                                                            'w-24 h-24 rounded-full bg-slate-950/80 border-2 flex flex-col items-center justify-center relative',
                                                            st.avatarRing
                                                        )}>
                                                            {isLegend && (
                                                                <div className="pointer-events-none absolute -inset-1.5 rounded-full border border-cyan-300/30" />
                                                            )}
                                                            <span className={clsx('text-3xl font-black font-mono', st.ovrText)}>
                                                                {initials}
                                                            </span>
                                                            <div className="flex gap-1 mt-1.5">
                                                                {[0, 1, 2, 3, 4].map(i => (
                                                                    <span
                                                                        key={i}
                                                                        className={clsx(
                                                                            'w-1.5 h-1.5 rounded-full',
                                                                            i < Math.round(drawnCard.shootingPct / 20)
                                                                                ? isLegend
                                                                                    ? 'bg-cyan-200 shadow-[0_0_5px_rgba(165,243,252,0.9)]'
                                                                                    : 'bg-white'
                                                                                : 'bg-white/20'
                                                                        )}
                                                                    />
                                                                ))}
                                                            </div>
                                                        </div>
                                                    </div>
                                                </div>

                                                {/* Radiant Top Divider */}
                                                <div className={clsx('relative h-[1.5px] w-full bg-gradient-to-r', st.divider)} />

                                                {/* Name & Archetype */}
                                                <div className="relative text-center py-2.5">
                                                    <h3 className="inline-block max-w-full text-xl font-black tracking-wider text-white uppercase truncate drop-shadow-sm">
                                                        {drawnCard.firstName}
                                                    </h3>
                                                    <div className="text-[11px] font-semibold text-slate-300/90 mt-0.5 truncate">
                                                        {drawnCard.archetypeEmoji} {drawnCard.archetype}
                                                    </div>
                                                </div>

                                                {/* Radiant Bottom Divider */}
                                                <div className={clsx('relative h-[1.5px] w-full bg-gradient-to-r', st.divider)} />

                                                {/* 2x4 Stats Grid with center vertical divider */}
                                                <div className="relative grid grid-cols-2 gap-x-5 gap-y-1.5 py-3.5 px-2 font-mono">
                                                    <div className={clsx('pointer-events-none absolute top-3 bottom-3 left-1/2 -translate-x-1/2 w-[1px] bg-gradient-to-b', st.divider)} />
                                                    {(['SKI', 'COU', 'VIT', 'DEB', 'PAL', 'TIR', 'POL', 'FOR'] as const).map(k => (
                                                        <div
                                                            key={k}
                                                            title={`${CARD_STAT_DESCRIPTIONS[k].name} : ${CARD_STAT_DESCRIPTIONS[k].desc}`}
                                                            className="flex items-baseline justify-between border-b border-white/[0.06] pb-0.5"
                                                        >
                                                            <span className={clsx('text-lg font-black', st.statVal)}>{drawnCard.stats[k]}</span>
                                                            <span className="text-xs font-bold text-slate-300/85">{k}</span>
                                                        </div>
                                                    ))}
                                                </div>

                                                {/* Mini Career Bar */}
                                                <div className="relative pt-2">
                                                    <div className="flex items-center justify-between px-2.5 py-1.5 rounded-xl bg-black/35 border border-white/10 text-[11px] text-slate-200/90">
                                                        <span>{drawnCard.races} c. · {drawnCard.wins} v. · {Math.round(drawnCard.shootingPct)}%</span>
                                                        <span className="inline-flex items-center gap-1 font-bold text-amber-300">
                                                            🏅 {drawnCard.badges.length}
                                                            <RotateCw className="w-3 h-3 text-white/60" />
                                                        </span>
                                                    </div>
                                                </div>
                                            </div>
                                        </div>

                                        {/* ==================== BACK FACE (IDENTICAL TO ATHLETECARDS) ==================== */}
                                        <div
                                            style={{
                                                gridArea: '1 / 1',
                                                transform: 'rotateY(180deg)',
                                                backfaceVisibility: 'hidden',
                                                WebkitBackfaceVisibility: 'hidden',
                                                pointerEvents: isFlipped ? 'auto' : 'none',
                                            }}
                                            className={clsx(
                                                'relative h-full rounded-[2.1rem] p-[2.5px] bg-gradient-to-br transition-shadow duration-300',
                                                st.outerRing
                                            )}
                                        >
                                            <div
                                                className={clsx(
                                                    'relative h-full rounded-[1.95rem] p-5 bg-gradient-to-br overflow-hidden flex flex-col justify-between',
                                                    st.bg
                                                )}
                                            >
                                                <CardSurfaceDecoration st={st} isLegend={isLegend} />
                                                <HoloGlareOverlay tier={drawnCard.tier} />

                                                <div className="relative z-10 space-y-2.5">
                                                    <div className="flex items-center justify-between gap-2 px-1">
                                                        <span className="text-base font-black tracking-wider text-white uppercase truncate">
                                                            {drawnCard.firstName}
                                                        </span>
                                                        <span className={clsx('px-2.5 py-0.5 rounded-full text-[10px] font-black tracking-wider shrink-0 font-mono', st.pill)}>
                                                            {st.pillPrefix}{drawnCard.ovr}
                                                        </span>
                                                    </div>
                                                    <div className={clsx('h-[1.5px] w-full bg-gradient-to-r', st.divider)} />
                                                </div>

                                                <div className="relative z-10 flex-1 flex items-center justify-center py-3 px-0.5">
                                                    {drawnCard.badges.length === 0 ? (
                                                        <div className="flex flex-col items-center justify-center gap-2 text-center opacity-45">
                                                            <Award className="w-10 h-10 text-slate-300" />
                                                            <span className="text-xs font-bold uppercase tracking-widest text-slate-300">
                                                                Aucun badge
                                                            </span>
                                                        </div>
                                                    ) : (
                                                        <div className={clsx('flex flex-wrap items-center justify-center content-center', backGapClass)}>
                                                            {sortedBadges.map(b => (
                                                                <div
                                                                    key={b.id}
                                                                    title={`${b.title} (${BADGE_TIER_STYLE[b.tier].shortLabel}) · ${b.currentLabel}`}
                                                                    className="transition-transform duration-200 hover:scale-125"
                                                                >
                                                                    <BadgeShieldEmblem
                                                                        badgeId={b.id}
                                                                        tier={b.tier}
                                                                        size={backEmblemSize}
                                                                    />
                                                                </div>
                                                            ))}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="relative z-10 space-y-2">
                                                    <div className={clsx('h-[1.5px] w-full bg-gradient-to-r', st.divider)} />
                                                    <div className="flex items-center justify-between gap-2 pt-0.5 text-[10px] font-bold text-slate-300/90">
                                                        <div className="flex items-center gap-2 font-mono">
                                                            {drawnCard.badgeCounts.legend > 0 && <span className="text-cyan-200">💎{drawnCard.badgeCounts.legend}</span>}
                                                            {drawnCard.badgeCounts.gold > 0 && <span className="text-yellow-300">🥇{drawnCard.badgeCounts.gold}</span>}
                                                            {drawnCard.badgeCounts.bronze > 0 && <span className="text-orange-300">🥉{drawnCard.badgeCounts.bronze}</span>}
                                                            {drawnCard.badges.length === 0 && <span className="text-slate-400">0 / {ALL_BADGES.length}</span>}
                                                        </div>
                                                        <RotateCw className="w-3.5 h-3.5 text-white/60" />
                                                    </div>
                                                </div>
                                            </div>
                                        </div>
                                    </div>
                                </HoloTiltWrapper>
                            </div>

                            {/* Action Buttons */}
                            <div className="flex flex-wrap items-center justify-center gap-2.5">
                                <button
                                    type="button"
                                    onClick={() => preparePack(undefined)}
                                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-300 via-white to-fuchsia-300 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer hover:scale-105 transition-transform"
                                >
                                    <Shuffle className="w-3.5 h-3.5" />
                                    <span>Ouvrir un autre pack</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setIsFlipped(f => !f)}
                                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                                >
                                    <RotateCw className="w-3.5 h-3.5 text-cyan-300" />
                                    <span>Retourner</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => downloadCardAsPng(drawnCard)}
                                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                                >
                                    <Download className="w-3.5 h-3.5 text-amber-300" />
                                    <span>PNG</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => {
                                        onClose();
                                        navigate(`/competitors/${drawnCard.id}?tab=badges`);
                                    }}
                                    className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs flex items-center gap-1.5 cursor-pointer"
                                >
                                    <ExternalLink className="w-3.5 h-3.5 text-emerald-300" />
                                    <span>Fiche</span>
                                </button>
                                <button
                                    type="button"
                                    onClick={() => setStage('select')}
                                    className="px-3.5 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-slate-300 font-bold text-xs cursor-pointer"
                                >
                                    Choisir un autre
                                </button>
                            </div>
                        </motion.div>
                    )}
                </AnimatePresence>
            </div>
        </div>
    );
};
