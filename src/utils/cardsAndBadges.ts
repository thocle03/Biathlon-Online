import type { Competitor, BiathlonEvent, Race } from '../db/db';
import { getFirstName } from './formatName';
import { computeAllGlobes } from './globes';
import { computeBibCarries } from './bibs';
import { computeAiAnalysis, computeDataSignature, getCachedAiAnalysis } from './aiEngine';
import { loadBadgeShieldImage, getBadgeShadowColor } from './badgeSvgCanvas';
import { getShootingPosture, isIndividualLike, isMeribelLocation } from './raceRules';

export type CardTier = 'legend' | 'gold' | 'silver' | 'bronze';
export type BadgeTier = 'locked' | 'bronze' | 'gold' | 'legend';
export type BadgeCategory = 'tir' | 'ski' | 'palmares' | 'clutch' | 'parcours';

export interface BadgeTierRule {
    tier: 'bronze' | 'gold' | 'legend';
    threshold: number;
    requirement: string;
}

export interface BadgeDefinition {
    id: string;
    title: string;
    emoji: string;
    description: string;
    category: BadgeCategory;
    tiers: [BadgeTierRule, BadgeTierRule, BadgeTierRule];
}

export interface AthleteBadgeProgress extends BadgeDefinition {
    tier: BadgeTier;
    currentValue: number;
    currentLabel: string;
    detail?: string;
    nextTier: 'bronze' | 'gold' | 'legend' | null;
    nextRequirement: string | null;
    progressPct: number;
}

// Keep backward-compatible alias
export type UnlockedBadge = AthleteBadgeProgress;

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
        POL: number; // Polyvalence Terrains (Meribel montagne, Le Home mer/sable, Feucherolles plaine)
        COU: number; // Précision Tir Couché
        DEB: number; // Précision Tir Debout
        TIR: number; // Rapidité au Pas de Tir
        FOR: number; // Forme du Moment (même indice que Classement IA)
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
    badges: AthleteBadgeProgress[]; // Unlocked badges sorted Legend -> Gold -> Bronze
    allBadges: AthleteBadgeProgress[]; // All 22 badges (unlocked + locked with live progress)
    badgeCounts: { legend: number; gold: number; bronze: number; locked: number; score: number };
    seasonLabel?: string; // e.g., 'SAISON 2025' or 'PRIME 2025'
    ovrDelta?: number | null; // Delta vs previous active season in Season Slider mode
}

export const CARD_STAT_DESCRIPTIONS: Record<keyof AthleteCardData['stats'], { name: string; desc: string }> = {
    SKI: { name: 'Temps de Ski', desc: 'Temps total sur les skis (hors tir/pénalités) et classements ski' },
    VIT: { name: 'Vitesse', desc: 'Pointe sur les meilleurs tours & records (hors pires courses)' },
    PAL: { name: 'Palmarès', desc: 'Gros & Petits Globes, victoires, podiums, dossards' },
    COU: { name: 'Tir Couché', desc: 'Précision réelle au tir couché' },
    DEB: { name: 'Tir Debout', desc: 'Précision réelle au tir debout' },
    TIR: { name: 'Rapidité Tir', desc: "Vitesse d'exécution et efficacité au pas de tir" },
    FOR: { name: 'Forme', desc: 'Indice de forme du moment (identique au Classement IA)' },
    POL: { name: 'Polyvalence', desc: 'Podiums, victoires & temps ski sur Meribel (montagne), Le Home (sable) et Feucherolles (plaine)' },
};

export const BADGE_CATEGORY_META: Record<BadgeCategory, { label: string; emoji: string }> = {
    tir: { label: 'Tir', emoji: '🎯' },
    ski: { label: 'Ski & Vitesse', emoji: '⚡' },
    palmares: { label: 'Palmarès', emoji: '🏆' },
    clutch: { label: 'Clutch & Séries', emoji: '🔥' },
    parcours: { label: 'Parcours & Fidélité', emoji: '❄️' },
};

