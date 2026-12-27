import { useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useLiveQuery } from 'dexie-react-hooks';
import {
    Ticket,
    Sparkles,
    Target,
    Zap,
    Flame,
    Download,
    Copy,
    Check,
    MapPin,
    Users,
    Trophy,
    CheckCircle2,
} from 'lucide-react';
import clsx from 'clsx';
import toast from 'react-hot-toast';
import { db } from '../db/db';
import { getFirstName } from '../utils/formatName';
import { getCachedAiAnalysis, predictRaceOutcome } from '../utils/aiEngine';
import { getAvailableDisciplinesForLocation, isMeribelLocation, isStandingOnlyEvent } from '../utils/raceRules';

const DISCIPLINES = [
    { id: 'sprint', label: 'Sprint (10 tirs)' },
    { id: 'short_sprint', label: 'Sprint Court (C–D · Petit tour)' },
    { id: 'pursuit', label: 'Poursuite (10 tirs)' },
    { id: 'individual', label: 'Individuel (20 tirs)' },
    { id: 'short_individual', label: 'Individuel Court (C-D-C-D · +15s)' },
] as const;

interface OddsRow {
    id: number;
    firstName: string;
    winProb: number; // 0..100
    podiumProb: number; // 0..100
    cleanShootProb: number; // 0..100
    winOdd: number;
    podiumOdd: number | null; // null when <= 3 starters
    cleanShootOdd: number;
    shootingAcc: number; // site+discipline calibrated
    proneAcc: number;
    standAcc: number;
    predictedSkiMs: number;
    predictedTimeMs: number | null;
    predictedErrors: number;
    h2hWinRate: number | null;
    confidence: 'Élevée' | 'Moyenne' | 'Extrapolée';
    formScore: number;
    trend: string;
}

function probToOdd(probPct: number, margin = 1.07, minOdd = 1.10, maxOdd = 50): number {
    const p = Math.max(0.01, Math.min(0.95, probPct / 100));
    const raw = 1 / (p * margin);
    const clamped = Math.max(minOdd, Math.min(maxOdd, raw));
    if (clamped >= 10) return Math.round(clamped * 2) / 2;
    return Math.round(clamped * 20) / 20;
}

