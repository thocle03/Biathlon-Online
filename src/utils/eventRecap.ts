import type { BiathlonEvent } from '../db/db';
import type { EventPosterRow } from './eventPosterPng';
import { getFirstName } from './formatName';

export interface EventRecapResult {
    headline: string;
    subtitle: string;
    paragraphs: string[];
    tags: string[];
    whatsappText: string;
}

interface EventRecapInput {
    event: BiathlonEvent;
    detailedRows: EventPosterRow[];
    fastestLap: { time: number; competitorId: number; lapNum: number } | null;
    fastestSki: { time: number; competitorId: number } | null;
    bestShooters: EventPosterRow[];
    bibLeaders: {
        yellowIds: Set<number>;
        violetIds?: Set<number>;
        redIds: Set<number>;
        isCurrentYear: boolean;
        eventYear: number;
    };
    compNameMap: Map<number, string>;
}

const DISCIPLINE_DISPLAY: Record<string, { label: string; article: string }> = {
    sprint: { label: 'Sprint', article: 'le Sprint' },
    pursuit: { label: 'Poursuite', article: 'la Poursuite' },
    individual: { label: 'Individuel', article: "l'Individuel" },
    relay: { label: 'Relais', article: 'le Relais' },
};

function fmtTime(ms: number | null | undefined): string {
    if (!ms || !isFinite(ms) || ms <= 0) return '-';
    const totalSeconds = Math.floor(ms / 1000);
    const minutes = Math.floor(totalSeconds / 60);
    const seconds = totalSeconds % 60;
    const tenths = Math.floor((ms % 1000) / 100);
    return `${String(minutes).padStart(2, '0')}:${String(seconds).padStart(2, '0')}.${tenths}`;
}

