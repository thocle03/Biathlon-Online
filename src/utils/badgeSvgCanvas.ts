import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { BadgeArtwork } from '../components/BadgeArtworks';
import type { BadgeTier } from './cardsAndBadges';

interface ShieldPalette {
    border1: string;
    border2: string;
    border3: string;
    bgTop: string;
    bgBot: string;
    artColor: string;
    facet1: string;
    facet2: string;
    facet3: string;
    facet4: string;
    spot: string;
    shadow: string;
}

const SHIELD_PALETTES: Record<BadgeTier, ShieldPalette> = {
    legend: {
        border1: '#67e8f9',
        border2: '#e879f9',
        border3: '#818cf8',
        bgTop: '#164e63',
        bgBot: '#090d24',
        artColor: '#cffafe',
        facet1: '#67e8f9',
        facet2: '#e879f9',
        facet3: '#38bdf8',
        facet4: '#a855f7',
        spot: '#22d3ee',
        shadow: 'rgba(56,189,248,0.55)',
    },
    gold: {
        border1: '#fef08a',
        border2: '#f59e0b',
        border3: '#b45309',
        bgTop: '#5c3409',
        bgBot: '#140c03',
        artColor: '#fef9c3',
        facet1: '#fde047',
        facet2: '#f59e0b',
        facet3: '#fbbf24',
        facet4: '#d97706',
        spot: '#facc15',
        shadow: 'rgba(245,158,11,0.50)',
    },
    bronze: {
        border1: '#fdba74',
        border2: '#ea580c',
        border3: '#7c2d12',
        bgTop: '#431908',
        bgBot: '#120804',
        artColor: '#fed7aa',
        facet1: '#fb923c',
        facet2: '#c2410c',
        facet3: '#ea580c',
        facet4: '#9a3412',
        spot: '#f97316',
        shadow: 'rgba(234,88,12,0.45)',
    },
    locked: {
        border1: '#64748b',
        border2: '#334155',
        border3: '#1e293b',
        bgTop: '#1e293b',
        bgBot: '#090d16',
        artColor: '#64748b',
        facet1: '#94a3b8',
        facet2: '#475569',
        facet3: '#334155',
        facet4: '#1e293b',
        spot: '#64748b',
        shadow: 'rgba(0,0,0,0.4)',
    },
};

export function getBadgeShadowColor(tier: BadgeTier): string {
    return SHIELD_PALETTES[tier].shadow;
}

/**
 * Builds a self-contained high-resolution SVG string of the exact NBA-2K-style pentagon shield
 * with its bespoke vector artwork centered inside, ready to be rasterized onto an HTML5 canvas.
 */