function formatMs(ms: number | null | undefined): string {
    if (!ms || !isFinite(ms) || ms <= 0) return '-';
    return new Date(ms).toISOString().slice(14, 21);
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

function downloadOddsPosterPng(
    location: string,
    disciplineLabel: string,
    rows: OddsRow[],
    bestShooter: OddsRow | null,
    bestSkier: OddsRow | null,
    valueBet: OddsRow | null
) {
    const W = 1080;
    const H = Math.max(1220, 560 + Math.min(12, rows.length) * 80);
    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#020617');
    bg.addColorStop(0.5, '#071d18');
    bg.addColorStop(1, '#090d16');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    roundRect(ctx, 30, 30, W - 60, H - 60, 40);
    ctx.strokeStyle = 'rgba(52,211,153,0.45)';
    ctx.lineWidth = 4;
    ctx.stroke();

    ctx.textAlign = 'center';
    ctx.fillStyle = '#34d399';
    ctx.font = '900 24px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('🎰  PARIONS BIATHLON  •  FEUILLE DE COTES IA', W / 2, 98);

    ctx.fillStyle = '#ffffff';
    ctx.font = '900 54px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`${location.toUpperCase()}  •  ${disciplineLabel.toUpperCase()}`, W / 2, 166);

    ctx.fillStyle = '#94a3b8';
    ctx.font = '700 20px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText(`${rows.length} partants  •  5 000 simulations IA (multi-saisons, site, endurance, tir & H2H)`, W / 2, 206);

    // Special 3 Picks Strip
    const picks = [
        { title: '🎯 FAVORI TIR', name: bestShooter?.firstName || '-', val: bestShooter ? `${bestShooter.shootingAcc.toFixed(0)}% (SF ${bestShooter.cleanShootOdd.toFixed(2)})` : '-' },
        { title: '⚡ FAVORI SKI', name: bestSkier?.firstName || '-', val: bestSkier ? `Ski ${formatMs(bestSkier.predictedSkiMs)}` : '-' },
        { title: '🔥 COUP À TENTER', name: valueBet?.firstName || '-', val: valueBet ? `Cote ${valueBet.winOdd.toFixed(2)}` : '-' },
    ];
    picks.forEach((p, i) => {
        const px = 66 + i * 324;
        roundRect(ctx, px, 238, 300, 108, 22);
        ctx.fillStyle = 'rgba(15,23,42,0.85)';
        ctx.fill();
        ctx.strokeStyle = 'rgba(250,204,21,0.35)';
        ctx.lineWidth = 2;
        ctx.stroke();

        ctx.fillStyle = '#fde047';
        ctx.font = '900 16px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(p.title, px + 150, 272);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 28px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(p.name, px + 150, 308);

        ctx.fillStyle = '#34d399';
        ctx.font = '800 17px ui-monospace, monospace';
        ctx.fillText(p.val, px + 150, 334);
    });

    // Table Headers
    const headerY = 394;
    ctx.textAlign = 'left';
    ctx.fillStyle = '#94a3b8';
    ctx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('BIATHLÈTE', 88, headerY);
    ctx.textAlign = 'center';
    ctx.fillText('VICTOIRE', 580, headerY);
    ctx.fillText('PODIUM', 740, headerY);
    ctx.fillText('SANS-FAUTE', 910, headerY);

    rows.slice(0, 12).forEach((r, idx) => {
        const ry = 414 + idx * 74;
        roundRect(ctx, 66, ry, W - 132, 62, 16);
        ctx.fillStyle = idx === 0 ? 'rgba(234,179,8,0.16)' : 'rgba(255,255,255,0.05)';
        ctx.fill();
        ctx.strokeStyle = idx === 0 ? 'rgba(250,204,21,0.55)' : 'rgba(255,255,255,0.09)';
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.textAlign = 'left';
        ctx.fillStyle = idx === 0 ? '#fde047' : '#94a3b8';
        ctx.font = '900 22px ui-monospace, monospace';
        ctx.fillText(`#${idx + 1}`, 88, ry + 39);

        ctx.fillStyle = '#ffffff';
        ctx.font = '900 24px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillText(r.firstName, 146, ry + 39);

        ctx.fillStyle = '#94a3b8';
        ctx.font = '700 17px ui-monospace, monospace';
        ctx.fillText(`${r.winProb.toFixed(0)}%`, 430, ry + 39);

        // Win Odd Pill
        roundRect(ctx, 518, ry + 11, 124, 40, 12);
        ctx.fillStyle = idx === 0 ? '#facc15' : '#10b981';
        ctx.fill();
        ctx.textAlign = 'center';
        ctx.fillStyle = '#020617';
        ctx.font = '900 22px ui-monospace, monospace';
        ctx.fillText(r.winOdd.toFixed(2), 580, ry + 39);

        // Podium Odd Pill
        roundRect(ctx, 682, ry + 11, 116, 40, 12);
        ctx.fillStyle = 'rgba(56,189,248,0.22)';
        ctx.fill();
        ctx.fillStyle = '#7dd3fc';
        ctx.font = '900 20px ui-monospace, monospace';
        ctx.fillText(r.podiumOdd !== null ? r.podiumOdd.toFixed(2) : '—', 740, ry + 38);

        // Clean Shoot Odd Pill
        roundRect(ctx, 846, ry + 11, 128, 40, 12);
        ctx.fillStyle = 'rgba(244,114,182,0.18)';
        ctx.fill();
        ctx.fillStyle = '#f9a8d4';
        ctx.font = '900 20px ui-monospace, monospace';
        ctx.fillText(r.cleanShootOdd.toFixed(2), 910, ry + 38);
    });

    ctx.textAlign = 'center';
    ctx.fillStyle = 'rgba(148,163,184,0.55)';
    ctx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillText('BIATHLONPRO  •  PARIONS BIATHLON IA (100% FUN ENTRE POTES)', W / 2, H - 56);

    const link = document.createElement('a');
    link.download = `parions_biathlon_${location.toLowerCase().replace(/\s+/g, '_')}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}

export const BettingOdds = () => {
    const navigate = useNavigate();
    const competitors = useLiveQuery(() => db.competitors.toArray());
    const allEvents = useLiveQuery(() => db.events.toArray());
    const allRaces = useLiveQuery(() => db.races.toArray());

    const [selectedLoc, setSelectedLoc] = useState<string>('');
    const [discipline, setDiscipline] = useState<'sprint' | 'short_sprint' | 'pursuit' | 'individual' | 'short_individual'>('sprint');
    const [selectedIds, setSelectedIds] = useState<number[] | null>(null);
    const [copied, setCopied] = useState(false);

    const cachedAi = useMemo(() => {
        if (!competitors || !allEvents || !allRaces) return null;
        return getCachedAiAnalysis(competitors, allEvents, allRaces);
    }, [competitors, allEvents, allRaces]);

    const analysis = cachedAi?.analysis ?? null;
    const enrichedRaces = cachedAi?.enrichedRaces ?? [];

    const locations = useMemo(() => {
        const list = analysis?.availableLocations || [];
        return list.length > 0 ? list : ['Feucherolles', 'Meribel', 'Le Home'];
    }, [analysis]);

    const effectiveLoc = selectedLoc || locations[0] || 'Feucherolles';
    const locIsMeribel = isMeribelLocation(effectiveLoc);
    const allowedDiscs = getAvailableDisciplinesForLocation(effectiveLoc);
    const effectiveDiscipline = allowedDiscs.includes(discipline)
        ? discipline
        : discipline === 'individual' && locIsMeribel
            ? 'short_individual'
            : 'sprint';
    const standingOnly = isStandingOnlyEvent({ location: effectiveLoc, type: effectiveDiscipline });
    const visibleDisciplines = DISCIPLINES.filter(d => allowedDiscs.includes(d.id));

    const allRoster = useMemo(() => {
        if (!analysis) return [];
        return [...analysis.allProfiles].sort((a, b) =>
            locIsMeribel
                ? (b.meribelIndex ?? -1) - (a.meribelIndex ?? -1) || b.formScore - a.formScore
                : b.formScore - a.formScore || b.totalRaces - a.totalRaces
        );
    }, [analysis, locIsMeribel]);

    const defaultIds = useMemo(() => {
        if (!analysis) return [];
        if (locIsMeribel && analysis.meribelRanking.length >= 2) {
            return analysis.meribelRanking.slice(0, 8).map(p => p.id);
        }
        const base = analysis.inFormRanking.length > 0 ? analysis.inFormRanking : analysis.allProfiles;
        return base.slice(0, 8).map(p => p.id);
    }, [analysis, locIsMeribel]);

    const activeIds = selectedIds ?? defaultIds;

    const oddsRows = useMemo<OddsRow[]>(() => {
        if (!analysis || activeIds.length === 0) return [];
        const preds = predictRaceOutcome(analysis.allProfiles, enrichedRaces, effectiveLoc, effectiveDiscipline, activeIds);
        const profileMap = new Map(analysis.allProfiles.map(p => [p.id, p]));
        const hasRealPodiumMarket = preds.length >= 4;

        return preds.map(p => {
            const prof = profileMap.get(p.competitorId);
            return {
                id: p.competitorId,
                firstName: p.firstName,
                winProb: p.winProb,
                podiumProb: p.podiumProb,
                cleanShootProb: p.cleanShootProb,
                winOdd: probToOdd(p.winProb, 1.07, 1.12, 50),
                podiumOdd: hasRealPodiumMarket ? probToOdd(p.podiumProb, 1.05, 1.08, 25) : null,
                cleanShootOdd: probToOdd(p.cleanShootProb, 1.04, 1.30, 60),
                shootingAcc: p.predictedShootingAcc,
                proneAcc: p.predictedProneAcc,
                standAcc: p.predictedStandAcc,
                predictedSkiMs: p.predictedSkiMs,
                predictedTimeMs: p.predictedTotalMs || null,
                predictedErrors: p.predictedErrors,
                h2hWinRate: p.h2hWinRate,
                confidence: p.confidence,
                formScore: prof?.formScore ?? 50,
                trend: prof?.trendStatus || 'stable',
            };
        });
    }, [analysis, enrichedRaces, effectiveLoc, effectiveDiscipline, activeIds]);

    const bestShooter = useMemo(
        () => [...oddsRows].sort((a, b) => b.shootingAcc - a.shootingAcc || b.cleanShootProb - a.cleanShootProb)[0] || null,
        [oddsRows]
    );
    const bestSkier = useMemo(
        () => [...oddsRows].sort((a, b) => a.predictedSkiMs - b.predictedSkiMs)[0] || null,
        [oddsRows]
    );
    const valueBet = useMemo(() => {
        if (oddsRows.length < 3) return null;
        const fastestSki = Math.min(...oddsRows.map(r => r.predictedSkiMs));
        const sleepers = oddsRows.filter((r, i) => i >= 2 && r.winProb >= 4.0 && r.winOdd >= 4.0);
        if (sleepers.length === 0) return oddsRows[2] || null;
        // High-upside outsider: fast ski ceiling + solid form + shooting upside relative to odd
        return [...sleepers].sort((a, b) => {
            const score = (r: OddsRow) => {
                const skiGapPct = (r.predictedSkiMs - fastestSki) / Math.max(1, fastestSki);
                const skiCeiling = Math.max(0, 100 - skiGapPct * 400);
                return skiCeiling * 0.45 + r.formScore * 0.35 + r.cleanShootProb * 0.8 + r.winProb * 0.6;
            };
            return score(b) - score(a);
        })[0];
    }, [oddsRows]);

    const toggleAthlete = (id: number) => {
        const cur = new Set(activeIds);
        if (cur.has(id)) cur.delete(id);
        else cur.add(id);
        setSelectedIds(Array.from(cur));
    };

    const discLabel = DISCIPLINES.find(d => d.id === effectiveDiscipline)?.label || effectiveDiscipline;

    const handleCopyWhatsApp = async () => {
        if (oddsRows.length === 0) return;
        const lines = [
            `🎰 *PARIONS BIATHLON — COTES IA*`,
            `📍 ${effectiveLoc} · ${discLabel}`,
            ``,
            ...oddsRows.map((r, i) =>
                `${i === 0 ? '🥇' : i === 1 ? '🥈' : i === 2 ? '🥉' : `${i + 1}.`} *${r.firstName}* — Victoire : *${r.winOdd.toFixed(2)}* (${r.winProb.toFixed(0)}%)${r.podiumOdd !== null ? ` | Podium : ${r.podiumOdd.toFixed(2)}` : ''} | Sans-faute : ${r.cleanShootOdd.toFixed(2)} | Est. ${formatMs(r.predictedTimeMs)}`
            ),
            ``,
            bestShooter ? `🎯 Favori Tir : *${bestShooter.firstName}* (${bestShooter.shootingAcc.toFixed(0)}% · SF ${bestShooter.cleanShootOdd.toFixed(2)})` : '',
            bestSkier ? `⚡ Favori Ski : *${bestSkier.firstName}* (Ski ${formatMs(bestSkier.predictedSkiMs)})` : '',
            valueBet ? `🔥 Coup à tenter : *${valueBet.firstName}* (cote ${valueBet.winOdd.toFixed(2)})` : '',
        ].filter(Boolean);

        try {
            await navigator.clipboard.writeText(lines.join('\n'));
            setCopied(true);
            toast.success('Feuille de cotes copiée pour WhatsApp !');
            setTimeout(() => setCopied(false), 2000);
        } catch {
            toast.error('Impossible de copier');
        }
    };

    if (!analysis) return null;

    return (
        <div className="space-y-8 pb-12">
            {/* HERO */}
            <section className="relative overflow-hidden rounded-3xl border border-emerald-500/30 bg-gradient-to-br from-slate-950 via-emerald-950/35 to-slate-900 p-6 sm:p-8 shadow-2xl">
                <div className="pointer-events-none absolute -top-24 -right-24 w-72 h-72 rounded-full bg-emerald-500/20 blur-3xl" />
                <div className="relative flex flex-col lg:flex-row lg:items-center justify-between gap-5">
                    <div>
                        <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-500/15 border border-emerald-400/35 text-emerald-300 text-xs font-black uppercase tracking-wider mb-3">
                            <Ticket className="w-3.5 h-3.5" />
                            <span>Bookmaker IA d&apos;Avant-Course</span>
                        </div>
                        <h1 className="text-3xl sm:text-4xl font-black bg-clip-text text-transparent bg-gradient-to-r from-emerald-300 via-white to-yellow-300">
                            Parions Biathlon — Cotes IA
                        </h1>
                        <p className="text-slate-400 text-sm sm:text-base mt-1.5 max-w-2xl">
                            Sélectionne le lieu, la discipline et les potes présents au départ pour générer instantanément les cotes de victoire, podium et sans-faute à balancer sur WhatsApp !
                        </p>
                    </div>

                    {oddsRows.length > 0 && (
                        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                            <button
                                type="button"
                                onClick={() => {
                                    downloadOddsPosterPng(effectiveLoc, discLabel, oddsRows, bestShooter, bestSkier, valueBet);
                                    toast.success('Feuille de cotes PNG téléchargée !');
                                }}
                                className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-emerald-500 to-teal-400 hover:from-emerald-400 hover:to-teal-300 text-slate-950 font-black text-xs shadow-lg shadow-emerald-500/25 inline-flex items-center gap-2 cursor-pointer"
                            >
                                <Download className="w-4 h-4" />
                                <span>Affiche Cotes PNG</span>
                            </button>
                            <button
                                type="button"
                                onClick={handleCopyWhatsApp}
                                className="px-4 py-2.5 rounded-xl bg-white/10 hover:bg-white/15 border border-white/15 text-white font-bold text-xs inline-flex items-center gap-2 cursor-pointer"
                            >
                                {copied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-emerald-300" />}
                                <span>{copied ? 'Copié !' : 'Copier WhatsApp'}</span>
                            </button>
                        </div>
                    )}
                </div>
            </section>

            {/* SETUP CONTROLS: LOCATION, DISCIPLINE & STARTLIST */}
            <div className="glass-panel rounded-3xl p-5 sm:p-6 border border-white/10 space-y-5">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                    <div className="space-y-2">
                        <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <MapPin className="w-3.5 h-3.5 text-emerald-400" />
                            <span>Site de la Course</span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {locations.map(loc => (
                                <button
                                    key={loc}
                                    type="button"
                                    onClick={() => setSelectedLoc(loc)}
                                    className={clsx(
                                        'px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                        effectiveLoc === loc
                                            ? 'bg-emerald-500 text-slate-950 border-emerald-300 font-black'
                                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    {loc}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="space-y-2">
                        <label className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <Sparkles className="w-3.5 h-3.5 text-yellow-400" />
                            <span>Discipline</span>
                        </label>
                        <div className="flex flex-wrap gap-2">
                            {visibleDisciplines.map(d => (
                                <button
                                    key={d.id}
                                    type="button"
                                    onClick={() => setDiscipline(d.id)}
                                    className={clsx(
                                        'px-3.5 py-2 rounded-xl text-xs font-bold border transition-all cursor-pointer',
                                        effectiveDiscipline === d.id
                                            ? 'bg-yellow-400 text-slate-950 border-yellow-300 font-black'
                                            : 'bg-white/5 text-slate-300 border-white/10 hover:bg-white/10'
                                    )}
                                >
                                    {d.label}
                                </button>
                            ))}
                        </div>
                        {locIsMeribel && (
                            <div className="text-[11px] font-bold text-cyan-300">
                                🏔️ Modèle exclusif Méribel (multi-saisons ·{' '}
                                {effectiveDiscipline === 'short_individual'
                                    ? 'Individuel Court C-D-C-D · +15s/faute · Petit tour'
                                    : effectiveDiscipline === 'short_sprint'
                                        ? 'Sprint Court C-D · Tours de pénalité · Petit tour'
                                        : 'Grand tour · 100% Tir Debout'}
                                )
                            </div>
                        )}
                    </div>
                </div>

                <div className="space-y-2.5 pt-3 border-t border-white/10">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="text-xs font-black uppercase tracking-wider text-slate-400 flex items-center gap-1.5">
                            <Users className="w-3.5 h-3.5 text-cyan-400" />
                            <span>Participants au départ ({activeIds.length})</span>
                        </span>
                        <div className="flex items-center gap-2 text-xs">
                            <button
                                type="button"
                                onClick={() => setSelectedIds(defaultIds)}
                                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 font-bold cursor-pointer"
                            >
                                Top 8 actifs
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedIds(allRoster.map(p => p.id))}
                                className="px-2.5 py-1 rounded-lg bg-white/5 hover:bg-white/10 text-slate-300 font-bold cursor-pointer"
                            >
                                Tous ({allRoster.length})
                            </button>
                            <button
                                type="button"
                                onClick={() => setSelectedIds([])}
                                className="px-2.5 py-1 rounded-lg bg-rose-500/10 hover:bg-rose-500/20 text-rose-300 font-bold cursor-pointer"
                            >
                                Vider
                            </button>
                        </div>
                    </div>

                    <div className="flex flex-wrap gap-2">
                        {allRoster.map(p => {
                            const selected = activeIds.includes(p.id);
                            return (
                                <button
                                    key={p.id}
                                    type="button"
                                    onClick={() => toggleAthlete(p.id)}
                                    className={clsx(
                                        'px-3 py-1.5 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 transition-all cursor-pointer',
                                        selected
                                            ? 'bg-cyan-500/20 border-cyan-400/50 text-white'
                                            : 'bg-white/[0.03] border-white/10 text-slate-400 hover:bg-white/10 hover:text-white'
                                    )}
                                >
                                    {selected && <CheckCircle2 className="w-3.5 h-3.5 text-cyan-300" />}
                                    <span>{getFirstName(p.name)}</span>
                                </button>
                            );
                        })}
                    </div>
                </div>
            </div>

            {/* SPECIAL BETS HIGHLIGHTS */}
            {oddsRows.length > 0 && (
                <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                    <div
                        onClick={() => bestShooter && navigate(`/competitors/${bestShooter.id}`)}
                        className="glass-panel rounded-2xl p-5 border border-emerald-500/30 bg-emerald-500/[0.06] cursor-pointer hover:bg-emerald-500/[0.1] transition-colors"
                    >
                        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-emerald-300">
                            <Target className="w-4 h-4" />
                            <span>Favori Meilleur Tireur</span>
                        </div>
                        <div className="text-2xl font-black text-white mt-2">{bestShooter?.firstName}</div>
                        <div className="text-xs font-mono text-emerald-200 mt-1">
                            Tir site : {bestShooter?.shootingAcc.toFixed(1)}% ({standingOnly ? `100% Debout` : `C ${bestShooter?.proneAcc.toFixed(0)}% / D ${bestShooter?.standAcc.toFixed(0)}%`}) · SF {bestShooter?.cleanShootOdd.toFixed(2)}
                        </div>
                    </div>

                    <div
                        onClick={() => bestSkier && navigate(`/competitors/${bestSkier.id}`)}
                        className="glass-panel rounded-2xl p-5 border border-cyan-500/30 bg-cyan-500/[0.06] cursor-pointer hover:bg-cyan-500/[0.1] transition-colors"
                    >
                        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-cyan-300">
                            <Zap className="w-4 h-4" />
                            <span>Favori Temps de Ski</span>
                        </div>
                        <div className="text-2xl font-black text-white mt-2">{bestSkier?.firstName}</div>
                        <div className="text-xs font-mono text-cyan-200 mt-1">
                            Ski est. : {formatMs(bestSkier?.predictedSkiMs)} · Chrono total est. {formatMs(bestSkier?.predictedTimeMs)}
                        </div>
                    </div>

                    <div
                        onClick={() => valueBet && navigate(`/competitors/${valueBet.id}`)}
                        className="glass-panel rounded-2xl p-5 border border-amber-500/30 bg-amber-500/[0.06] cursor-pointer hover:bg-amber-500/[0.1] transition-colors"
                    >
                        <div className="flex items-center gap-2 text-xs font-black uppercase tracking-wider text-amber-300">
                            <Flame className="w-4 h-4" />
                            <span>Outsider / Coup à Tenter</span>
                        </div>
                        <div className="text-2xl font-black text-white mt-2">{valueBet?.firstName || '-'}</div>
                        <div className="text-xs font-mono text-amber-200 mt-1">
                            {valueBet
                                ? `Cote Victoire ${valueBet.winOdd.toFixed(2)}${valueBet.podiumOdd !== null ? ` · Podium ${valueBet.podiumOdd.toFixed(2)}` : ''} · Ski ${formatMs(valueBet.predictedSkiMs)}`
                                : 'Sélectionnez ≥ 3 coureurs'}
                        </div>
                    </div>
                </div>
            )}

            {/* ODDS BOARD TABLE */}
            <div className="glass-panel rounded-3xl border border-white/10 border-t-4 border-t-emerald-400 overflow-hidden bg-slate-900/60">
                <div className="p-5 sm:p-6 border-b border-white/10 flex flex-wrap items-center justify-between gap-2">
                    <h2 className="text-xl font-black text-white flex items-center gap-2">
                        <Trophy className="w-5 h-5 text-yellow-400" />
                        <span>Tableau Officiel des Cotes — {effectiveLoc} ({discLabel})</span>
                    </h2>
                    <span className="text-xs text-slate-400 font-mono">
                        Plus la cote est basse, plus le coureur est favori
                    </span>
                </div>

                {oddsRows.length === 0 ? (
                    <div className="p-10 text-center text-slate-500 italic">
                        Coche au moins un participant ci-dessus pour calculer les cotes IA.
                    </div>
                ) : (
                    <div className="overflow-x-auto">
                        <table className="w-full text-left border-collapse text-sm">
                            <thead className="bg-white/5 border-b border-white/10 text-xs uppercase text-slate-400 tracking-wider">
                                <tr>
                                    <th className="p-4 w-14 text-center">#</th>
                                    <th className="p-4">Biathlète</th>
                                    <th className="p-4 text-center">Proba Victoire</th>
                                    <th className="p-4 text-center">Cote Victoire</th>
                                    <th className="p-4 text-center">Cote Podium</th>
                                    <th className="p-4 text-center">Cote Sans-Faute</th>
                                    <th className="hidden md:table-cell p-4 text-right">Chrono Estimé</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-white/5">
                                {oddsRows.map((r, idx) => (
                                    <tr
                                        key={r.id}
                                        onClick={() => navigate(`/competitors/${r.id}`)}
                                        className="hover:bg-white/[0.06] cursor-pointer transition-colors"
                                    >
                                        <td className="p-4 text-center font-mono font-black text-slate-400">
                                            {idx === 0 ? '🥇' : idx === 1 ? '🥈' : idx === 2 ? '🥉' : idx + 1}
                                        </td>
                                        <td className="p-4">
                                            <div className="flex items-center gap-2">
                                                <span className="font-black text-white text-base">{r.firstName}</span>
                                                <span className={clsx(
                                                    'text-[10px] px-1.5 py-0.5 rounded-md font-bold border',
                                                    r.confidence === 'Élevée'
                                                        ? 'bg-emerald-500/10 text-emerald-300 border-emerald-500/30'
                                                        : r.confidence === 'Moyenne'
                                                            ? 'bg-amber-500/10 text-amber-300 border-amber-500/30'
                                                            : 'bg-slate-500/10 text-slate-400 border-slate-500/25'
                                                )}>
                                                    {r.confidence}
                                                </span>
                                            </div>
                                            <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                                                Ski {formatMs(r.predictedSkiMs)} · {standingOnly ? `Tir Debout ${r.standAcc.toFixed(0)}%` : `Tir C${r.proneAcc.toFixed(0)}%/D${r.standAcc.toFixed(0)}%`} ({r.predictedErrors} f.)
                                                {r.h2hWinRate !== null ? ` · H2H ${r.h2hWinRate}%` : ''}
                                            </div>
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="inline-flex flex-col items-center min-w-[76px]">
                                                <span className="font-mono font-black text-white">{r.winProb.toFixed(1)}%</span>
                                                <div className="w-16 h-1.5 rounded-full bg-slate-800 overflow-hidden mt-1">
                                                    <div
                                                        className="h-full rounded-full bg-gradient-to-r from-emerald-400 to-yellow-400"
                                                        style={{ width: `${Math.min(100, r.winProb)}%` }}
                                                    />
                                                </div>
                                            </div>
                                        </td>
                                        <td className="p-4 text-center">
                                            <span className={clsx(
                                                'inline-block min-w-[72px] px-3 py-1.5 rounded-xl font-mono font-black text-base shadow-sm',
                                                idx === 0
                                                    ? 'bg-yellow-400 text-slate-950'
                                                    : 'bg-emerald-500 text-slate-950'
                                            )}>
                                                {r.winOdd.toFixed(2)}
                                            </span>
                                        </td>
                                        <td className="p-4 text-center">
                                            {r.podiumOdd !== null ? (
                                                <span className="inline-block min-w-[66px] px-2.5 py-1.5 rounded-xl bg-cyan-500/15 border border-cyan-400/35 text-cyan-200 font-mono font-black text-sm">
                                                    {r.podiumOdd.toFixed(2)}
                                                </span>
                                            ) : (
                                                <span
                                                    title="≥ 4 partants requis pour une cote Podium"
                                                    className="inline-block min-w-[66px] px-2.5 py-1.5 rounded-xl bg-white/5 border border-white/10 text-slate-500 font-mono font-bold text-xs"
                                                >
                                                    —
                                                </span>
                                            )}
                                        </td>
                                        <td className="p-4 text-center">
                                            <div className="inline-flex flex-col items-center">
                                                <span className="inline-block min-w-[66px] px-2.5 py-1.5 rounded-xl bg-fuchsia-500/15 border border-fuchsia-400/35 text-fuchsia-200 font-mono font-black text-sm">
                                                    {r.cleanShootOdd.toFixed(2)}
                                                </span>
                                                <span className="text-[10px] font-mono text-fuchsia-300/70 mt-0.5">
                                                    {r.cleanShootProb.toFixed(1)}%
                                                </span>
                                            </div>
                                        </td>
                                        <td className="hidden md:table-cell p-4 text-right font-mono font-bold text-slate-300">
                                            {formatMs(r.predictedTimeMs)}
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                )}
            </div>
        </div>
    );
};
