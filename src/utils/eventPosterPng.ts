import type { BiathlonEvent, Competitor, Race } from '../db/db';
import { getFirstName } from './formatName';

export interface EventPosterRow {
    race: Race;
    competitor?: Competitor;
    rank: number;
    points: number;
    gapMs: number;
    errors: number;
    hits: number;
    totalShots: number;
    accuracy: number;
    bestPersonalLap?: { num: number; time: number } | number | null;
    skiTime: number | null;
}

export interface EventPosterData {
    event: BiathlonEvent;
    detailedRows: EventPosterRow[];
    fastestLap: { time: number; competitorId: number; lapNum: number } | null;
    fastestSki: { time: number; competitorId: number } | null;
    bestShooters: EventPosterRow[];
    yellowIds: Set<number>;
    violetIds?: Set<number>;
    redIds: Set<number>;
    compNameMap: Map<number, string>;
}

const DISCIPLINE_LABELS: Record<string, string> = {
    sprint: 'SPRINT',
    pursuit: 'POURSUITE',
    individual: 'INDIVIDUEL',
    relay: 'RELAIS',
};

function fmtTime(ms: number | null | undefined): string {
    if (!ms || !isFinite(ms) || ms <= 0) return '-';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

function fmtGap(ms: number): string {
    if (ms <= 0) return 'VAINQUEUR';
    return `+${(ms / 1000).toFixed(1)}s`;
}

function drawRoundedRect(
    ctx: CanvasRenderingContext2D,
    x: number,
    y: number,
    w: number,
    h: number,
    r: number
) {
    const radius = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + radius, y);
    ctx.arcTo(x + w, y, x + w, y + h, radius);
    ctx.arcTo(x + w, y + h, x, y + h, radius);
    ctx.arcTo(x, y + h, x, y, radius);
    ctx.arcTo(x, y, x + w, y, radius);
    ctx.closePath();
}

function fitText(ctx: CanvasRenderingContext2D, text: string, maxWidth: number): string {
    if (ctx.measureText(text).width <= maxWidth) return text;
    let out = text;
    while (out.length > 1 && ctx.measureText(out + '…').width > maxWidth) {
        out = out.slice(0, -1);
    }
    return out + '…';
}