export const ALL_BADGES: BadgeDefinition[] = [
    // --- TIR (5) ---
    {
        id: 'sniper_clean',
        title: 'Sniper Absolu',
        emoji: '🎯',
        description: 'Boucler une course officielle avec zéro faute face aux cibles (10/10 ou 20/20).',
        category: 'tir',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Réussir 1 sans-faute (10/10 ou 20/20)' },
            { tier: 'gold', threshold: 3, requirement: 'Réussir 3 sans-faute en carrière' },
            { tier: 'legend', threshold: 6, requirement: 'Réussir 6 sans-faute en carrière' },
        ],
    },
    {
        id: 'centurion',
        title: 'Centurion des Cibles',
        emoji: '🔫',
        description: 'Cumuler un maximum de cibles blanchies sur l’ensemble de sa carrière.',
        category: 'tir',
        tiers: [
            { tier: 'bronze', threshold: 50, requirement: 'Blanchir 50 cibles en carrière' },
            { tier: 'gold', threshold: 120, requirement: 'Blanchir 120 cibles en carrière' },
            { tier: 'legend', threshold: 220, requirement: 'Blanchir 220 cibles en carrière' },
        ],
    },
    {
        id: 'prone_master',
        title: 'Maître du Couché',
        emoji: '🧘',
        description: 'Réussir une saison d’exception au tir couché (min. 3 courses sur la saison).',
        category: 'tir',
        tiers: [
            { tier: 'bronze', threshold: 75, requirement: '75%+ au couché sur une saison (min. 3 courses)' },
            { tier: 'gold', threshold: 85, requirement: '85%+ au couché sur une saison (min. 3 courses)' },
            { tier: 'legend', threshold: 92, requirement: '92%+ au couché sur une saison (min. 3 courses)' },
        ],
    },
    {
        id: 'stand_master',
        title: 'Roi du Debout',
        emoji: '🗼',
        description: 'Dominer le tir debout sur une saison complète (min. 3 courses sur la saison).',
        category: 'tir',
        tiers: [
            { tier: 'bronze', threshold: 70, requirement: '70%+ au debout sur une saison (min. 3 courses)' },
            { tier: 'gold', threshold: 82, requirement: '82%+ au debout sur une saison (min. 3 courses)' },
            { tier: 'legend', threshold: 90, requirement: '90%+ au debout sur une saison (min. 3 courses)' },
        ],
    },
    {
        id: 'season_sharpshooter',
        title: 'Main Chaude Saison',
        emoji: '🔥',
        description: 'Enchaîner les passages parfaits 5/5 au cours d’une même saison (min. 3 courses).',
        category: 'tir',
        tiers: [
            { tier: 'bronze', threshold: 3, requirement: 'Réussir 3× un 5/5 sur une même saison (min. 3 courses)' },
            { tier: 'gold', threshold: 6, requirement: 'Réussir 6× un 5/5 sur une même saison (min. 3 courses)' },
            { tier: 'legend', threshold: 10, requirement: 'Réussir 10× un 5/5 sur une même saison (min. 3 courses)' },
        ],
    },
    {
        id: 'quick_draw',
        title: 'Gâchette Rapide',
        emoji: '⏱️',
        description: 'Exécuter ses passages sur le tapis avec une rapidité foudroyante (note TIR).',
        category: 'tir',
        tiers: [
            { tier: 'bronze', threshold: 72, requirement: 'Atteindre une note Rapidité Tir (TIR) de 72+' },
            { tier: 'gold', threshold: 84, requirement: 'Atteindre une note Rapidité Tir (TIR) de 84+' },
            { tier: 'legend', threshold: 92, requirement: 'Atteindre une note Rapidité Tir (TIR) de 92+' },
        ],
    },

    // --- SKI & VITESSE (4) ---
    {
        id: 'ski_rocket',
        title: 'Fusée sur Skis',
        emoji: '🚀',
        description: 'Signer le meilleur temps de ski pur (hors pas de tir) sur un événement.',
        category: 'ski',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Signer 1× le meilleur temps ski pur d’une course' },
            { tier: 'gold', threshold: 3, requirement: 'Signer 3× le meilleur temps ski pur d’une course' },
            { tier: 'legend', threshold: 7, requirement: 'Signer 7× le meilleur temps ski pur d’une course' },
        ],
    },
    {
        id: 'fastest_lap',
        title: 'Éclair en Piste',
        emoji: '⚡',
        description: 'Claquer le tour le plus rapide de toute une épreuve officielle.',
        category: 'ski',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Signer 1× le tour le plus rapide d’une course' },
            { tier: 'gold', threshold: 3, requirement: 'Signer 3× le tour le plus rapide d’une course' },
            { tier: 'legend', threshold: 7, requirement: 'Signer 7× le tour le plus rapide d’une course' },
        ],
    },
    {
        id: 'finisher',
        title: 'Roi du Dernier Tour',
        emoji: '🔥',
        description: 'Tout donner dans l’ultime boucle avec le meilleur dernier tour d’un événement.',
        category: 'ski',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Signer 1× le meilleur dernier tour d’une course' },
            { tier: 'gold', threshold: 3, requirement: 'Signer 3× le meilleur dernier tour d’une course' },
            { tier: 'legend', threshold: 6, requirement: 'Signer 6× le meilleur dernier tour d’une course' },
        ],
    },
    {
        id: 'speed_demon',
        title: 'Turbo Alpin',
        emoji: '💨',
        description: 'Afficher une vitesse de pointe d’élite sur ses meilleurs tours (note VIT).',
        category: 'ski',
        tiers: [
            { tier: 'bronze', threshold: 75, requirement: 'Atteindre une note Vitesse (VIT) de 75+' },
            { tier: 'gold', threshold: 86, requirement: 'Atteindre une note Vitesse (VIT) de 86+' },
            { tier: 'legend', threshold: 94, requirement: 'Atteindre une note Vitesse (VIT) de 94+' },
        ],
    },
    {
        id: 'season_lap_king',
        title: 'Foudre d’une Saison',
        emoji: '⚡',
        description: 'Multiplier les meilleurs tours de course au cours d’une même saison (min. 3 courses).',
        category: 'ski',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Signer 1× le meilleur tour sur une saison (min. 3 courses)' },
            { tier: 'gold', threshold: 3, requirement: 'Signer 3× le meilleur tour sur une saison (min. 3 courses)' },
            { tier: 'legend', threshold: 5, requirement: 'Signer 5× le meilleur tour sur une saison (min. 3 courses)' },
        ],
    },
    {
        id: 'season_ski_king',
        title: 'Locomotive d’une Saison',
        emoji: '🚂',
        description: 'Écraser les temps de ski pur (hors tir) sur une même saison (min. 3 courses).',
        category: 'ski',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Signer 1× le meilleur temps ski sur une saison (min. 3 courses)' },
            { tier: 'gold', threshold: 3, requirement: 'Signer 3× le meilleur temps ski sur une saison (min. 3 courses)' },
            { tier: 'legend', threshold: 5, requirement: 'Signer 5× le meilleur temps ski sur une saison (min. 3 courses)' },
        ],
    },

    // --- PALMARÈS (5) ---
    {
        id: 'first_win',
        title: 'Collectionneur d’Or',
        emoji: '🥇',
        description: 'Monter sur la plus haute marche du podium en compétition officielle.',
        category: 'palmares',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Remporter 1 victoire officielle' },
            { tier: 'gold', threshold: 4, requirement: 'Remporter 4 victoires officielles' },
            { tier: 'legend', threshold: 10, requirement: 'Remporter 10 victoires officielles' },
        ],
    },
    {
        id: 'podium_hunter',
        title: 'Habitué du Podium',
        emoji: '🏅',
        description: 'Multiplier les apparitions dans le Top 3 au fil des saisons.',
        category: 'palmares',
        tiers: [
            { tier: 'bronze', threshold: 2, requirement: 'Décrocher 2 podiums en carrière' },
            { tier: 'gold', threshold: 7, requirement: 'Décrocher 7 podiums en carrière' },
            { tier: 'legend', threshold: 15, requirement: 'Décrocher 15 podiums en carrière' },
        ],
    },
    {
        id: 'globe_hunter',
        title: 'Chasseur de Globes',
        emoji: '🔮',
        description: 'Soulever des Petits et Gros Globes de Cristal en fin de saison.',
        category: 'palmares',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Remporter 1 Globe de Cristal (Petit ou Gros)' },
            { tier: 'gold', threshold: 3, requirement: 'Remporter 3 Globes de Cristal en carrière' },
            { tier: 'legend', threshold: 6, requirement: 'Remporter 6 Globes de Cristal en carrière' },
        ],
    },
    {
        id: 'crystal_legend',
        title: 'Roi du Cristal',
        emoji: '👑',
        description: 'Régner sur le Super Classement Général annuel et décrocher le Gros Globe.',
        category: 'palmares',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Terminer Top 3 d’un Super Classement Général annuel' },
            { tier: 'gold', threshold: 2, requirement: 'Remporter 1 Gros Globe de Cristal' },
            { tier: 'legend', threshold: 3, requirement: 'Remporter au moins 2 Gros Globes de Cristal' },
        ],
    },
    {
        id: 'yellow_carrier',
        title: 'Porteur du Jaune',
        emoji: '💛',
        description: 'Prendre le départ en portant le Dossard Jaune de N°1 mondial.',
        category: 'palmares',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Porter le Dossard Jaune sur 1 course' },
            { tier: 'gold', threshold: 5, requirement: 'Porter le Dossard Jaune sur 5 courses' },
            { tier: 'legend', threshold: 12, requirement: 'Porter le Dossard Jaune sur 12 courses' },
        ],
    },
    {
        id: 'season_dominator',
        title: 'Saison de Rêve',
        emoji: '🌟',
        description: 'Empiler les victoires officielles au cours d’une seule et même saison (min. 3 courses).',
        category: 'palmares',
        tiers: [
            { tier: 'bronze', threshold: 2, requirement: 'Gagner 2 courses sur une même saison (min. 3 courses)' },
            { tier: 'gold', threshold: 4, requirement: 'Gagner 4 courses sur une même saison (min. 3 courses)' },
            { tier: 'legend', threshold: 6, requirement: 'Gagner 6 courses sur une même saison (min. 3 courses)' },
        ],
    },

    // --- CLUTCH & SÉRIES (5) ---
    {
        id: 'clutch_last_shoot',
        title: "Nerfs d'Acier",
        emoji: '🧊',
        description: 'Réussir un 5/5 parfait au tout dernier tir dans une course terminée sur le podium.',
        category: 'clutch',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Réussir 1× un 5/5 au dernier tir en finissant Top 3' },
            { tier: 'gold', threshold: 3, requirement: 'Réussir 3× un 5/5 au dernier tir en finissant Top 3' },
            { tier: 'legend', threshold: 5, requirement: 'Réussir 5× un 5/5 au dernier tir en finissant Top 3' },
        ],
    },
    {
        id: 'podium_streak',
        title: 'Série Infernale',
        emoji: '📈',
        description: 'Enchaîner plusieurs podiums consécutifs sans jamais quitter le Top 3.',
        category: 'clutch',
        tiers: [
            { tier: 'bronze', threshold: 2, requirement: 'Enchaîner 2 podiums consécutifs' },
            { tier: 'gold', threshold: 4, requirement: 'Enchaîner 4 podiums consécutifs' },
            { tier: 'legend', threshold: 7, requirement: 'Enchaîner 7 podiums consécutifs' },
        ],
    },
    {
        id: 'photo_finish',
        title: 'Tueur au Photo-Finish',
        emoji: '📸',
        description: 'Faire la différence dans un mouchoir de poche (victoire avec moins de 5s d’avance).',
        category: 'clutch',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Gagner 1 course avec moins de 5 secondes d’avance' },
            { tier: 'gold', threshold: 2, requirement: 'Gagner 2 courses serrées (< 5s d’avance)' },
            { tier: 'legend', threshold: 4, requirement: 'Gagner 4 courses serrées (< 5s d’avance)' },
        ],
    },
    {
        id: 'blowout',
        title: 'Rouleau Compresseur',
        emoji: '💥',
        description: 'Écraser la concurrence en s’imposant avec plus de 15 secondes d’avance.',
        category: 'clutch',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Gagner 1 course avec +15 secondes d’avance' },
            { tier: 'gold', threshold: 3, requirement: 'Gagner 3 courses avec +15 secondes d’avance' },
            { tier: 'legend', threshold: 6, requirement: 'Gagner 6 courses avec +15 secondes d’avance' },
        ],
    },
    {
        id: 'nemesis',
        title: 'Bête Noire',
        emoji: '😈',
        description: 'Rester totalement invaincu (0 défaite) face à un même rival en duels directs.',
        category: 'clutch',
        tiers: [
            { tier: 'bronze', threshold: 3, requirement: 'Invaincu face à un rival sur au moins 3 duels (3-0)' },
            { tier: 'gold', threshold: 5, requirement: 'Invaincu face à un rival sur au moins 5 duels (5-0)' },
            { tier: 'legend', threshold: 8, requirement: 'Invaincu face à un rival sur au moins 8 duels (8-0)' },
        ],
    },

    // --- PARCOURS & FIDÉLITÉ (3) ---
    {
        id: 'veteran',
        title: 'Pilier du Circuit',
        emoji: '⛷️',
        description: 'Répondre présent au départ course après course et saison après saison.',
        category: 'parcours',
        tiers: [
            { tier: 'bronze', threshold: 5, requirement: 'Disputer 5 courses officielles' },
            { tier: 'gold', threshold: 15, requirement: 'Disputer 15 courses officielles' },
            { tier: 'legend', threshold: 25, requirement: 'Disputer 25 courses officielles' },
        ],
    },
    {
        id: 'globetrotter',
        title: 'Globe-Trotter',
        emoji: '🌍',
        description: 'S’aligner sur différents sites et parcours du calendrier (min. 2 courses).',
        category: 'parcours',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Courir sur 1 site (min. 2 courses)' },
            { tier: 'gold', threshold: 2, requirement: 'Courir sur 2 sites différents' },
            { tier: 'legend', threshold: 3, requirement: 'Courir sur 3 sites différents' },
        ],
    },
    {
        id: 'all_rounder',
        title: 'Polyvalent Complet',
        emoji: '🧬',
        description: 'Briller sur toutes les disciplines : Sprint, Poursuite, Individuel…',
        category: 'parcours',
        tiers: [
            { tier: 'bronze', threshold: 2, requirement: 'Disputer au moins 2 disciplines différentes' },
            { tier: 'gold', threshold: 3, requirement: 'Disputer au moins 3 disciplines différentes' },
            { tier: 'legend', threshold: 4, requirement: 'Décrocher un podium dans 3 disciplines différentes' },
        ],
    },
    // --- 4 NOUVEAUX BADGES CUMULATIFS ---
    {
        id: 'perfect_stage',
        title: 'Cartouche Pleine',
        emoji: '💥',
        description: 'Accumuler un maximum de passages parfaits 5/5 (couché ou debout) au fil des courses.',
        category: 'tir',
        tiers: [
            { tier: 'bronze', threshold: 5, requirement: 'Réussir 5 passages parfaits (5/5) en carrière' },
            { tier: 'gold', threshold: 18, requirement: 'Réussir 18 passages parfaits (5/5) en carrière' },
            { tier: 'legend', threshold: 40, requirement: 'Réussir 40 passages parfaits (5/5) en carrière' },
        ],
    },
    {
        id: 'iron_legs',
        title: 'Marathonien des Neiges',
        emoji: '🏔️',
        description: 'Enchaîner les tours de piste course après course (3 tours en Sprint/Poursuite, 5 en Individuel).',
        category: 'ski',
        tiers: [
            { tier: 'bronze', threshold: 25, requirement: 'Boucler 25 tours de piste en carrière' },
            { tier: 'gold', threshold: 60, requirement: 'Boucler 60 tours de piste en carrière' },
            { tier: 'legend', threshold: 110, requirement: 'Boucler 110 tours de piste en carrière' },
        ],
    },
    {
        id: 'giant_slayer',
        title: 'Chasseur de Géants',
        emoji: '⚔️',
        description: 'Devancer à l’arrivée un porteur du Dossard Jaune (N°1 mondial) ou d’un Dossard Rouge de spécialité.',
        category: 'clutch',
        tiers: [
            { tier: 'bronze', threshold: 1, requirement: 'Battre un porteur de Dossard Jaune ou Rouge 1 fois' },
            { tier: 'gold', threshold: 5, requirement: 'Battre un porteur de Dossard Jaune ou Rouge 5 fois' },
            { tier: 'legend', threshold: 12, requirement: 'Battre un porteur de Dossard Jaune ou Rouge 12 fois' },
        ],
    },
    {
        id: 'duel_collector',
        title: 'Machine à Duels',
        emoji: '🛡️',
        description: 'Accumuler un maximum d’adversaires devancés à l’arrivée toutes courses confondues.',
        category: 'parcours',
        tiers: [
            { tier: 'bronze', threshold: 25, requirement: 'Devancer 25 adversaires cumulés à l’arrivée' },
            { tier: 'gold', threshold: 90, requirement: 'Devancer 90 adversaires cumulés à l’arrivée' },
            { tier: 'legend', threshold: 180, requirement: 'Devancer 180 adversaires cumulés à l’arrivée' },
        ],
    },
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

    const isInd = isIndividualLike(event.type);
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
    races: Race[],
    useAiCache = true
): AthleteCardData[] {
    const globes = computeAllGlobes(competitors, events, races);
    const bibData = computeBibCarries(events, races);
    const bibs = bibData.totalsByCompetitor;
    const leadersByEventId = new Map<number, Set<number>>();
    bibData.bySeason.forEach(season => {
        season.yellowHoldersByEvent.forEach((set, evId) => {
            if (!leadersByEventId.has(evId)) leadersByEventId.set(evId, new Set());
            set.forEach(cid => leadersByEventId.get(evId)!.add(cid));
        });
        season.redHoldersByEvent.forEach((set, evId) => {
            if (!leadersByEventId.has(evId)) leadersByEventId.set(evId, new Set());
            set.forEach(cid => leadersByEventId.get(evId)!.add(cid));
        });
    });
    const aiBundle = races.length > 0
        ? (useAiCache
            ? getCachedAiAnalysis(competitors, events, races).analysis
            : computeAiAnalysis(competitors, events, races))
        : null;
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
    // Per-(competitor, seasonYear) accumulators for strict seasonal badges (min 3 races/season)
    interface SeasonalCompStats {
        races: number;
        wins: number;
        proneHits: number;
        proneShots: number;
        standHits: number;
        standShots: number;
        clean5Stages: number;
        skiWins: number;
        lapWins: number;
    }
    const seasonalStatsByComp = new Map<number, Map<number, SeasonalCompStats>>();
    const ensureSeasonStat = (cid: number, yr: number): SeasonalCompStats => {
        if (!seasonalStatsByComp.has(cid)) seasonalStatsByComp.set(cid, new Map());
        const ym = seasonalStatsByComp.get(cid)!;
        if (!ym.has(yr)) {
            ym.set(yr, {
                races: 0,
                wins: 0,
                proneHits: 0,
                proneShots: 0,
                standHits: 0,
                standShots: 0,
                clean5Stages: 0,
                skiWins: 0,
                lapWins: 0,
            });
        }
        return ym.get(yr)!;
    };
    const closeWinCountByComp = new Map<number, number>();
    const closeWinDetailByComp = new Map<number, string>();
    const blowoutCountByComp = new Map<number, number>();
    const blowoutDetailByComp = new Map<number, string>();
    const clutchTop3CountByComp = new Map<number, number>();
    const clutchDetailByComp = new Map<number, string>();
    const disciplinesRacedByComp = new Map<number, Set<string>>();
    const disciplinesPodiumByComp = new Map<number, Set<string>>();
    const giantSlayerByComp = new Map<number, number>();
    const opponentsBeatenByComp = new Map<number, number>();
    const lapsCompletedByComp = new Map<number, number>();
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
        const lapSiteKey = ev.type === 'short_individual' ? `${loc}___short_individual` : loc;
        const stKey = `${loc}___${ev.type || 'sprint'}`;
        if (!siteLaps.has(lapSiteKey)) siteLaps.set(lapSiteKey, []);
        if (!siteTypeSkiTotals.has(stKey)) siteTypeSkiTotals.set(stKey, []);

        const leaderIds = leadersByEventId.get(ev.id!) || new Set<number>();
        const leaderRanksInEvent: { cid: number; rank: number }[] = [];
        evRaces.forEach((r, idx) => {
            if (leaderIds.has(r.competitorId)) {
                leaderRanksInEvent.push({ cid: r.competitorId, rank: idx + 1 });
            }
        });

        evRaces.forEach((r, idx) => {
            const disc = ev.type || 'sprint';
            const lapsForRace = isIndividualLike(disc) ? 5 : 3;
            lapsCompletedByComp.set(r.competitorId, (lapsCompletedByComp.get(r.competitorId) || 0) + lapsForRace);
            const beatenHere = Math.max(0, evRaces.length - 1 - idx);
            if (beatenHere > 0) {
                opponentsBeatenByComp.set(r.competitorId, (opponentsBeatenByComp.get(r.competitorId) || 0) + beatenHere);
            }
            const beatALeader = leaderRanksInEvent.some(lr => lr.cid !== r.competitorId && idx + 1 < lr.rank);
            if (beatALeader) {
                giantSlayerByComp.set(r.competitorId, (giantSlayerByComp.get(r.competitorId) || 0) + 1);
            }
            if (!disciplinesRacedByComp.has(r.competitorId)) disciplinesRacedByComp.set(r.competitorId, new Set());
            disciplinesRacedByComp.get(r.competitorId)!.add(disc);
            if (idx < 3) {
                if (!disciplinesPodiumByComp.has(r.competitorId)) disciplinesPodiumByComp.set(r.competitorId, new Set());
                disciplinesPodiumByComp.get(r.competitorId)!.add(disc);
                const lastShootErr = isIndividualLike(ev.type) ? r.shooting4?.errors : r.shooting2?.errors;
                if (lastShootErr === 0) {
                    clutchTop3CountByComp.set(r.competitorId, (clutchTop3CountByComp.get(r.competitorId) || 0) + 1);
                    if (!clutchDetailByComp.has(r.competitorId)) {
                        clutchDetailByComp.set(r.competitorId, `5/5 final sur ${ev.name}`);
                    }
                }
            }
        });

        if (evRaces.length >= 2 && evRaces[0].totalTime && evRaces[1].totalTime) {
            const gapSec = (evRaces[1].totalTime - evRaces[0].totalTime) / 1000;
            const winCid = evRaces[0].competitorId;
            if (gapSec > 0 && gapSec <= 5.0) {
                closeWinCountByComp.set(winCid, (closeWinCountByComp.get(winCid) || 0) + 1);
                if (!closeWinDetailByComp.has(winCid)) {
                    closeWinDetailByComp.set(winCid, `+${gapSec.toFixed(1)}s sur ${ev.name}`);
                }
            }
            if (gapSec >= 15.0) {
                blowoutCountByComp.set(winCid, (blowoutCountByComp.get(winCid) || 0) + 1);
                if (!blowoutDetailByComp.has(winCid)) {
                    blowoutDetailByComp.set(winCid, `+${gapSec.toFixed(1)}s sur ${ev.name}`);
                }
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
            sp.laps.forEach(l => siteLaps.get(lapSiteKey)!.push(l));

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

        const evYear = new Date(ev.date).getFullYear();
        if (evRaces.length > 0 && !isNaN(evYear)) {
            ensureSeasonStat(evRaces[0].competitorId, evYear).wins += 1;
        }
        if (bestSki) {
            const cid = (bestSki as { cid: number; ms: number }).cid;
            skiWinsByComp.set(cid, (skiWinsByComp.get(cid) || 0) + 1);
            if (!isNaN(evYear)) ensureSeasonStat(cid, evYear).skiWins += 1;
        }
        if (bestLap) {
            const cid = (bestLap as { cid: number; ms: number }).cid;
            fastestLapWinsByComp.set(cid, (fastestLapWinsByComp.get(cid) || 0) + 1);
            if (!isNaN(evYear)) ensureSeasonStat(cid, evYear).lapWins += 1;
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
    // Separated into non-Méribel (primary for Collector Card ratings) and Méribel (fallback ONLY for Méribel-only athletes)
    const compSkiPctRanks = new Map<number, number[]>();
    const compSkiPaceIdx = new Map<number, number[]>();
    const compLapVsRec = new Map<number, number[]>();
    const compTrueCleanShoots = new Map<number, number[]>();
    const compEstCleanShoots = new Map<number, number[]>();
    const compRawShoots = new Map<number, number[]>();

    const compMeribelSkiPctRanks = new Map<number, number[]>();
    const compMeribelSkiPaceIdx = new Map<number, number[]>();
    const compMeribelLapVsRec = new Map<number, number[]>();
    const compMeribelTrueCleanShoots = new Map<number, number[]>();
    const compMeribelEstCleanShoots = new Map<number, number[]>();
    const compMeribelRawShoots = new Map<number, number[]>();

    const nonMeribelSkiWinsByComp = new Map<number, number>();
    const nonMeribelFlapWinsByComp = new Map<number, number>();
    type RegionKey = 'feucherolles' | 'meribel' | 'le_home';
    interface RegionPerf {
        races: number;
        wins: number;
        podiums: number;
        skiWins: number;
        skiPodiums: number;
        rankPcts: number[];
    }
    const compRegionPerf = new Map<number, Map<RegionKey, RegionPerf>>();
    const normalizeRegion = (locRaw: string): RegionKey | null => {
        const clean = locRaw
            .toLowerCase()
            .normalize('NFD')
            .replace(/[\u0300-\u036f]/g, '')
            .trim();
        if (clean.includes('meribel')) return 'meribel';
        if (clean.includes('home')) return 'le_home';
        if (clean.includes('feucherolles')) return 'feucherolles';
        return null;
    };
    const ensureRegionPerf = (cid: number, reg: RegionKey): RegionPerf => {
        if (!compRegionPerf.has(cid)) compRegionPerf.set(cid, new Map());
        const m = compRegionPerf.get(cid)!;
        if (!m.has(reg)) m.set(reg, { races: 0, wins: 0, podiums: 0, skiWins: 0, skiPodiums: 0, rankPcts: [] });
        return m.get(reg)!;
    };

    sortedEvents.forEach(ev => {
        if (ev.type === 'relay') return;
        const evRaces = [...(racesByEvent.get(ev.id!) || [])].sort((a, b) => (a.totalTime || 0) - (b.totalTime || 0));
        if (evRaces.length === 0) return;

        const loc = ev.location || 'Feucherolles';
        const isMerEv = isMeribelLocation(loc);
        const lapSiteKey = ev.type === 'short_individual' ? `${loc}___short_individual` : loc;
        const stKey = `${loc}___${ev.type || 'sprint'}`;
        const medSki = siteTypeMedianSki.get(stKey) || 220000;
        const recLap = siteBestLap.get(lapSiteKey) || 60000;

        // Compute pure ski ranking for this event (excluding shooting & penalty loops)
        const splitsByRaceId = new Map<number, ReturnType<typeof extractDetailedSplits>>();
        const skiRanking: { cid: number; skiMs: number }[] = [];
        let evBestLap: { cid: number; ms: number } | null = null;
        evRaces.forEach(r => {
            const sp = extractDetailedSplits(r, ev);
            splitsByRaceId.set(r.id!, sp);
            if (sp.skiTime && sp.skiTime > 0) {
                skiRanking.push({ cid: r.competitorId, skiMs: sp.skiTime });
            }
            sp.laps.forEach(l => {
                if (!evBestLap || l < evBestLap.ms) evBestLap = { cid: r.competitorId, ms: l };
            });
        });
        skiRanking.sort((a, b) => a.skiMs - b.skiMs);
        if (!isMerEv && skiRanking.length > 0) {
            nonMeribelSkiWinsByComp.set(skiRanking[0].cid, (nonMeribelSkiWinsByComp.get(skiRanking[0].cid) || 0) + 1);
        }
        if (!isMerEv && evBestLap) {
            const blCid = (evBestLap as { cid: number; ms: number }).cid;
            nonMeribelFlapWinsByComp.set(blCid, (nonMeribelFlapWinsByComp.get(blCid) || 0) + 1);
        }
        const regionKey = normalizeRegion(loc);
        const targetSkiPct = isMerEv ? compMeribelSkiPctRanks : compSkiPctRanks;
        const targetSkiPace = isMerEv ? compMeribelSkiPaceIdx : compSkiPaceIdx;
        const targetLapRec = isMerEv ? compMeribelLapVsRec : compLapVsRec;
        const targetTrueClean = isMerEv ? compMeribelTrueCleanShoots : compTrueCleanShoots;
        const targetEstClean = isMerEv ? compMeribelEstCleanShoots : compEstCleanShoots;
        const targetRawShoots = isMerEv ? compMeribelRawShoots : compRawShoots;

        skiRanking.forEach((item, sIdx) => {
            const skiRank = sIdx + 1;
            const skiPct = skiRanking.length > 1 ? ((skiRanking.length - skiRank + 0.5) / skiRanking.length) * 100 : 60;
            if (!targetSkiPct.has(item.cid)) targetSkiPct.set(item.cid, []);
            targetSkiPct.get(item.cid)!.push(skiPct);
            if (!targetSkiPace.has(item.cid)) targetSkiPace.set(item.cid, []);
            targetSkiPace.get(item.cid)!.push((medSki / item.skiMs) * 100);

            if (regionKey) {
                const rp = ensureRegionPerf(item.cid, regionKey);
                if (skiRank === 1) rp.skiWins += 1;
                if (skiRank <= 3) rp.skiPodiums += 1;
            }
        });

        if (regionKey) {
            evRaces.forEach((r, rIdx) => {
                const rank = rIdx + 1;
                const rp = ensureRegionPerf(r.competitorId, regionKey);
                rp.races += 1;
                if (rank === 1) rp.wins += 1;
                if (rank <= 3) rp.podiums += 1;
                const pct = evRaces.length > 1 ? ((evRaces.length - rank) / (evRaces.length - 1)) * 100 : 65;
                rp.rankPcts.push(pct);
            });
        }

        evRaces.forEach(r => {
            const cid = r.competitorId;
            const sp = splitsByRaceId.get(r.id!)!;
            if (sp.laps.length > 0) {
                if (!targetLapRec.has(cid)) targetLapRec.set(cid, []);
                sp.laps.forEach(l => targetLapRec.get(cid)!.push((recLap / l) * 100));
            }
            if (sp.trueCleanShootsSec.length > 0) {
                if (!targetTrueClean.has(cid)) targetTrueClean.set(cid, []);
                targetTrueClean.get(cid)!.push(...sp.trueCleanShootsSec);
            }
            if (sp.estCleanShootsSec.length > 0) {
                if (!targetEstClean.has(cid)) targetEstClean.set(cid, []);
                targetEstClean.get(cid)!.push(...sp.estCleanShootsSec);
            }
            if (sp.rawShootsSec.length > 0) {
                if (!targetRawShoots.has(cid)) targetRawShoots.set(cid, []);
                targetRawShoots.get(cid)!.push(...sp.rawShootsSec);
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
            let nmProneHits = 0, nmProneShots = 0;
            let nmStandHits = 0, nmStandShots = 0;
            let nonMeribelRacesCount = 0;
            let cleanRaces = 0;
            let perfectStages = 0;
            const sitesVisited = new Set<string>();

            myRaces.forEach(r => {
                const ev = eventMap.get(r.eventId)!;
                sitesVisited.add(ev.location || 'Feucherolles');
                if (ev.type === 'relay') return;

                const isMerEv = isMeribelLocation(ev.location);
                if (!isMerEv) nonMeribelRacesCount += 1;

                const yr = new Date(ev.date).getFullYear();
                const sStat = !isNaN(yr) ? ensureSeasonStat(cid, yr) : null;
                if (sStat) sStat.races += 1;

                let err = 0;
                let shots = 0;
                const recordStage = (sh: { errors: number } | undefined, stageIdx: 1 | 2 | 3 | 4) => {
                    if (!sh) return;
                    const posture = getShootingPosture(ev, stageIdx);
                    const eCount = sh.errors || 0;
                    const hitCount = 5 - eCount;
                    err += eCount;
                    shots += 5;
                    if (eCount === 0) {
                        perfectStages++;
                        if (sStat) sStat.clean5Stages += 1;
                    }
                    if (posture === 'prone') {
                        proneShots += 5;
                        proneHits += hitCount;
                        if (!isMerEv) { nmProneShots += 5; nmProneHits += hitCount; }
                        if (sStat) { sStat.proneShots += 5; sStat.proneHits += hitCount; }
                    } else {
                        standShots += 5;
                        standHits += hitCount;
                        if (!isMerEv) { nmStandShots += 5; nmStandHits += hitCount; }
                        if (sStat) { sStat.standShots += 5; sStat.standHits += hitCount; }
                    }
                };
                if (isIndividualLike(ev.type)) {
                    recordStage(r.shooting1, 1);
                    recordStage(r.shooting2, 2);
                    recordStage(r.shooting3, 3);
                    recordStage(r.shooting4, 4);
                } else {
                    recordStage(r.shooting1, 1);
                    recordStage(r.shooting2, 2);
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

            // Card ratings (SKI, VIT, COU, DEB, TIR) ignore Méribel when the athlete has non-Méribel races,
            // and fall back to Méribel peer-relative stats ONLY when an athlete has raced exclusively at Méribel.
            const useMeribelFallback = nonMeribelRacesCount === 0;
            const ratingRacesCount = useMeribelFallback ? myRaces.length : nonMeribelRacesCount;

            // 1. SKI: Temps de Ski Pur (somme des tours hors tir/pénalités + classement ski, hors 20% pires courses)
            const skiPctRaw = useMeribelFallback ? (compMeribelSkiPctRanks.get(cid) || []) : (compSkiPctRanks.get(cid) || []);
            const skiPaceRaw = useMeribelFallback ? (compMeribelSkiPaceIdx.get(cid) || []) : (compSkiPaceIdx.get(cid) || []);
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
            const lapRatios = useMeribelFallback ? (compMeribelLapVsRec.get(cid) || []) : (compLapVsRec.get(cid) || []);
            let VIT = 52;
            if (lapRatios.length > 0) {
                const sortedRec = [...lapRatios].sort((a, b) => b - a);
                const ratio = sortedRec.length >= 12 ? 0.20 : 0.30;
                const topK = sortedRec.slice(0, Math.max(1, Math.ceil(sortedRec.length * ratio)));
                const peakVsRec = topK.reduce((a, b) => a + b, 0) / topK.length;
                const bestSingleRec = sortedRec[0];
                const flapCountForVit = useMeribelFallback ? (fastestLapWinsByComp.get(cid) || 0) : (nonMeribelFlapWinsByComp.get(cid) || 0);
                const skiWinForVit = useMeribelFallback ? (skiWinsByComp.get(cid) || 0) : (nonMeribelSkiWinsByComp.get(cid) || 0);
                const recBonus = Math.min(7, flapCountForVit * 2 + skiWinForVit * 1.5);
                const rawVit = 32 + (peakVsRec - 62) * 1.45 + Math.max(0, bestSingleRec - 90) * 0.6 + recBonus;
                VIT = clamp(ratingRacesCount === 1 ? Math.min(89, rawVit * 0.94) : rawVit, 38, 99);
            }

            // 3. COU & 4. DEB: Bayesian-smoothed shooting % (non-Méribel when available; Méribel standing fallback if Méribel-only)
            const effProneHits = useMeribelFallback ? proneHits : nmProneHits;
            const effProneShots = useMeribelFallback ? proneShots : nmProneShots;
            const effStandHits = useMeribelFallback ? standHits : nmStandHits;
            const effStandShots = useMeribelFallback ? standShots : nmStandShots;
            const standSmooth = ((effStandHits + 2.5) / (effStandShots + 5)) * 100;
            const proneSmooth = effProneShots > 0
                ? ((effProneHits + 2.75) / (effProneShots + 5)) * 100
                : Math.min(92, standSmooth + 4);
            const COU = clamp(36 + proneSmooth * 0.62, 38, 99);
            const DEB = clamp(36 + standSmooth * 0.62, 38, 99);

            // 5. TIR: Rapidité au Pas de Tir (calibrated on real 16s..45s range window)
            const trueClean = useMeribelFallback ? (compMeribelTrueCleanShoots.get(cid) || []) : (compTrueCleanShoots.get(cid) || []);
            const estClean = useMeribelFallback ? (compMeribelEstCleanShoots.get(cid) || []) : (compEstCleanShoots.get(cid) || []);
            const rawShoots = useMeribelFallback ? (compMeribelRawShoots.get(cid) || []) : (compRawShoots.get(cid) || []);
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

            // 7. FOR: Forme du Moment (strictly identical to Classement IA — Forme du Moment)
            const FOR = ai ? clamp(ai.formScore, 0, 99) : clamp(45 + Math.min(18, wins * 5 + podiums * 2), 38, 85);

            // 8. POL: Polyvalence Terrains (Meribel montagne, Le Home mer/sable, Feucherolles plaine)
            const myRegions = compRegionPerf.get(cid);
            const computeRegionMastery = (reg: RegionKey): number => {
                const rp = myRegions?.get(reg);
                if (!rp || rp.races === 0) return 0;
                const bestPct = Math.max(...rp.rankPcts);
                const avgPct = rp.rankPcts.reduce((a, b) => a + b, 0) / rp.rankPcts.length;
                const rankPart = (bestPct * 0.6 + avgPct * 0.4) * 0.20; // 0..20
                const winPart = rp.wins > 0 ? Math.min(24, 16 + (rp.wins - 1) * 4) : 0;
                const podPart = rp.podiums > 0 ? Math.min(18, 12 + (rp.podiums - 1) * 3) : 0;
                const skiWinPart = rp.skiWins > 0 ? Math.min(16, 11 + (rp.skiWins - 1) * 3) : 0;
                const skiPodPart = rp.skiPodiums > 0 ? Math.min(10, 7 + (rp.skiPodiums - 1) * 2) : 0;
                return Math.min(100, 44 + rankPart + winPart + podPart + skiWinPart + skiPodPart);
            };
            const regionScores = (['feucherolles', 'meribel', 'le_home'] as RegionKey[])
                .map(computeRegionMastery)
                .filter(v => v > 0)
                .sort((a, b) => b - a);
            let POL = 38;
            if (regionScores.length === 1) {
                POL = clamp(32 + regionScores[0] * 0.25, 38, 57);
            } else if (regionScores.length === 2) {
                const blend2 = regionScores[0] * 0.45 + regionScores[1] * 0.55;
                POL = clamp(34 + blend2 * 0.46, 52, 80);
            } else if (regionScores.length >= 3) {
                // Excelling across all 3 contrasting terrains (altitude + sand/sea + flat) unlocks elite 82..99!
                const blend3 = regionScores[0] * 0.28 + regionScores[1] * 0.34 + regionScores[2] * 0.38;
                POL = clamp(32 + blend3 * 0.67, 64, 99);
            }

            // Overall Rating (OVR): average of the 6 BEST stats out of the 8!
            const all8Stats = [SKI, VIT, PAL, POL, COU, DEB, TIR, FOR];
            const top6Stats = [...all8Stats].sort((a, b) => b - a).slice(0, 6);
            const rawOvr = top6Stats.reduce((sum, v) => sum + v, 0) / 6;
            const expFactor = myRaces.length >= 4 ? 1 : 0.91 + myRaces.length * 0.022;
            const ovr = clamp(rawOvr * expFactor, 44, 99);

            let tier: CardTier = 'bronze';
            let tierLabel = 'BRONZE';
            if (grosGlobes > 0 || ovr >= 90) {
                tier = 'legend';
                tierLabel = 'LÉGENDE';
            } else if (ovr >= 76 || petitsGlobes > 0 || wins >= 2) {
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

            // Check Nemesis (max undefeated streak 0 losses against any rival)
            let maxNemesisWins = 0;
            let nemesisDetail: string | undefined;
            h2hMap.forEach((v, key) => {
                if (v.total < 2) return;
                const [aStr, bStr] = key.split('-');
                const a = Number(aStr);
                const b = Number(bStr);
                if (a === cid && v.bWins === 0 && v.aWins > maxNemesisWins) {
                    maxNemesisWins = v.aWins;
                    nemesisDetail = `${v.aWins}-0 vs ${getFirstName(compNameMap.get(b))}`;
                } else if (b === cid && v.aWins === 0 && v.bWins > maxNemesisWins) {
                    maxNemesisWins = v.bWins;
                    nemesisDetail = `${v.bWins}-0 vs ${getFirstName(compNameMap.get(a))}`;
                }
            });

            // Compute Crystal King metric (1 = Top 3 annual global, 2 = 1 Gros Globe, 3 = 2+ Gros Globes)
            const hasAnnualTop3 = (gStats?.yearlyRankings || []).some(yr => yr.globalRank <= 3 && yr.globalPoints > 0);
            const crystalMetric = grosGlobes >= 2 ? 3 : grosGlobes >= 1 ? 2 : hasAnnualTop3 ? 1 : 0;
            const crystalLabel =
                grosGlobes >= 1
                    ? `${grosGlobes} Gros Globe${grosGlobes > 1 ? 's' : ''}`
                    : hasAnnualTop3
                        ? 'Top 3 Général annuel'
                        : 'Aucun Top 3 Général';

            const discsRaced = disciplinesRacedByComp.get(cid)?.size || 0;
            const discsPodium = disciplinesPodiumByComp.get(cid)?.size || 0;
            const allRounderMetric = discsPodium >= 3 ? 4 : discsRaced;
            const allRounderLabel =
                discsPodium >= 3
                    ? `Podiums dans ${discsPodium} disciplines`
                    : `${discsRaced} discipline${discsRaced > 1 ? 's' : ''} courue${discsRaced > 1 ? 's' : ''}`;

            const evaluateBadge = (
                id: string,
                currentValue: number,
                currentLabel: string,
                detail?: string
            ): AthleteBadgeProgress => {
                const def = ALL_BADGES.find(b => b.id === id)!;
                const [bRule, gRule, lRule] = def.tiers;

                let bTier: BadgeTier = 'locked';
                let nextTier: 'bronze' | 'gold' | 'legend' | null = 'bronze';
                let nextRequirement: string | null = bRule.requirement;
                let progressPct = 0;

                if (currentValue >= lRule.threshold) {
                    bTier = 'legend';
                    nextTier = null;
                    nextRequirement = null;
                    progressPct = 100;
                } else if (currentValue >= gRule.threshold) {
                    bTier = 'gold';
                    nextTier = 'legend';
                    nextRequirement = lRule.requirement;
                    const span = Math.max(1, lRule.threshold - gRule.threshold);
                    progressPct = Math.min(99, Math.max(5, Math.round(((currentValue - gRule.threshold) / span) * 100)));
                } else if (currentValue >= bRule.threshold) {
                    bTier = 'bronze';
                    nextTier = 'gold';
                    nextRequirement = gRule.requirement;
                    const span = Math.max(1, gRule.threshold - bRule.threshold);
                    progressPct = Math.min(99, Math.max(5, Math.round(((currentValue - bRule.threshold) / span) * 100)));
                } else {
                    bTier = 'locked';
                    nextTier = 'bronze';
                    nextRequirement = bRule.requirement;
                    progressPct = Math.min(99, Math.max(0, Math.round((currentValue / Math.max(1, bRule.threshold)) * 100)));
                }

                return {
                    ...def,
                    tier: bTier,
                    currentValue,
                    currentLabel,
                    detail,
                    nextTier,
                    nextRequirement,
                    progressPct,
                };
            };

            const totalGlobes = grosGlobes + petitsGlobes;
            const skiWins = skiWinsByComp.get(cid) || 0;
            const flapWins = fastestLapWinsByComp.get(cid) || 0;
            const lastLapWins = fastestLastLapByComp.get(cid) || 0;
            const clutchCount = clutchTop3CountByComp.get(cid) || 0;
            const closeWins = closeWinCountByComp.get(cid) || 0;
            const blowoutWins = blowoutCountByComp.get(cid) || 0;

            // Compute best single-season metrics (strictly requiring >= 3 races in that season)
            const compSeasonsMap = seasonalStatsByComp.get(cid);
            const eligibleSeasons = compSeasonsMap
                ? Array.from(compSeasonsMap.entries())
                      .filter(([, st]) => st.races >= 3)
                      .sort((a, b) => b[0] - a[0])
                : [];
            const maxRacesInOneSeason = compSeasonsMap
                ? Math.max(0, ...Array.from(compSeasonsMap.values()).map(st => st.races))
                : 0;

            let bestSeasonPronePct = 0;
            let bestSeasonProneYear: number | null = null;
            let bestSeasonProneFrac = '';
            let bestSeasonStandPct = 0;
            let bestSeasonStandYear: number | null = null;
            let bestSeasonStandFrac = '';
            let bestSeasonLapWins = 0;
            let bestSeasonLapYear: number | null = null;
            let bestSeasonSkiWins = 0;
            let bestSeasonSkiYear: number | null = null;
            let bestSeasonClean5 = 0;
            let bestSeasonClean5Year: number | null = null;
            let bestSeasonWins = 0;
            let bestSeasonWinsYear: number | null = null;

            eligibleSeasons.forEach(([yr, st]) => {
                if (st.proneShots > 0) {
                    const pct = (st.proneHits / st.proneShots) * 100;
                    if (pct > bestSeasonPronePct) {
                        bestSeasonPronePct = pct;
                        bestSeasonProneYear = yr;
                        bestSeasonProneFrac = `${st.proneHits}/${st.proneShots} en ${yr}`;
                    }
                }
                if (st.standShots > 0) {
                    const pct = (st.standHits / st.standShots) * 100;
                    if (pct > bestSeasonStandPct) {
                        bestSeasonStandPct = pct;
                        bestSeasonStandYear = yr;
                        bestSeasonStandFrac = `${st.standHits}/${st.standShots} en ${yr}`;
                    }
                }
                if (st.lapWins > bestSeasonLapWins) {
                    bestSeasonLapWins = st.lapWins;
                    bestSeasonLapYear = yr;
                }
                if (st.skiWins > bestSeasonSkiWins) {
                    bestSeasonSkiWins = st.skiWins;
                    bestSeasonSkiYear = yr;
                }
                if (st.clean5Stages > bestSeasonClean5) {
                    bestSeasonClean5 = st.clean5Stages;
                    bestSeasonClean5Year = yr;
                }
                if (st.wins > bestSeasonWins) {
                    bestSeasonWins = st.wins;
                    bestSeasonWinsYear = yr;
                }
            });

            const minSeasonHint = `Min. 3 courses sur une saison (max actuel : ${maxRacesInOneSeason})`;

            const allBadges: AthleteBadgeProgress[] = [
                evaluateBadge('sniper_clean', cleanRaces, `${cleanRaces} sans-faute`),
                evaluateBadge('centurion', totalHits, `${totalHits} cibles`),
                evaluateBadge(
                    'prone_master',
                    bestSeasonProneYear !== null ? bestSeasonPronePct : 0,
                    bestSeasonProneYear !== null ? `${bestSeasonPronePct.toFixed(1)}% (${bestSeasonProneYear})` : `${maxRacesInOneSeason}/3 courses`,
                    bestSeasonProneYear !== null ? bestSeasonProneFrac : minSeasonHint
                ),
                evaluateBadge(
                    'stand_master',
                    bestSeasonStandYear !== null ? bestSeasonStandPct : 0,
                    bestSeasonStandYear !== null ? `${bestSeasonStandPct.toFixed(1)}% (${bestSeasonStandYear})` : `${maxRacesInOneSeason}/3 courses`,
                    bestSeasonStandYear !== null ? bestSeasonStandFrac : minSeasonHint
                ),
                evaluateBadge(
                    'season_sharpshooter',
                    bestSeasonClean5,
                    bestSeasonClean5Year !== null ? `${bestSeasonClean5}× 5/5 (${bestSeasonClean5Year})` : `${maxRacesInOneSeason}/3 courses`,
                    bestSeasonClean5Year !== null ? `Record sur la saison ${bestSeasonClean5Year}` : minSeasonHint
                ),
                evaluateBadge('quick_draw', TIR, `Note TIR ${TIR}`),
                evaluateBadge('ski_rocket', skiWins, `${skiWins}× 1er ski`),
                evaluateBadge('fastest_lap', flapWins, `${flapWins}× meilleur tour`),
                evaluateBadge('finisher', lastLapWins, `${lastLapWins}× meilleur final`),
                evaluateBadge('speed_demon', VIT, `Note VIT ${VIT}`),
                evaluateBadge(
                    'season_lap_king',
                    bestSeasonLapWins,
                    bestSeasonLapYear !== null ? `${bestSeasonLapWins}× tour (${bestSeasonLapYear})` : `${maxRacesInOneSeason}/3 courses`,
                    bestSeasonLapYear !== null ? `Saison ${bestSeasonLapYear}` : minSeasonHint
                ),
                evaluateBadge(
                    'season_ski_king',
                    bestSeasonSkiWins,
                    bestSeasonSkiYear !== null ? `${bestSeasonSkiWins}× ski (${bestSeasonSkiYear})` : `${maxRacesInOneSeason}/3 courses`,
                    bestSeasonSkiYear !== null ? `Saison ${bestSeasonSkiYear}` : minSeasonHint
                ),
                evaluateBadge('first_win', wins, `${wins} victoire${wins > 1 ? 's' : ''}`),
                evaluateBadge('podium_hunter', podiums, `${podiums} podium${podiums > 1 ? 's' : ''}`),
                evaluateBadge('globe_hunter', totalGlobes, `${totalGlobes} Globe${totalGlobes > 1 ? 's' : ''}`),
                evaluateBadge('crystal_legend', crystalMetric, crystalLabel),
                evaluateBadge('yellow_carrier', yellowBibs, `${yellowBibs} course${yellowBibs > 1 ? 's' : ''} en jaune`),
                evaluateBadge(
                    'season_dominator',
                    bestSeasonWins,
                    bestSeasonWinsYear !== null ? `${bestSeasonWins} vict. (${bestSeasonWinsYear})` : `${maxRacesInOneSeason}/3 courses`,
                    bestSeasonWinsYear !== null ? `Saison ${bestSeasonWinsYear}` : minSeasonHint
                ),
                evaluateBadge('clutch_last_shoot', clutchCount, `${clutchCount}× 5/5 final`, clutchDetailByComp.get(cid)),
                evaluateBadge('podium_streak', maxPodiumStreak, `${maxPodiumStreak} de suite`),
                evaluateBadge('photo_finish', closeWins, `${closeWins} victoire${closeWins > 1 ? 's' : ''} <5s`, closeWinDetailByComp.get(cid)),
                evaluateBadge('blowout', blowoutWins, `${blowoutWins} victoire${blowoutWins > 1 ? 's' : ''} +15s`, blowoutDetailByComp.get(cid)),
                evaluateBadge('nemesis', maxNemesisWins, nemesisDetail || 'Aucun 3-0+', nemesisDetail),
                evaluateBadge('veteran', myRaces.length, `${myRaces.length} course${myRaces.length > 1 ? 's' : ''}`),
                evaluateBadge(
                    'globetrotter',
                    myRaces.length >= 2 ? sitesVisited.size : 0,
                    myRaces.length >= 2
                        ? `${sitesVisited.size} site${sitesVisited.size > 1 ? 's' : ''}`
                        : `${myRaces.length}/2 courses`,
                    myRaces.length >= 2
                        ? Array.from(sitesVisited).join(' · ')
                        : 'Minimum 2 courses requis pour le rang Bronze'
                ),
                evaluateBadge('all_rounder', allRounderMetric, allRounderLabel),
                evaluateBadge('perfect_stage', perfectStages, `${perfectStages}× 5/5`),
                evaluateBadge('iron_legs', lapsCompletedByComp.get(cid) || 0, `${lapsCompletedByComp.get(cid) || 0} tours`),
                evaluateBadge('giant_slayer', giantSlayerByComp.get(cid) || 0, `${giantSlayerByComp.get(cid) || 0}× tombeur`),
                evaluateBadge('duel_collector', opponentsBeatenByComp.get(cid) || 0, `${opponentsBeatenByComp.get(cid) || 0} battus`),
            ];

            const tierOrder: Record<BadgeTier, number> = { legend: 3, gold: 2, bronze: 1, locked: 0 };
            const badges = allBadges
                .filter(b => b.tier !== 'locked')
                .sort((a, b) => tierOrder[b.tier] - tierOrder[a.tier] || b.currentValue - a.currentValue);

            const legendCount = badges.filter(b => b.tier === 'legend').length;
            const goldCount = badges.filter(b => b.tier === 'gold').length;
            const bronzeCount = badges.filter(b => b.tier === 'bronze').length;
            const badgeCounts = {
                legend: legendCount,
                gold: goldCount,
                bronze: bronzeCount,
                locked: allBadges.length - badges.length,
                score: legendCount * 6 + goldCount * 3 + bronzeCount,
            };

            return {
                id: cid,
                name: comp.name,
                firstName: getFirstName(comp.name),
                tier,
                tierLabel,
                ovr,
                stats: { SKI, VIT, PAL, POL, COU, DEB, TIR, FOR },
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
                allBadges,
                badgeCounts,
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
export async function downloadCardAsPng(card: AthleteCardData): Promise<void> {
    const W = 840;
    const H = 1180;
    const GAP = 48;
    const TOTAL_W = W * 2 + GAP;

    const canvas = document.createElement('canvas');
    canvas.width = TOTAL_W;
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

    const makeBorderGrad = () => {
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
        return borderGrad;
    };

    const drawCardSurface = (glowCenterX: number, glowCenterY: number, glowRadius: number) => {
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

        const facets: [number, number][][] = [
            [[24, 24], [360, 24], [190, 260]],
            [[360, 24], [816, 24], [540, 280]],
            [[816, 24], [816, 460], [540, 280]],
            [[24, 260], [190, 260], [340, 520], [24, 480]],
            [[540, 280], [816, 460], [490, 560]],
        ];
        const diamondFacetColors = [
            'rgba(56, 189, 248, 0.22)',
            'rgba(192, 132, 252, 0.18)',
            'rgba(52, 211, 153, 0.14)',
            'rgba(244, 114, 182, 0.15)',
            'rgba(255, 255, 255, 0.12)',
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

        const rad = ctx.createRadialGradient(glowCenterX, glowCenterY, 25, glowCenterX, glowCenterY, glowRadius);
        rad.addColorStop(0, t.glowColor);
        rad.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = rad;
        ctx.fillRect(0, 0, W, H);

        const sheen = ctx.createLinearGradient(0, 0, W * 0.85, H * 0.55);
        sheen.addColorStop(0, 'rgba(255,255,255,0.14)');
        sheen.addColorStop(0.45, 'rgba(255,255,255,0.02)');
        sheen.addColorStop(0.5, 'rgba(255,255,255,0.14)');
        sheen.addColorStop(0.56, 'rgba(255,255,255,0)');
        ctx.fillStyle = sheen;
        ctx.fillRect(0, 0, W, H);
        ctx.restore();

        // Metallic / Diamond Gradient Outer Border
        const borderGrad = makeBorderGrad();
        roundRect(24, 24, W - 48, H - 48, 56);
        ctx.lineWidth = 10;
        ctx.strokeStyle = borderGrad;
        ctx.stroke();

        // Ornamental Inner Frame
        roundRect(46, 46, W - 92, H - 92, 42);
        ctx.lineWidth = 2;
        ctx.strokeStyle = card.tier === 'legend' ? 'rgba(165,243,252,0.40)' : 'rgba(255,255,255,0.22)';
        ctx.stroke();

        return borderGrad;
    };

    // Pre-load all earned badge shield images in parallel for the back face
    const tierOrder: Record<BadgeTier, number> = { legend: 3, gold: 2, bronze: 1, locked: 0 };
    const sortedBadges = [...card.badges].sort((a, b) => tierOrder[b.tier] - tierOrder[a.tier]);
    const badgeImages = await Promise.all(
        sortedBadges.map(b => loadBadgeShieldImage(b.id, b.tier))
    );

    ctx.clearRect(0, 0, TOTAL_W, H);

    // ==================== LEFT CARD: FRONT FACE ====================
    ctx.save();
    const borderGradFront = drawCardSurface(530, 290, 300);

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
    ctx.strokeStyle = borderGradFront;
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

    // 2x4 Stats Grid (SKI, VIT, PAL, POL | COU, DEB, TIR, FOR)
    const leftStats: [string, number][] = [
        ['SKI', card.stats.SKI],
        ['VIT', card.stats.VIT],
        ['PAL', card.stats.PAL],
        ['POL', card.stats.POL],
    ];
    const rightStats: [string, number][] = [
        ['COU', card.stats.COU],
        ['DEB', card.stats.DEB],
        ['TIR', card.stats.TIR],
        ['FOR', card.stats.FOR],
    ];

    const vg = ctx.createLinearGradient(W / 2, 672, W / 2, 958);
    vg.addColorStop(0, 'rgba(255,255,255,0)');
    vg.addColorStop(0.5, t.border1);
    vg.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.beginPath();
    ctx.moveTo(W / 2, 676);
    ctx.lineTo(W / 2, 954);
    ctx.strokeStyle = vg;
    ctx.lineWidth = 2;
    ctx.stroke();

    const drawStatRow = (label: string, val: number, colX: number, rowY: number) => {
        ctx.textAlign = 'right';
        ctx.fillStyle = t.accent;
        ctx.font = '900 46px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(String(val), colX - 16, rowY);

        ctx.textAlign = 'left';
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        ctx.font = '800 32px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(label, colX + 12, rowY - 4);
    };

    leftStats.forEach(([lbl, v], i) => drawStatRow(lbl, v, 240, 728 + i * 68));
    rightStats.forEach(([lbl, v], i) => drawStatRow(lbl, v, 600, 728 + i * 68));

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
    ctx.restore();

    // ==================== RIGHT CARD: BACK FACE (BADGE EMBLEMS ON SAME BACKGROUND) ====================
    ctx.save();
    ctx.translate(W + GAP, 0);
    drawCardSurface(W / 2, H / 2, 420);

    // Minimal Back Header (Name + OVR Pill)
    ctx.fillStyle = t.text;
    ctx.font = '900 48px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'left';
    ctx.fillText(card.firstName.toUpperCase(), 88, 128);

    roundRect(W - 248, 84, 160, 52, 26);
    ctx.fillStyle = t.pillBg;
    ctx.fill();
    ctx.strokeStyle = t.border1;
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = t.pillText;
    ctx.font = '900 26px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText(`${t.badgePrefix}${card.ovr}`, W - 168, 120);

    drawDivider(166);

    // Center Badge Emblems Zone (y = 188..1016 => 828px tall, x = 84..756 => 672px wide)
    const zoneTop = 188;
    const zoneBottom = 1016;
    const zoneHeight = zoneBottom - zoneTop;

    if (sortedBadges.length === 0) {
        ctx.fillStyle = 'rgba(255,255,255,0.35)';
        ctx.font = '800 30px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText('AUCUN BADGE DÉBLOQUÉ', W / 2, zoneTop + zoneHeight / 2);
    } else {
        const count = sortedBadges.length;
        const layout =
            count <= 4
                ? { cols: Math.min(count, 2), bw: 204, bh: 232, gapX: 34, gapY: 32 }
                : count <= 9
                    ? { cols: 3, bw: 174, bh: 198, gapX: 26, gapY: 26 }
                    : count <= 16
                        ? { cols: 4, bw: 142, bh: 162, gapX: 20, gapY: 20 }
                        : count <= 20
                            ? { cols: 4, bw: 130, bh: 148, gapX: 18, gapY: 16 }
                            : { cols: 5, bw: 112, bh: 128, gapX: 14, gapY: 12 };

        const rows: number[][] = [];
        for (let i = 0; i < count; i += layout.cols) {
            const row: number[] = [];
            for (let j = i; j < Math.min(i + layout.cols, count); j++) {
                row.push(j);
            }
            rows.push(row);
        }

        const totalBlockH = rows.length * layout.bh + Math.max(0, rows.length - 1) * layout.gapY;
        const startY = zoneTop + (zoneHeight - totalBlockH) / 2;

        rows.forEach((rowIndices, rIdx) => {
            const rowW = rowIndices.length * layout.bw + Math.max(0, rowIndices.length - 1) * layout.gapX;
            const startX = (W - rowW) / 2;
            const y = startY + rIdx * (layout.bh + layout.gapY);

            rowIndices.forEach((badgeIdx, cIdx) => {
                const img = badgeImages[badgeIdx];
                const b = sortedBadges[badgeIdx];
                if (!img) return;
                const x = startX + cIdx * (layout.bw + layout.gapX);

                ctx.save();
                ctx.shadowColor = getBadgeShadowColor(b.tier);
                ctx.shadowBlur = 18;
                ctx.shadowOffsetX = 0;
                ctx.shadowOffsetY = 4;
                ctx.drawImage(img, x, y, layout.bw, layout.bh);
                ctx.restore();
            });
        });
    }

    drawDivider(1040);

    // Minimal Back Footer
    const tierSummary = [
        card.badgeCounts.legend > 0 ? `💎 ${card.badgeCounts.legend}` : '',
        card.badgeCounts.gold > 0 ? `🥇 ${card.badgeCounts.gold}` : '',
        card.badgeCounts.bronze > 0 ? `🥉 ${card.badgeCounts.bronze}` : '',
    ].filter(Boolean).join('   •   ') || `0 / ${ALL_BADGES.length} BADGES`;

    ctx.textAlign = 'center';
    ctx.fillStyle = card.tier === 'legend' ? '#a5f3fc' : 'rgba(255,255,255,0.85)';
    ctx.font = '800 24px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(tierSummary, W / 2, 1088);

    ctx.fillStyle = card.tier === 'legend' ? 'rgba(165,243,252,0.55)' : 'rgba(255,255,255,0.42)';
    ctx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`BIATHLONPRO  •  COLLECTION (${card.badges.length}/${ALL_BADGES.length})`, W / 2, 1122);
    ctx.restore();

    const link = document.createElement('a');
    link.download = `${card.firstName.toLowerCase().replace(/[^a-z0-9]/gi, '_')}_carte_biathlon_recto_verso.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

const CARDS_CACHE_KEY = 'biathlon_online_cards_cache_v14';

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

export interface SeasonalCardsBundle {
    years: number[];
    byYear: Map<number, AthleteCardData[]>;
    primeCards: AthleteCardData[];
}

/**
 * Computes season-by-season cards (for the Season Evolution Slider) and each athlete's
 * peak single-season "PRIME" card, without mutating the global AI cache.
 */
export function computeSeasonalAndPrimeCards(
    competitors: Competitor[],
    events: BiathlonEvent[],
    races: Race[]
): SeasonalCardsBundle {
    const completedEventIds = new Set(
        races.filter(r => r.totalTime !== undefined && r.totalTime > 0).map(r => r.eventId)
    );
    const yearSet = new Set<number>();
    events.forEach(e => {
        if (e.type !== 'relay' && e.id !== undefined && completedEventIds.has(e.id)) {
            yearSet.add(new Date(e.date).getFullYear());
        }
    });
    const years = Array.from(yearSet).sort((a, b) => a - b);
    const byYear = new Map<number, AthleteCardData[]>();
    const prevOvrByComp = new Map<number, number>();
    const primeByComp = new Map<number, AthleteCardData>();

    for (const yr of years) {
        const yrEvents = events.filter(e => new Date(e.date).getFullYear() === yr);
        const yrEvIds = new Set(yrEvents.map(e => e.id!));
        const yrRaces = races.filter(r => yrEvIds.has(r.eventId));
        const rawCards = computeCardsAndBadges(competitors, yrEvents, yrRaces, false);

        const enriched = rawCards.map(c => {
            const prevOvr = prevOvrByComp.get(c.id);
            const ovrDelta = prevOvr !== undefined ? c.ovr - prevOvr : null;
            prevOvrByComp.set(c.id, c.ovr);

            const seasonalCard: AthleteCardData = {
                ...c,
                seasonLabel: `SAISON ${yr}`,
                ovrDelta,
            };

            const existingPrime = primeByComp.get(c.id);
            if (
                !existingPrime ||
                c.ovr > existingPrime.ovr ||
                (c.ovr === existingPrime.ovr && (c.wins > existingPrime.wins || (c.wins === existingPrime.wins && c.races > existingPrime.races)))
            ) {
                primeByComp.set(c.id, {
                    ...c,
                    seasonLabel: `⭐ PRIME ${yr}`,
                    ovrDelta: null,
                });
            }

            return seasonalCard;
        });

        byYear.set(yr, enriched);
    }

    const primeCards = Array.from(primeByComp.values()).sort(
        (a, b) => b.ovr - a.ovr || b.wins - a.wins || b.podiums - a.podiums
    );

    return { years, byYear, primeCards };
}