function buildBadgeShieldSvgMarkup(badgeId: string, tier: BadgeTier): string {
    const p = SHIELD_PALETTES[tier];
    const isLocked = tier === 'locked';

    // Render the exact React BadgeArtwork SVG to static markup and extract its inner shapes
    const rawArtSvg = renderToStaticMarkup(React.createElement(BadgeArtwork, { badgeId }));
    const innerArt = rawArtSvg
        .replace(/^<svg[^>]*>/i, '')
        .replace(/<\/svg>\s*$/i, '')
        .replace(/currentColor/g, p.artColor);

    const extraSparkles =
        tier === 'legend'
            ? `<polygon points="56,6 92,6 92,48 34,104" fill="#e879f9" fill-opacity="0.13"/>
               <circle cx="24" cy="22" r="1.4" fill="#ffffff" fill-opacity="0.8"/>
               <circle cx="77" cy="28" r="1.2" fill="#a5f3fc" fill-opacity="0.85"/>
               <circle cx="72" cy="70" r="1.3" fill="#f0abfc" fill-opacity="0.75"/>`
            : tier === 'gold'
                ? `<circle cx="25" cy="22" r="1.3" fill="#fef08a" fill-opacity="0.75"/>
                   <circle cx="76" cy="27" r="1.1" fill="#ffffff" fill-opacity="0.7"/>`
                : '';

    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 114" width="240" height="274" fill="none">
  <defs>
    <linearGradient id="b" x1="0%" y1="0%" x2="100%" y2="100%">
      <stop offset="0%" stop-color="${p.border1}"/>
      <stop offset="50%" stop-color="${p.border2}"/>
      <stop offset="100%" stop-color="${p.border3}"/>
    </linearGradient>
    <linearGradient id="bg" x1="50%" y1="0%" x2="50%" y2="100%">
      <stop offset="0%" stop-color="${p.bgTop}"/>
      <stop offset="100%" stop-color="${p.bgBot}"/>
    </linearGradient>
    <linearGradient id="g" x1="0%" y1="0%" x2="100%" y2="85%">
      <stop offset="0%" stop-color="#ffffff" stop-opacity="${isLocked ? '0.07' : '0.26'}"/>
      <stop offset="48%" stop-color="#ffffff" stop-opacity="0.03"/>
      <stop offset="100%" stop-color="#ffffff" stop-opacity="0"/>
    </linearGradient>
    <clipPath id="c">
      <path d="M13 10 H87 V73 L50 103 L13 73 Z"/>
    </clipPath>
  </defs>
  <path d="M8 5 H92 V75 L50 110 L8 75 Z" fill="url(#b)"/>
  <path d="M11.5 8.5 H88.5 V73.5 L50 105.5 L11.5 73.5 Z" fill="#020617" fill-opacity="0.82"/>
  <path d="M13 10 H87 V73 L50 103 L13 73 Z" fill="url(#bg)"/>
  <g clip-path="url(#c)">
    <polygon points="50,10 87,32 50,58 13,32" fill="${p.facet1}" fill-opacity="${isLocked ? '0.04' : '0.13'}"/>
    <polygon points="13,10 50,10 13,52" fill="#ffffff" fill-opacity="${isLocked ? '0.03' : '0.10'}"/>
    <polygon points="87,10 50,10 87,52" fill="${p.facet2}" fill-opacity="${isLocked ? '0.04' : '0.16'}"/>
    <polygon points="13,73 50,58 50,103" fill="${p.facet3}" fill-opacity="${isLocked ? '0.04' : '0.11'}"/>
    <polygon points="87,73 50,58 50,103" fill="${p.facet4}" fill-opacity="${isLocked ? '0.03' : '0.14'}"/>
    <path d="M13 32L50 58L87 32M50 10V103M13 73L50 58L87 73" stroke="${p.border1}" stroke-opacity="${isLocked ? '0.08' : '0.22'}" stroke-width="0.9"/>
    <circle cx="50" cy="52" r="26" fill="${p.spot}" fill-opacity="${isLocked ? '0.04' : '0.18'}"/>
    <polygon points="8,6 70,6 20,86 8,70" fill="url(#g)"/>
    ${extraSparkles}
  </g>
  <path d="M16 13 H84 V71.5 L50 99 L16 71.5 Z" stroke="url(#b)" stroke-opacity="${isLocked ? '0.28' : '0.68'}" stroke-width="1.5"/>
  <rect x="34" y="5" width="32" height="3.2" rx="1.6" fill="#ffffff" fill-opacity="${isLocked ? '0.15' : '0.65'}"/>
  <svg x="22" y="21" width="56" height="56" viewBox="0 0 64 64" fill="none" style="color:${p.artColor}" color="${p.artColor}">
    ${innerArt}
  </svg>
</svg>`;
}

const imageCache = new Map<string, Promise<HTMLImageElement | null>>();

/**
 * Loads and caches a rasterizable HTMLImageElement for a badge shield emblem.
 */
export function loadBadgeShieldImage(badgeId: string, tier: BadgeTier): Promise<HTMLImageElement | null> {
    const key = `${badgeId}::${tier}`;
    const cached = imageCache.get(key);
    if (cached) return cached;

    const promise = new Promise<HTMLImageElement | null>((resolve) => {
        try {
            const svg = buildBadgeShieldSvgMarkup(badgeId, tier);
            const dataUrl = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}`;
            const img = new Image();
            img.onload = () => resolve(img);
            img.onerror = () => resolve(null);
            img.src = dataUrl;
        } catch {
            resolve(null);
        }
    });

    imageCache.set(key, promise);
    return promise;
}