export function generateEventRecap(input: EventRecapInput): EventRecapResult | null {
    const { event, detailedRows, fastestLap, fastestSki, bestShooters, bibLeaders, compNameMap } = input;
    if (!detailedRows || detailedRows.length === 0) return null;

    const winner = detailedRows[0];
    const second = detailedRows[1];
    const third = detailedRows[2];
    const disc = DISCIPLINE_DISPLAY[event.type || 'sprint'] || { label: 'Course', article: 'la course' };
    const loc = event.location || 'Feucherolles';
    const dateStr = new Date(event.date).toLocaleDateString('fr-FR', {
        day: 'numeric',
        month: 'long',
        year: 'numeric',
    });

    const getName = (id: number, fallback?: string) =>
        getFirstName(fallback || compNameMap.get(id)) || 'Inconnu';

    const winnerName = getName(winner.race.competitorId, winner.competitor?.name);
    const secondName = second ? getName(second.race.competitorId, second.competitor?.name) : null;
    const thirdName = third ? getName(third.race.competitorId, third.competitor?.name) : null;
    const gap2Sec = second ? second.gapMs / 1000 : null;

    const tags: string[] = [];

    // 1. Headline
    let headline = '';
    if (gap2Sec !== null && gap2Sec < 2.5) {
        headline = `Finish haletant à ${loc} : ${winnerName} s'impose d'un souffle !`;
        tags.push('🔥 Finish au couteau');
    } else if (gap2Sec !== null && gap2Sec >= 18) {
        headline = `Démonstration de ${winnerName} : un récital sur ${disc.article} de ${loc} !`;
        tags.push('👑 Domination totale');
    } else if (winner.errors === 0) {
        headline = `Sans-faute royal : ${winnerName} règne sur ${disc.article} de ${loc} !`;
        tags.push(`🎯 ${winner.hits}/${winner.totalShots} Parfait`);
    } else if (winner.errors >= 3) {
        headline = `Malgré ${winner.errors} fautes, ${winnerName} écrase la concurrence sur les skis !`;
        tags.push('🚀 Fusée sur les skis');
    } else {
        headline = `${winnerName} triomphe sur ${disc.article} de ${loc} !`;
    }

    if (bestShooters.some(bs => bs.errors === 0) && !tags.some(t => t.includes('Parfait'))) {
        tags.push(`🎯 Tir parfait (${bestShooters[0].hits}/${bestShooters[0].totalShots})`);
    }
    if (fastestLap) {
        tags.push(`⚡ Tour record : ${fmtTime(fastestLap.time)}`);
    }

    const subtitle = `Édition du ${dateStr}  •  ${detailedRows.length} partant${detailedRows.length > 1 ? 's' : ''}  •  Niveau ${event.level}`;

    const paragraphs: string[] = [];

    // Paragraph 1: Victory & Podium narrative
    let p1 = `Sur la piste de ${loc}, ${winnerName} a décroché la victoire sur ${disc.article} (${event.name}) en ${fmtTime(winner.race.totalTime)} avec un bilan de ${winner.hits}/${winner.totalShots} face aux cibles (+ ${winner.points} pts).`;
    if (second && secondName && gap2Sec !== null) {
        const marginDesc =
            gap2Sec < 2.5
                ? `après un duel irrespirable bouclé pour seulement ${gap2Sec.toFixed(1)} seconde${gap2Sec >= 2 ? 's' : ''}`
                : gap2Sec < 10
                    ? `avec ${gap2Sec.toFixed(1)}s d'avance`
                    : `avec une confortable marge de ${gap2Sec.toFixed(1)}s`;
        p1 += ` ${secondName} (${second.hits}/${second.totalShots}) prend la 2e place ${marginDesc}`;
        if (third && thirdName) {
            p1 += `, tandis que ${thirdName} (${third.hits}/${third.totalShots}, +${(third.gapMs / 1000).toFixed(1)}s) complète le podium.`;
        } else {
            p1 += '.';
        }
    }
    paragraphs.push(p1);

    // Paragraph 2: Ski speed vs Shooting range analysis
    const p2Parts: string[] = [];
    if (fastestSki) {
        const skiKingName = getName(fastestSki.competitorId);
        const skiKingRow = detailedRows.find(r => r.race.competitorId === fastestSki.competitorId);
        if (fastestSki.competitorId === winner.race.competitorId) {
            p2Parts.push(
                `Intenable sur les skis, ${skiKingName} s'offre en plus le meilleur temps de ski pur (${fmtTime(fastestSki.time)} hors tir), signant une performance complète de bout en bout.`
            );
        } else if (skiKingRow) {
            p2Parts.push(
                `Sur la piste, c'est pourtant ${skiKingName} qui a fait parler la poudre avec le meilleur temps de ski (${fmtTime(fastestSki.time)}), mais ses ${skiKingRow.errors} faute${skiKingRow.errors > 1 ? 's' : ''} au pas de tir le relèguent à la ${skiKingRow.rank}e place.`
            );
        }
    }

    if (fastestLap) {
        const lapKingName = getName(fastestLap.competitorId);
        p2Parts.push(
            `Le tour le plus rapide de la journée revient à ${lapKingName} lors du Tour ${fastestLap.lapNum} en ${fmtTime(fastestLap.time)}.`
        );
    }

    if (bestShooters.length > 0) {
        const bs = bestShooters[0];
        const bsNames = bestShooters.map(b => getName(b.race.competitorId, b.competitor?.name));
        const namesJoined =
            bsNames.length === 1
                ? bsNames[0]
                : `${bsNames.slice(0, -1).join(', ')} et ${bsNames[bsNames.length - 1]}`;
        if (bs.errors === 0) {
            p2Parts.push(
                `Côté précision, chapeau à ${namesJoined} qui signe${bsNames.length > 1 ? 'nt' : ''} un tir parfait (${bs.hits}/${bs.totalShots}) !`
            );
        } else {
            p2Parts.push(
                `Au pas de tir, la meilleure copie est signée par ${namesJoined} avec ${bs.hits}/${bs.totalShots} (${bs.accuracy.toFixed(0)}%).`
            );
        }
    }
    if (p2Parts.length > 0) paragraphs.push(p2Parts.join(' '));

    // Paragraph 3: Bib leaders & closest battle
    const p3Parts: string[] = [];
    const yellowRows = detailedRows.filter(r => bibLeaders.yellowIds.has(r.race.competitorId));
    const violetSet = bibLeaders.violetIds || new Set<number>();
    const violetRows = detailedRows.filter(
        r => !bibLeaders.yellowIds.has(r.race.competitorId) && violetSet.has(r.race.competitorId)
    );
    const redRows = detailedRows.filter(
        r => !bibLeaders.yellowIds.has(r.race.competitorId) && !violetSet.has(r.race.competitorId) && bibLeaders.redIds.has(r.race.competitorId)
    );

    if (yellowRows.length > 0) {
        tags.push('🟡 Dossard Jaune');
        const yr = yellowRows[0];
        const yName = getName(yr.race.competitorId, yr.competitor?.name);
        const bibTitle = bibLeaders.isCurrentYear ? 'N°1 mondial' : `vainqueur du Gros Globe ${bibLeaders.eventYear}`;
        if (yr.rank === 1) {
            p3Parts.push(`En dossard jaune (${bibTitle}), ${yName} a parfaitement assumé son statut en ajoutant une nouvelle victoire à sa saison.`);
        } else if (yr.rank <= 3) {
            p3Parts.push(`Porteur du dossard jaune (${bibTitle}), ${yName} assure l'essentiel avec un podium (${yr.rank}e, +${yr.points} pts).`);
        } else {
            p3Parts.push(`Journée plus compliquée pour le dossard jaune ${yName} (${bibTitle}), qui doit se contenter de la ${yr.rank}e place (${yr.hits}/${yr.totalShots}).`);
        }
    }

    if (violetRows.length > 0) {
        tags.push(`🟣 Leader ${loc}`);
        const vr = violetRows[0];
        const vName = getName(vr.race.competitorId, vr.competitor?.name);
        p3Parts.push(
            `Porteur du dossard violet sur ${loc}, ${vName} signe la ${vr.rank}${vr.rank === 1 ? 'ère' : 'e'} place en ${fmtTime(vr.race.totalTime)}.`
        );
    }

    if (redRows.length > 0) {
        tags.push(`🔴 Leader ${disc.label}`);
        const rr = redRows[0];
        const rName = getName(rr.race.competitorId, rr.competitor?.name);
        p3Parts.push(
            `De son côté, le dossard rouge de la spécialité ${rName} termine ${rr.rank}${rr.rank === 1 ? 'er' : 'e'} en ${fmtTime(rr.race.totalTime)}.`
        );
    }

    // Closest battle in the pack (excluding 1v2 if already covered as photo-finish)
    let closestBattle: { a: EventPosterRow; b: EventPosterRow; diffSec: number } | null = null;
    for (let i = 1; i < detailedRows.length - 1; i++) {
        const a = detailedRows[i];
        const b = detailedRows[i + 1];
        const diffSec = (b.gapMs - a.gapMs) / 1000;
        if (diffSec >= 0 && diffSec <= 3.5 && (!closestBattle || diffSec < closestBattle.diffSec)) {
            closestBattle = { a, b, diffSec };
        }
    }
    if (closestBattle) {
        const nameA = getName(closestBattle.a.race.competitorId, closestBattle.a.competitor?.name);
        const nameB = getName(closestBattle.b.race.competitorId, closestBattle.b.competitor?.name);
        p3Parts.push(
            `À noter également la grosse bagarre pour la ${closestBattle.a.rank}e place où ${nameA} devance ${nameB} de seulement ${closestBattle.diffSec.toFixed(1)}s.`
        );
    }

    if (p3Parts.length > 0) paragraphs.push(p3Parts.join(' '));

    // Pre-formatted WhatsApp shareable summary
    const podiumLines = detailedRows.slice(0, 3).map((r, i) => {
        const medal = i === 0 ? '🥇' : i === 1 ? '🥈' : '🥉';
        const nm = getName(r.race.competitorId, r.competitor?.name);
        const gap = i === 0 ? fmtTime(r.race.totalTime) : `+${(r.gapMs / 1000).toFixed(1)}s`;
        return `${medal} ${nm} — ${gap} (${r.hits}/${r.totalShots})`;
    });

    const whatsappText = [
        `🎿 *${event.name}* (${disc.label} • ${loc})`,
        `📰 *${headline}*`,
        '',
        ...podiumLines,
        '',
        ...paragraphs,
    ].join('\n');

    return {
        headline,
        subtitle,
        paragraphs,
        tags,
        whatsappText,
    };
}