export function downloadEventPosterPng(data: EventPosterData): void {
    const { event, detailedRows, fastestLap, fastestSki, bestShooters, yellowIds, violetIds = new Set<number>(), redIds, compNameMap } = data;
    const W = 1080;
    const H = 1350;

    const canvas = document.createElement('canvas');
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // 1. Alpine dark gradient background
    const bgGrad = ctx.createLinearGradient(0, 0, W, H);
    bgGrad.addColorStop(0, '#050b18');
    bgGrad.addColorStop(0.5, '#0b1426');
    bgGrad.addColorStop(1, '#060c1a');
    ctx.fillStyle = bgGrad;
    ctx.fillRect(0, 0, W, H);

    // Subtle radial spotlights
    const cyanGlow = ctx.createRadialGradient(180, 140, 20, 180, 140, 480);
    cyanGlow.addColorStop(0, 'rgba(6, 182, 212, 0.22)');
    cyanGlow.addColorStop(1, 'rgba(6, 182, 212, 0)');
    ctx.fillStyle = cyanGlow;
    ctx.fillRect(0, 0, W, H);

    const goldGlow = ctx.createRadialGradient(900, 220, 20, 900, 220, 460);
    goldGlow.addColorStop(0, 'rgba(245, 158, 11, 0.18)');
    goldGlow.addColorStop(1, 'rgba(245, 158, 11, 0)');
    ctx.fillStyle = goldGlow;
    ctx.fillRect(0, 0, W, H);

    // Subtle diagonal decorative lines
    ctx.save();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.03)';
    ctx.lineWidth = 2;
    for (let i = -H; i < W + H; i += 90) {
        ctx.beginPath();
        ctx.moveTo(i, 0);
        ctx.lineTo(i + H * 0.4, H);
        ctx.stroke();
    }
    ctx.restore();

    // Outer frame border
    drawRoundedRect(ctx, 28, 28, W - 56, H - 56, 36);
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.1)';
    ctx.lineWidth = 2;
    ctx.stroke();

    // Top accent bar
    const accentGrad = ctx.createLinearGradient(60, 0, W - 60, 0);
    accentGrad.addColorStop(0, '#06b6d4');
    accentGrad.addColorStop(0.5, '#3b82f6');
    accentGrad.addColorStop(1, '#f59e0b');
    drawRoundedRect(ctx, 64, 52, W - 128, 6, 3);
    ctx.fillStyle = accentGrad;
    ctx.fill();

    // 2. Header
    const discipline = DISCIPLINE_LABELS[event.type || 'sprint'] || (event.type || 'SPRINT').toUpperCase();
    const dateStr = new Date(event.date).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });
    const locationStr = (event.location || 'Feucherolles').toUpperCase();

    // Brand + Badge row
    ctx.font = '800 20px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText('BIATHLON PRO  •  RÉSULTATS OFFICIELS', 68, 102);

    // Discipline pill on right
    const badgeText = `${discipline}  •  NIV. ${event.level}`;
    ctx.font = '800 18px system-ui, -apple-system, Segoe UI, sans-serif';
    const badgeW = ctx.measureText(badgeText).width + 38;
    drawRoundedRect(ctx, W - 68 - badgeW, 74, badgeW, 38, 19);
    ctx.fillStyle = 'rgba(59, 130, 246, 0.22)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(96, 165, 250, 0.5)';
    ctx.lineWidth = 1.5;
    ctx.stroke();
    ctx.fillStyle = '#bfdbfe';
    ctx.fillText(badgeText, W - 68 - badgeW + 19, 99);

    // Event Title
    ctx.font = '900 54px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#ffffff';
    ctx.fillText(fitText(ctx, event.name, W - 136), 68, 168);

    // Location & Date subtitle
    ctx.font = '600 24px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText(`📍 ${locationStr}   •   📅 ${dateStr.toUpperCase()}   •   ${detailedRows.length} PARTANTS`, 68, 212);

    // 3. Podium Section (Top 3)
    const podiumTop = 250;
    const podiumCols = [
        { row: detailedRows[1], x: 68, y: podiumTop + 26, w: 300, h: 255, medal: '🥈', label: '2E PLACE', border: '#94a3b8', bg1: 'rgba(148,163,184,0.16)', bg2: 'rgba(30,41,59,0.75)', accent: '#e2e8f0' },
        { row: detailedRows[0], x: 386, y: podiumTop, w: 308, h: 281, medal: '🥇', label: 'VAINQUEUR', border: '#facc15', bg1: 'rgba(250,204,21,0.22)', bg2: 'rgba(30,41,59,0.85)', accent: '#fde047' },
        { row: detailedRows[2], x: 712, y: podiumTop + 36, w: 300, h: 245, medal: '🥉', label: '3E PLACE', border: '#fb923c', bg1: 'rgba(251,146,60,0.16)', bg2: 'rgba(30,41,59,0.75)', accent: '#fdba74' },
    ];

    for (const card of podiumCols) {
        if (!card.row) continue;
        const r = card.row;
        const name = getFirstName(r.competitor?.name || compNameMap.get(r.race.competitorId)) || 'Inconnu';
        const isYellow = yellowIds.has(r.race.competitorId);
        const isViolet = !isYellow && violetIds.has(r.race.competitorId);
        const isRed = !isYellow && !isViolet && redIds.has(r.race.competitorId);

        const cardGrad = ctx.createLinearGradient(card.x, card.y, card.x, card.y + card.h);
        cardGrad.addColorStop(0, card.bg1);
        cardGrad.addColorStop(1, card.bg2);

        drawRoundedRect(ctx, card.x, card.y, card.w, card.h, 24);
        ctx.fillStyle = cardGrad;
        ctx.fill();
        ctx.strokeStyle = card.border;
        ctx.lineWidth = r.rank === 1 ? 3 : 2;
        ctx.stroke();

        // Medal + Rank label
        ctx.textAlign = 'center';
        const cx = card.x + card.w / 2;
        ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillStyle = card.accent;
        ctx.fillText(`${card.medal}  ${card.label}`, cx, card.y + 38);

        // Athlete first name
        ctx.font = r.rank === 1 ? '900 38px system-ui, -apple-system, Segoe UI, sans-serif' : '900 32px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillStyle = isYellow ? '#facc15' : isViolet ? '#a78bfa' : isRed ? '#f87171' : '#ffffff';
        ctx.fillText(fitText(ctx, name, card.w - 30), cx, card.y + (r.rank === 1 ? 100 : 92));

        // Time
        ctx.font = '800 34px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = r.rank === 1 ? '#34d399' : '#f8fafc';
        ctx.fillText(fmtTime(r.race.totalTime), cx, card.y + (r.rank === 1 ? 152 : 140));

        // Gap
        ctx.font = '700 20px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = r.rank === 1 ? '#fde047' : '#94a3b8';
        ctx.fillText(fmtGap(r.gapMs), cx, card.y + (r.rank === 1 ? 186 : 172));

        // Bottom pills: Shooting + Points
        const pillY = card.y + card.h - 52;
        const shotText = `🎯 ${r.hits}/${r.totalShots}`;
        const ptsText = `+${r.points} pts`;

        drawRoundedRect(ctx, card.x + 18, pillY, card.w / 2 - 24, 36, 12);
        ctx.fillStyle = r.errors === 0 ? 'rgba(16,185,129,0.22)' : 'rgba(255,255,255,0.08)';
        ctx.fill();
        ctx.font = '800 18px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = r.errors === 0 ? '#34d399' : '#e2e8f0';
        ctx.fillText(shotText, card.x + 18 + (card.w / 2 - 24) / 2, pillY + 24);

        drawRoundedRect(ctx, card.x + card.w / 2 + 6, pillY, card.w / 2 - 24, 36, 12);
        ctx.fillStyle = 'rgba(250,204,21,0.16)';
        ctx.fill();
        ctx.fillStyle = '#fde047';
        ctx.fillText(ptsText, card.x + card.w / 2 + 6 + (card.w / 2 - 24) / 2, pillY + 24);

        ctx.textAlign = 'left';
    }

    // 4. Three Highlight Cards
    const hlY = 562;
    const hlW = 300;
    const hlH = 132;
    const hlGap = 22;

    const bestShooterNames = bestShooters
        .slice(0, 3)
        .map(bs => getFirstName(bs.competitor?.name || compNameMap.get(bs.race.competitorId)))
        .join(', ');

    const highlights = [
        {
            title: '⚡ TOUR LE PLUS RAPIDE',
            value: fastestLap ? fmtTime(fastestLap.time) : '-',
            sub: fastestLap
                ? `${getFirstName(compNameMap.get(fastestLap.competitorId))}  •  Tour ${fastestLap.lapNum}`
                : 'Non disponible',
            color: '#22d3ee',
            bg: 'rgba(6, 182, 212, 0.12)',
            border: 'rgba(34, 211, 238, 0.35)',
        },
        {
            title: '🎯 MEILLEUR TIREUR',
            value: bestShooters[0] ? `${bestShooters[0].hits}/${bestShooters[0].totalShots} (${bestShooters[0].accuracy.toFixed(0)}%)` : '-',
            sub: bestShooterNames || '-',
            color: '#34d399',
            bg: 'rgba(16, 185, 129, 0.12)',
            border: 'rgba(52, 211, 153, 0.35)',
        },
        {
            title: '🎿 MEILLEUR TEMPS SKI',
            value: fastestSki ? fmtTime(fastestSki.time) : '-',
            sub: fastestSki
                ? `${getFirstName(compNameMap.get(fastestSki.competitorId))}  •  Hors tir`
                : 'Non disponible',
            color: '#c084fc',
            bg: 'rgba(168, 85, 247, 0.12)',
            border: 'rgba(192, 132, 252, 0.35)',
        },
    ];

    highlights.forEach((hl, i) => {
        const x = 68 + i * (hlW + hlGap);
        drawRoundedRect(ctx, x, hlY, hlW, hlH, 20);
        ctx.fillStyle = hl.bg;
        ctx.fill();
        ctx.strokeStyle = hl.border;
        ctx.lineWidth = 1.5;
        ctx.stroke();

        ctx.font = '800 16px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillStyle = hl.color;
        ctx.fillText(hl.title, x + 20, hlY + 34);

        ctx.font = '900 32px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(fitText(ctx, hl.value, hlW - 40), x + 20, hlY + 80);

        ctx.font = '700 18px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillStyle = '#cbd5e1';
        ctx.fillText(fitText(ctx, hl.sub, hlW - 40), x + 20, hlY + 112);
    });

    // 5. Full Standings Box (Ranks 1 to 10 or 4 to 10 depending on count)
    const tableY = 724;
    const tableW = W - 136;
    const tableH = 516;
    drawRoundedRect(ctx, 68, tableY, tableW, tableH, 24);
    ctx.fillStyle = 'rgba(15, 23, 42, 0.78)';
    ctx.fill();
    ctx.strokeStyle = 'rgba(255, 255, 255, 0.09)';
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Table Header
    ctx.font = '800 17px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#94a3b8';
    ctx.fillText('CLASSEMENT COMPLET', 96, tableY + 40);
    ctx.textAlign = 'right';
    ctx.fillText('TIR', 610, tableY + 40);
    ctx.fillText('TEMPS', 780, tableY + 40);
    ctx.fillText('ÉCART', 895, tableY + 40);
    ctx.fillText('PTS', W - 96, tableY + 40);
    ctx.textAlign = 'left';

    ctx.strokeStyle = 'rgba(255, 255, 255, 0.08)';
    ctx.beginPath();
    ctx.moveTo(92, tableY + 56);
    ctx.lineTo(W - 92, tableY + 56);
    ctx.stroke();

    const maxRows = 9;
    const rowsToShow = detailedRows.slice(0, maxRows);
    const rowHeight = 46;

    rowsToShow.forEach((r, idx) => {
        const ry = tableY + 72 + idx * rowHeight;
        const name = getFirstName(r.competitor?.name || compNameMap.get(r.race.competitorId)) || 'Inconnu';
        const isYellow = yellowIds.has(r.race.competitorId);
        const isViolet = !isYellow && violetIds.has(r.race.competitorId);
        const isRed = !isYellow && !isViolet && redIds.has(r.race.competitorId);

        if (idx % 2 === 0) {
            drawRoundedRect(ctx, 84, ry - 4, tableW - 32, rowHeight - 4, 10);
            ctx.fillStyle = 'rgba(255, 255, 255, 0.035)';
            ctx.fill();
        }

        // Rank badge
        ctx.font = '900 20px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = r.rank === 1 ? '#facc15' : r.rank === 2 ? '#cbd5e1' : r.rank === 3 ? '#fb923c' : '#64748b';
        ctx.fillText(`#${r.rank}`, 102, ry + 26);

        // Name (+ bib marker)
        ctx.font = '800 22px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillStyle = isYellow ? '#facc15' : isViolet ? '#a78bfa' : isRed ? '#f87171' : '#ffffff';
        const bibSuffix =
            (yellowIds.has(r.race.competitorId) ? ' 🟡' : '') +
            (violetIds.has(r.race.competitorId) ? ' 🟣' : '') +
            (redIds.has(r.race.competitorId) ? ' 🔴' : '');
        ctx.fillText(fitText(ctx, name + bibSuffix, 340), 165, ry + 26);

        // Shooting
        ctx.textAlign = 'right';
        ctx.font = '700 19px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = r.errors === 0 ? '#34d399' : r.errors <= 2 ? '#e2e8f0' : '#fca5a5';
        ctx.fillText(`${r.hits}/${r.totalShots}`, 610, ry + 26);

        // Time
        ctx.font = '800 20px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = '#ffffff';
        ctx.fillText(fmtTime(r.race.totalTime), 780, ry + 26);

        // Gap
        ctx.font = '700 18px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = r.rank === 1 ? '#34d399' : '#94a3b8';
        ctx.fillText(r.rank === 1 ? '—' : `+${(r.gapMs / 1000).toFixed(1)}s`, 895, ry + 26);

        // Points
        ctx.font = '800 19px ui-monospace, SFMono-Regular, Menlo, monospace';
        ctx.fillStyle = r.points > 0 ? '#fde047' : '#475569';
        ctx.fillText(r.points > 0 ? `+${r.points}` : '0', W - 96, ry + 26);
        ctx.textAlign = 'left';
    });

    if (detailedRows.length > maxRows) {
        ctx.textAlign = 'center';
        ctx.font = '600 16px system-ui, -apple-system, Segoe UI, sans-serif';
        ctx.fillStyle = '#64748b';
        ctx.fillText(`+ ${detailedRows.length - maxRows} autre(s) classé(s) sur Biathlon-Online`, W / 2, tableY + tableH - 14);
        ctx.textAlign = 'left';
    }

    // 6. Footer
    ctx.font = '800 19px system-ui, -apple-system, Segoe UI, sans-serif';
    ctx.fillStyle = '#64748b';
    ctx.fillText('BIATHLON PRO  •  ARCHIVES & RÉSULTATS', 68, H - 56);
    ctx.textAlign = 'right';
    ctx.fillStyle = '#38bdf8';
    ctx.fillText(`thocle03.github.io/Biathlon-Online`, W - 68, H - 56);
    ctx.textAlign = 'left';

    // Trigger download
    const safeSlug = event.name
        .toLowerCase()
        .normalize('NFD')
        .replace(/[\u0300-\u036f]/g, '')
        .replace(/[^a-z0-9]+/g, '_')
        .replace(/^_|_$/g, '');

    const link = document.createElement('a');
    link.download = `affiche_${safeSlug || 'evenement'}.png`;
    link.href = canvas.toDataURL('image/png');
    link.click();
}
