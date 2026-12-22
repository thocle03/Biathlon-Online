import { useState, useEffect, useCallback } from 'react';
import { useNavigate } from 'react-router-dom';
import { motion, AnimatePresence } from 'framer-motion';
import confetti from 'canvas-confetti';
import { X, Sparkles, Shuffle, User, RotateCw, ExternalLink, Download, Gift } from 'lucide-react';
import clsx from 'clsx';
import { downloadCardAsPng, type AthleteCardData, type CardTier } from '../utils/cardsAndBadges';
import { HoloTiltWrapper, HoloGlareOverlay } from './HoloTiltCard';
import { BadgeShieldEmblem } from './BadgeMiniCard';

interface PackOpeningModalProps {
    isOpen: boolean;
    cards: AthleteCardData[];
    modeLabel: string;
    onClose: () => void;
}

type RevealStage = 'select' | 'sealed' | 'flare' | 'archetype' | 'ovr' | 'revealed';

const RARITY_FX: Record<CardTier, {
    label: string;
    beam: string;
    glow: string;
    border: string;
    bg: string;
    text: string;
    confetti: string[];
}> = {
    legend: {
        label: '💎 LÉGENDE DIAMANT',
        beam: 'from-cyan-300 via-fuchsia-400 to-emerald-300',
        glow: 'shadow-[0_0_90px_rgba(56,189,248,0.65),0_0_50px_rgba(217,70,239,0.5)]',
        border: 'from-cyan-300 via-fuchsia-300 to-emerald-300',
        bg: 'from-sky-950 via-indigo-950 to-slate-950',
        text: 'bg-clip-text text-transparent bg-gradient-to-r from-cyan-200 via-white to-fuchsia-300',
        confetti: ['#38bdf8', '#e879f9', '#34d399', '#ffffff', '#facc15'],
    },
    gold: {
        label: '★ CARTE OR',
        beam: 'from-yellow-200 via-amber-400 to-yellow-600',
        glow: 'shadow-[0_0_80px_rgba(250,204,21,0.55)]',
        border: 'from-yellow-200 via-amber-400 to-yellow-700',
        bg: 'from-amber-950 via-yellow-950/90 to-slate-950',
        text: 'bg-clip-text text-transparent bg-gradient-to-r from-yellow-100 via-yellow-300 to-amber-500',
        confetti: ['#fde047', '#f59e0b', '#ffffff', '#fbbf24'],
    },
    silver: {
        label: '◆ CARTE ARGENT',
        beam: 'from-white via-slate-300 to-slate-500',
        glow: 'shadow-[0_0_70px_rgba(203,213,225,0.45)]',
        border: 'from-white via-slate-300 to-slate-600',
        bg: 'from-slate-800 via-slate-900 to-slate-950',
        text: 'bg-clip-text text-transparent bg-gradient-to-r from-white via-slate-200 to-slate-400',
        confetti: ['#f8fafc', '#cbd5e1', '#94a3b8'],
    },
    bronze: {
        label: '● CARTE BRONZE',
        beam: 'from-orange-300 via-amber-600 to-amber-900',
        glow: 'shadow-[0_0_60px_rgba(234,88,12,0.45)]',
        border: 'from-orange-300 via-amber-600 to-amber-900',
        bg: 'from-orange-950 via-stone-950 to-slate-950',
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
            // Weighted slight preference for athletes with >= 2 races so packs feel exciting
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
                        'absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-[520px] h-[520px] rounded-full blur-[120px] bg-gradient-to-br',
                        stage === 'select' ? 'from-amber-500/40 via-fuchsia-500/30 to-cyan-500/40' : fx.beam
                    )}
                />
            </div>

            {/* Close button */}
            <button
                type="button"
                onClick={onClose}
                className="fixed top-5 right-5 z-50 p-2.5 rounded-2xl bg-white/10 hover:bg-white/20 border border-white/15 text-white transition-colors"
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
                                <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-[11px] font-black uppercase tracking-wider bg-gradient-to-r from-amber-500/20 via-fuchsia-500/20 to-cyan-500/20 border border-amber-400/40 text-amber-200">
                                    <Gift className="w-3.5 h-3.5" /> Mode Pack Opening · {modeLabel}
                                </span>
                                <h2 className="text-3xl font-black bg-clip-text text-transparent bg-gradient-to-r from-yellow-200 via-fuchsia-200 to-cyan-300">
                                    Booster BiathlonPro
                                </h2>
                                <p className="text-xs text-slate-400">
                                    Ouvre un booster aléatoire façon FIFA / NBA 2K ou sélectionne un athlète précis pour lancer la révélation !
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
                                className="w-full py-4 rounded-2xl bg-gradient-to-r from-amber-400 via-yellow-300 to-fuchsia-400 text-slate-950 font-black text-base shadow-2xl shadow-amber-500/25 hover:scale-[1.02] active:scale-[0.99] transition-transform flex items-center justify-center gap-2 cursor-pointer"
                            >
                                <Sparkles className="w-5 h-5" />
                                <span>Préparer le Booster !</span>
                            </button>
                        </motion.div>
                    )}

                    {/* STAGE 1: SEALED HOLOGRAPHIC BOOSTER PACK */}
                    {stage === 'sealed' && drawnCard && (
                        <motion.div
                            key="sealed"
                            initial={{ opacity: 0, scale: 0.75, rotate: -6 }}
                            animate={{ opacity: 1, scale: 1, rotate: 0 }}
                            exit={{ opacity: 0, scale: 1.35 }}
                            className="flex flex-col items-center gap-6"
                        >
                            <motion.button
                                type="button"
                                onClick={ripPackOpen}
                                whileHover={{ scale: 1.05, rotate: 1.5 }}
                                whileTap={{ scale: 0.94 }}
                                animate={{
                                    y: [0, -10, 0],
                                    boxShadow: [
                                        '0 0 40px rgba(250,204,21,0.35)',
                                        '0 0 75px rgba(217,70,239,0.55)',
                                        '0 0 40px rgba(56,189,248,0.4)',
                                    ],
                                }}
                                transition={{ duration: 2.6, repeat: Infinity, ease: 'easeInOut' }}
                                className="relative w-64 sm:w-72 h-96 rounded-[2rem] p-[3px] bg-gradient-to-br from-amber-300 via-fuchsia-400 to-cyan-300 cursor-pointer overflow-hidden"
                            >
                                <div className="relative w-full h-full rounded-[1.85rem] bg-gradient-to-b from-slate-900 via-indigo-950 to-slate-950 flex flex-col items-center justify-between p-6 overflow-hidden">
                                    {/* Top foil crimp */}
                                    <div className="w-full h-3 rounded-full bg-gradient-to-r from-amber-300/40 via-white/50 to-cyan-300/40" />

                                    <div className="text-center space-y-3">
                                        <div className="text-5xl drop-shadow-[0_0_20px_rgba(250,204,21,0.65)]">🎿</div>
                                        <div className="text-[11px] font-black uppercase tracking-[0.25em] text-cyan-300">
                                            Édition Collector
                                        </div>
                                        <div className="text-2xl font-black bg-clip-text text-transparent bg-gradient-to-r from-yellow-200 via-white to-fuchsia-200 leading-tight">
                                            BIATHLON PRO
                                        </div>
                                        <div className="px-3 py-1 rounded-full bg-white/10 border border-white/20 text-[10px] font-black uppercase tracking-wider text-amber-200 inline-block">
                                            {modeLabel}
                                        </div>
                                    </div>

                                    <div className="px-4 py-2 rounded-xl bg-white/15 border border-white/30 text-xs font-black text-white uppercase tracking-wider animate-pulse">
                                        Clique pour ouvrir !
                                    </div>
                                </div>
                            </motion.button>
                            <p className="text-xs text-slate-400 font-semibold">
                                Touche le booster pour déclencher la révélation…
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

                    {/* STAGE 5: FULL REVEALED COLLECTOR CARD */}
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

                            {/* Interactive 3D Flippable Revealed Card */}
                            <div className="w-[300px] sm:w-[325px]">
                                <HoloTiltWrapper tier={drawnCard.tier} onClick={() => setIsFlipped(f => !f)}>
                                    <div
                                        className="grid"
                                        style={{
                                            transformStyle: 'preserve-3d',
                                            transition: 'transform 0.65s cubic-bezier(0.22, 1, 0.36, 1)',
                                            transform: isFlipped ? 'rotateY(180deg)' : 'rotateY(0deg)',
                                        }}
                                    >
                                        {/* Front */}
                                        <div
                                            style={{
                                                gridArea: '1 / 1',
                                                transform: 'rotateY(0deg)',
                                                backfaceVisibility: 'hidden',
                                                WebkitBackfaceVisibility: 'hidden',
                                            }}
                                            className={clsx('rounded-[2.1rem] p-[3px] bg-gradient-to-br', fx.border, fx.glow)}
                                        >
                                            <div className={clsx('relative rounded-[1.95rem] p-6 bg-gradient-to-br overflow-hidden flex flex-col justify-between min-h-[455px]', fx.bg)}>
                                                <HoloGlareOverlay tier={drawnCard.tier} />
                                                <div className="relative z-10 flex items-start justify-between">
                                                    <div>
                                                        <div className={clsx('text-6xl font-black font-mono leading-none', fx.text)}>
                                                            {drawnCard.ovr}
                                                        </div>
                                                        <div className="text-[11px] font-black uppercase tracking-widest text-slate-300 mt-1">
                                                            {drawnCard.tierLabel}
                                                        </div>
                                                    </div>
                                                    <div className="text-right">
                                                        <div className="text-3xl">{drawnCard.archetypeEmoji}</div>
                                                        {drawnCard.seasonLabel && (
                                                            <div className="text-[10px] font-black text-cyan-300 uppercase mt-1">
                                                                {drawnCard.seasonLabel}
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>

                                                <div className="relative z-10 text-center my-4">
                                                    <div className="text-3xl font-black text-white tracking-tight uppercase">
                                                        {drawnCard.firstName}
                                                    </div>
                                                    <div className="text-xs font-bold text-slate-300/90 mt-0.5">
                                                        {drawnCard.archetype}
                                                    </div>
                                                    {(drawnCard.grosGlobes > 0 || drawnCard.petitsGlobes > 0) && (
                                                        <div className="mt-1.5 text-xs font-bold text-amber-300">
                                                            {drawnCard.grosGlobes > 0 && `🏆×${drawnCard.grosGlobes} `}
                                                            {drawnCard.petitsGlobes > 0 && `🌍×${drawnCard.petitsGlobes}`}
                                                        </div>
                                                    )}
                                                </div>

                                                <div className="relative z-10 grid grid-cols-4 gap-2 pt-3 border-t border-white/15 text-center">
                                                    {(['SKI', 'VIT', 'PAL', 'POL', 'COU', 'DEB', 'TIR', 'FOR'] as const).map(k => (
                                                        <div key={k} className="p-1.5 rounded-xl bg-black/30 border border-white/10">
                                                            <div className="text-[9px] font-bold text-slate-400">{k}</div>
                                                            <div className="text-base font-black font-mono text-white">
                                                                {drawnCard.stats[k]}
                                                            </div>
                                                        </div>
                                                    ))}
                                                </div>

                                                <div className="relative z-10 text-center text-[10px] text-slate-400 mt-3 font-semibold">
                                                    Clique sur la carte pour voir les {drawnCard.badges.length} badges au dos ↻
                                                </div>
                                            </div>
                                        </div>

                                        {/* Back (Badges) */}
                                        <div
                                            style={{
                                                gridArea: '1 / 1',
                                                transform: 'rotateY(180deg)',
                                                backfaceVisibility: 'hidden',
                                                WebkitBackfaceVisibility: 'hidden',
                                            }}
                                            className={clsx('rounded-[2.1rem] p-[3px] bg-gradient-to-br', fx.border, fx.glow)}
                                        >
                                            <div className={clsx('relative rounded-[1.95rem] p-5 bg-gradient-to-br overflow-hidden flex flex-col justify-between min-h-[455px]', fx.bg)}>
                                                <div className="text-center">
                                                    <div className="text-sm font-black text-white uppercase tracking-wider">
                                                        {drawnCard.firstName} · Badges ({drawnCard.badges.length})
                                                    </div>
                                                </div>
                                                <div className="flex flex-wrap items-center justify-center gap-2 my-3">
                                                    {drawnCard.badges.slice(0, 20).map(b => (
                                                        <BadgeShieldEmblem
                                                            key={b.id}
                                                            badgeId={b.id}
                                                            tier={b.tier}
                                                            size={drawnCard.badges.length <= 10 ? 'card-md' : 'card-sm'}
                                                        />
                                                    ))}
                                                    {drawnCard.badges.length === 0 && (
                                                        <span className="text-xs text-slate-500 italic">Aucun badge débloqué</span>
                                                    )}
                                                </div>
                                                <div className="text-center text-[10px] text-slate-400 font-semibold">
                                                    💎 {drawnCard.badgeCounts.legend} · 🥇 {drawnCard.badgeCounts.gold} · 🥉 {drawnCard.badgeCounts.bronze}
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
                                    className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-amber-400 to-fuchsia-400 text-slate-950 font-black text-xs flex items-center gap-1.5 shadow-lg cursor-pointer hover:scale-105 transition-transform"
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
                                        navigate(`/competitors/${drawnCard.id}?tab=trophies`);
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

