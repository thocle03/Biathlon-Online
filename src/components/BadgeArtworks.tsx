import React from 'react';

/**
 * 22 bespoke NBA-2K-inspired vector emblems for Biathlon badges.
 * Drawn on a 64x64 coordinate space using currentColor + opacity layers
 * so every emblem automatically takes on Bronze, Gold, Legend (Diamond), or Locked metallic finishes.
 */
export const BadgeArtwork: React.FC<{ badgeId: string; className?: string }> = ({ badgeId, className = 'w-12 h-12' }) => {
    const common = {
        viewBox: '0 0 64 64',
        fill: 'none',
        xmlns: 'http://www.w3.org/2000/svg',
        className,
    };

    switch (badgeId) {
        // 1. Sniper Absolu — Precision Crosshair Scope
        case 'sniper_clean':
            return (
                <svg {...common}>
                    <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="3.2" />
                    <circle cx="32" cy="32" r="11" stroke="currentColor" strokeWidth="2.2" strokeOpacity="0.7" />
                    <circle cx="32" cy="32" r="3.6" fill="currentColor" />
                    <path d="M32 6V16M32 48V58M6 32H16M48 32H58" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M23 32H26M38 32H41M32 23V26M32 38V41" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.8" />
                </svg>
            );

        // 2. Centurion des Cibles — 5-Target Biathlon Rack + 100
        case 'centurion':
            return (
                <svg {...common}>
                    <rect x="7" y="18" width="50" height="16" rx="4" stroke="currentColor" strokeWidth="2.8" fill="currentColor" fillOpacity="0.12" />
                    <circle cx="15" cy="26" r="3.6" fill="currentColor" />
                    <circle cx="23.5" cy="26" r="3.6" fill="currentColor" />
                    <circle cx="32" cy="26" r="3.6" fill="currentColor" />
                    <circle cx="40.5" cy="26" r="3.6" fill="currentColor" />
                    <circle cx="49" cy="26" r="3.6" fill="currentColor" />
                    <path d="M18 46V39L15.5 41" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                    <rect x="24" y="39" width="8" height="10" rx="4" stroke="currentColor" strokeWidth="2.6" />
                    <rect x="37" y="39" width="8" height="10" rx="4" stroke="currentColor" strokeWidth="2.6" />
                    <path d="M12 54H52" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.5" />
                </svg>
            );

        // 3. Maître du Couché — Prone Biathlete Silhouette on Mat
        case 'prone_master':
            return (
                <svg {...common}>
                    <path d="M8 46H56" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    {/* Prone body & legs */}
                    <path d="M12 43L27 38L36 33L39 39L32 43H12Z" fill="currentColor" fillOpacity="0.85" />
                    {/* Head */}
                    <circle cx="35" cy="27" r="4.5" fill="currentColor" />
                    {/* Rifle barrel aimed right */}
                    <path d="M35 32L55 28" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    <path d="M38 33L42 43" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                    {/* Aiming dot / target line */}
                    <path d="M51 23L56 23M53.5 20.5V25.5" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.75" />
                    <circle cx="20" cy="20" r="5" stroke="currentColor" strokeWidth="2" strokeOpacity="0.45" />
                    <circle cx="20" cy="20" r="1.8" fill="currentColor" fillOpacity="0.65" />
                </svg>
            );

        // 4. Roi du Debout — Standing Biathlete Aiming Steadily
        case 'stand_master':
            return (
                <svg {...common}>
                    {/* Head */}
                    <circle cx="26" cy="14" r="4.5" fill="currentColor" />
                    {/* Torso & stance legs */}
                    <path d="M22 21H30L31 36L35 53H30L26 40L21 53H16L21 36L22 21Z" fill="currentColor" fillOpacity="0.88" />
                    {/* Arms & Rifle horizontal */}
                    <path d="M27 24L38 26L54 22" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M30 25L36 32L42 26" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    {/* Target flash */}
                    <circle cx="52" cy="14" r="4.5" stroke="currentColor" strokeWidth="2" strokeOpacity="0.65" />
                    <circle cx="52" cy="14" r="1.6" fill="currentColor" />
                    <path d="M12 55H42" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.5" />
                </svg>
            );

        // 5. Gâchette Rapide — Stopwatch + Speed Bullet
        case 'quick_draw':
            return (
                <svg {...common}>
                    <circle cx="30" cy="36" r="18" stroke="currentColor" strokeWidth="3.2" fill="currentColor" fillOpacity="0.1" />
                    <path d="M25 12H35M30 12V18M43 22L47 18" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    {/* Lightning needle inside stopwatch */}
                    <path d="M32 24L25 36H31L28 47L38 34H32L32 24Z" fill="currentColor" />
                    {/* Motion lines */}
                    <path d="M51 30H58M52 36H59M50 42H56" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.75" />
                </svg>
            );

        // 6. Fusée sur Skis — Launching Rocket with Ski Fins
        case 'ski_rocket':
            return (
                <svg {...common}>
                    <path
                        d="M46 12C38 13 28 20 22 30L34 42C44 36 51 26 52 18L46 12Z"
                        fill="currentColor"
                        fillOpacity="0.22"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    <circle cx="39" cy="25" r="3.6" fill="currentColor" />
                    {/* Fins */}
                    <path d="M22 30L13 33L19 39" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
                    <path d="M34 42L31 51L25 45" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
                    {/* Exhaust flame & ski tracks */}
                    <path d="M22 42L12 52M27 47L20 54M17 37L10 44" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
            );

        // 7. Éclair en Piste — Sharp Lightning Bolt + Track Curve
        case 'fastest_lap':
            return (
                <svg {...common}>
                    <path
                        d="M36 8L15 35H30L25 56L49 28H34L36 8Z"
                        fill="currentColor"
                        fillOpacity="0.25"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    <path d="M10 22C14 18 19 16 24 16" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.6" />
                    <path d="M40 48C46 48 51 45 55 41" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeOpacity="0.6" />
                </svg>
            );

        // 8. Roi du Dernier Tour — Blazing Flame + Checkered Finish
        case 'finisher':
            return (
                <svg {...common}>
                    <path
                        d="M33 9C33 9 47 21 47 35C47 45 40 53 32 53C23 53 17 45 17 36C17 29 21 23 24 20C24 25 27 27 28 27C27 20 30 13 33 9Z"
                        fill="currentColor"
                        fillOpacity="0.22"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    <path
                        d="M32 29C32 29 39 35 39 41C39 46 36 49 32 49C28 49 25 46 25 41C25 37 28 33 32 29Z"
                        fill="currentColor"
                    />
                    <path d="M12 56H52" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeOpacity="0.6" />
                </svg>
            );

        // 9. Turbo Alpin — Speedometer Gauge Maxed Out
        case 'speed_demon':
            return (
                <svg {...common}>
                    <path d="M12 44A22 22 0 1 1 52 44" stroke="currentColor" strokeWidth="3.5" strokeLinecap="round" />
                    <path d="M18 41A16 16 0 0 1 46 41" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" strokeOpacity="0.6" />
                    {/* Needle pegged high right */}
                    <path d="M32 42L47 25" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" />
                    <circle cx="32" cy="42" r="4.5" fill="currentColor" />
                    {/* Winged speed lines */}
                    <path d="M16 51H48M22 56H42" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
            );

        // 10. Collectionneur d'Or — Laurel Wreath + Gold Medal #1
        case 'first_win':
            return (
                <svg {...common}>
                    <path d="M23 10L29 23H35L41 10" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="32" cy="38" r="15" stroke="currentColor" strokeWidth="3.2" fill="currentColor" fillOpacity="0.16" />
                    <path d="M32 29L34.7 34.5L40.8 35.4L36.4 39.6L37.4 45.6L32 42.8L26.6 45.6L27.6 39.6L23.2 35.4L29.3 34.5L32 29Z" fill="currentColor" />
                    <path d="M12 28C10 35 12 43 17 48M52 28C54 35 52 43 47 48" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.65" />
                </svg>
            );

        // 11. Habitué du Podium — 3-Tier Podium + Star
        case 'podium_hunter':
            return (
                <svg {...common}>
                    <rect x="24" y="28" width="16" height="24" rx="2" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="2.8" />
                    <rect x="9" y="36" width="15" height="16" rx="2" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="2.6" />
                    <rect x="40" y="40" width="15" height="12" rx="2" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="2.6" />
                    <path d="M32 10L34.4 15.2L40 16L35.9 19.9L36.9 25.5L32 22.8L27.1 25.5L28.1 19.9L24 16L29.6 15.2L32 10Z" fill="currentColor" />
                    <path d="M32 35V44" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                </svg>
            );

        // 12. Chasseur de Globes — Crystal Globe Sphere on Pedestal
        case 'globe_hunter':
            return (
                <svg {...common}>
                    <circle cx="32" cy="25" r="15" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="3" />
                    <ellipse cx="32" cy="25" rx="7" ry="15" stroke="currentColor" strokeWidth="2" strokeOpacity="0.7" />
                    <path d="M18 25H46M21 17H43M21 33H43" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.65" />
                    {/* Trophy Pedestal */}
                    <path d="M27 40L24 50H40L37 40" stroke="currentColor" strokeWidth="2.8" strokeLinejoin="round" />
                    <rect x="19" y="50" width="26" height="5" rx="2" fill="currentColor" />
                </svg>
            );

        // 13. Roi du Cristal — Royal Crown over Diamond Crystal
        case 'crystal_legend':
            return (
                <svg {...common}>
                    <path
                        d="M12 36L16 18L26 27L32 13L38 27L48 18L52 36H12Z"
                        fill="currentColor"
                        fillOpacity="0.26"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    <rect x="13" y="40" width="38" height="6" rx="3" fill="currentColor" />
                    <path d="M32 48L26 55H38L32 48Z" fill="currentColor" fillOpacity="0.7" />
                    <circle cx="16" cy="14" r="2.2" fill="currentColor" />
                    <circle cx="32" cy="9" r="2.6" fill="currentColor" />
                    <circle cx="48" cy="14" r="2.2" fill="currentColor" />
                </svg>
            );

        // 14. Porteur du Jaune — Leader Race Bib #1
        case 'yellow_carrier':
            return (
                <svg {...common}>
                    <path
                        d="M21 11H26C27 16 37 16 38 11H43L51 19L46 26L44 24V52H20V24L18 26L13 19L21 11Z"
                        fill="currentColor"
                        fillOpacity="0.2"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    <path d="M32 25V44M32 25L27.5 29M28 44H36" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );

        // 15. Nerfs d'Acier — Ice Crystal Snowflake + Bullseye Core
        case 'clutch_last_shoot':
            return (
                <svg {...common}>
                    <path d="M32 8V56M11 20L53 44M53 20L11 44" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                    <path d="M27 13L32 18L37 13M27 51L32 46L37 51" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M13 27L19 25L17 19M47 45L45 39L51 37" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M51 27L45 25L47 19M17 45L19 39L13 37" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round" />
                    <circle cx="32" cy="32" r="7" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2.6" />
                    <circle cx="32" cy="32" r="2.5" fill="currentColor" />
                </svg>
            );

        // 16. Série Infernale — Ascending Streak Bars + Surge Arrow
        case 'podium_streak':
            return (
                <svg {...common}>
                    <rect x="11" y="40" width="8" height="13" rx="2" fill="currentColor" fillOpacity="0.45" />
                    <rect x="23" y="32" width="8" height="21" rx="2" fill="currentColor" fillOpacity="0.65" />
                    <rect x="35" y="24" width="8" height="29" rx="2" fill="currentColor" fillOpacity="0.85" />
                    <rect x="47" y="15" width="8" height="38" rx="2" fill="currentColor" />
                    <path d="M12 31L26 21L35 16L49 8M49 8H40M49 8V17" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );

        // 17. Tueur au Photo-Finish — Finish Line + Aperture Lens
        case 'photo_finish':
            return (
                <svg {...common}>
                    <rect x="10" y="18" width="44" height="32" rx="6" fill="currentColor" fillOpacity="0.16" stroke="currentColor" strokeWidth="3" />
                    <path d="M22 18L26 12H38L42 18" stroke="currentColor" strokeWidth="3" strokeLinejoin="round" />
                    <circle cx="32" cy="34" r="9.5" stroke="currentColor" strokeWidth="3" />
                    <circle cx="32" cy="34" r="3.5" fill="currentColor" />
                    <circle cx="45" cy="25" r="2.2" fill="currentColor" />
                    <path d="M32 54V58M22 56H42" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.65" />
                </svg>
            );

        // 18. Rouleau Compresseur — Explosive Impact Starburst
        case 'blowout':
            return (
                <svg {...common}>
                    <path
                        d="M32 7L37 22L52 15L43 29L57 35L42 39L48 54L34 45L29 58L25 43L10 49L20 36L7 29L22 26L16 12L29 21L32 7Z"
                        fill="currentColor"
                        fillOpacity="0.24"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinejoin="round"
                    />
                    <circle cx="32" cy="33" r="6" fill="currentColor" />
                </svg>
            );

        // 19. Bête Noire — Fierce Menace Skull / Intimidator Mask
        case 'nemesis':
            return (
                <svg {...common}>
                    <path
                        d="M16 28C16 18 23 11 32 11C41 11 48 18 48 28C48 35 45 40 41 43V51H23V43C19 40 16 35 16 28Z"
                        fill="currentColor"
                        fillOpacity="0.2"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    {/* Menacing angled eyes */}
                    <path d="M21 26L29 29L23 32L21 26Z" fill="currentColor" />
                    <path d="M43 26L35 29L41 32L43 26Z" fill="currentColor" />
                    {/* Nose & Teeth */}
                    <path d="M32 34L29.5 38H34.5L32 34Z" fill="currentColor" />
                    <path d="M27 45V51M32 45V51M37 45V51" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" />
                </svg>
            );

        // 20. Pilier du Circuit — Crossed Skis & Poles Crest
        case 'veteran':
            return (
                <svg {...common}>
                    {/* Crossed skis */}
                    <path d="M16 12C14 10 11 13 13 16L48 53L52 49L16 12Z" fill="currentColor" fillOpacity="0.85" />
                    <path d="M48 12C50 10 53 13 51 16L16 53L12 49L48 12Z" fill="currentColor" fillOpacity="0.85" />
                    {/* Mountain peak behind */}
                    <path d="M20 34L32 18L44 34" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.55" />
                    <circle cx="32" cy="48" r="3" fill="currentColor" />
                </svg>
            );

        // 21. Globe-Trotter — Compass Rose & Alpine Peaks
        case 'globetrotter':
            return (
                <svg {...common}>
                    <circle cx="32" cy="32" r="20" stroke="currentColor" strokeWidth="3" fill="currentColor" fillOpacity="0.12" />
                    <path d="M32 15L37 32L32 49L27 32L32 15Z" fill="currentColor" fillOpacity="0.28" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
                    <path d="M15 32L32 27L49 32L32 37L15 32Z" fill="currentColor" fillOpacity="0.2" stroke="currentColor" strokeWidth="2.2" strokeLinejoin="round" />
                    <circle cx="32" cy="32" r="3.2" fill="currentColor" />
                </svg>
            );

        // 22. Polyvalent Complet — Triple-Discipline Hexagon Star
        case 'all_rounder':
            return (
                <svg {...common}>
                    <polygon
                        points="32,8 52,20 52,44 32,56 12,44 12,20"
                        fill="currentColor"
                        fillOpacity="0.16"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    <path d="M32 16L45 40H19L32 16Z" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" fill="currentColor" fillOpacity="0.2" />
                    <circle cx="32" cy="32" r="4" fill="currentColor" />
                </svg>
            );

        // 23. Cartouche Pleine — 5 Aligned Glowing Bullets (5/5)
        case 'perfect_stage':
            return (
                <svg {...common}>
                    {[14, 23, 32, 41, 50].map((cx, i) => (
                        <g key={i}>
                            <path
                                d={`M${cx} 13C${cx - 2.6} 18 ${cx - 3.2} 23 ${cx - 3.2} 28V48H${cx + 3.2}V28C${cx + 3.2} 23 ${cx + 2.6} 18 ${cx} 13Z`}
                                fill="currentColor"
                                fillOpacity="0.24"
                                stroke="currentColor"
                                strokeWidth="2.4"
                                strokeLinejoin="round"
                            />
                            <path d={`M${cx - 3.2} 43H${cx + 3.2}`} stroke="currentColor" strokeWidth="2.2" />
                        </g>
                    ))}
                    <path d="M9 53H55" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                </svg>
            );

        // 24. Marathonien des Neiges — Alpine Mountain Peaks + Endless Loop Track
        case 'iron_legs':
            return (
                <svg {...common}>
                    <path
                        d="M8 42L22 18L31 32L41 14L56 42H8Z"
                        fill="currentColor"
                        fillOpacity="0.2"
                        stroke="currentColor"
                        strokeWidth="3"
                        strokeLinejoin="round"
                    />
                    <path d="M18 25L22 28L26 24M37 22L41 25L45 21" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeOpacity="0.7" />
                    {/* Winding marathon track loop below */}
                    <path
                        d="M14 50C14 46 21 46 28 50C35 54 44 54 50 50"
                        stroke="currentColor"
                        strokeWidth="3.2"
                        strokeLinecap="round"
                    />
                    <path d="M46 46L51 50L46 54" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );

        // 25. Chasseur de Géants — Sword Piercing a Crowned Crest
        case 'giant_slayer':
            return (
                <svg {...common}>
                    {/* Crowned giant target */}
                    <path d="M21 20L24 12L32 17L40 12L43 20H21Z" fill="currentColor" fillOpacity="0.3" stroke="currentColor" strokeWidth="2.4" strokeLinejoin="round" />
                    <path d="M20 24H44V37L32 46L20 37V24Z" fill="currentColor" fillOpacity="0.14" stroke="currentColor" strokeWidth="2.6" strokeLinejoin="round" />
                    {/* Diagonal slayer blade slicing through */}
                    <path d="M12 52L52 12" stroke="currentColor" strokeWidth="4" strokeLinecap="round" />
                    <path d="M44 12H52V20" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M15 41L23 49" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                </svg>
            );

        // 26. Machine à Duels — Crossed Blades & Victory Star
        case 'duel_collector':
            return (
                <svg {...common}>
                    <path d="M14 14L48 48M14 14L22 14M14 14V22" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M50 14L16 48M50 14H42M50 14V22" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                    {/* Guards */}
                    <path d="M13 43L21 51M43 51L51 43" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" />
                    <circle cx="32" cy="14" r="4" fill="currentColor" />
                    <path d="M26 53H38" stroke="currentColor" strokeWidth="2.6" strokeLinecap="round" strokeOpacity="0.65" />
                </svg>
            );

        // 27. Main Chaude Saison — Flaming 5-Target Rack + Calendar Crest
        case 'season_sharpshooter':
            return (
                <svg {...common}>
                    <path
                        d="M32 8C32 8 44 17 44 27C44 33 39 38 32 38C25 38 20 33 20 27C20 21 24 16 26 14C26 18 29 19 30 19C29 14 31 10 32 8Z"
                        fill="currentColor"
                        fillOpacity="0.28"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinejoin="round"
                    />
                    <rect x="8" y="40" width="48" height="14" rx="4" stroke="currentColor" strokeWidth="2.6" fill="currentColor" fillOpacity="0.14" />
                    <circle cx="16" cy="47" r="3" fill="currentColor" />
                    <circle cx="24" cy="47" r="3" fill="currentColor" />
                    <circle cx="32" cy="47" r="3" fill="currentColor" />
                    <circle cx="40" cy="47" r="3" fill="currentColor" />
                    <circle cx="48" cy="47" r="3" fill="currentColor" />
                </svg>
            );

        // 28. Foudre d'une Saison — Twin Lightning + Stopwatch Ring
        case 'season_lap_king':
            return (
                <svg {...common}>
                    <circle cx="32" cy="34" r="21" stroke="currentColor" strokeWidth="2.6" strokeDasharray="5 3" strokeOpacity="0.7" />
                    <path d="M27 8H37M32 8V13" stroke="currentColor" strokeWidth="2.8" strokeLinecap="round" />
                    <path
                        d="M36 16L20 36H31L27 52L44 31H33L36 16Z"
                        fill="currentColor"
                        fillOpacity="0.32"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinejoin="round"
                    />
                </svg>
            );

        // 29. Locomotive d'une Saison — Winged Ski Engine / Forward Chevrons
        case 'season_ski_king':
            return (
                <svg {...common}>
                    <path d="M10 46H50C54 46 57 42 57 38" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" />
                    <path d="M12 52H48" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" strokeOpacity="0.55" />
                    <path d="M14 20L26 30L14 40" stroke="currentColor" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round" strokeOpacity="0.65" />
                    <path d="M26 16L40 28L26 40" stroke="currentColor" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />
                    <path d="M39 14L53 26L39 38" stroke="currentColor" strokeWidth="3.6" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
            );

        // 30. Saison de Rêve — Star Crowned Laurel Wreath
        case 'season_dominator':
            return (
                <svg {...common}>
                    <path
                        d="M32 10L36.5 21.5L49 22.5L39.5 30.5L42.5 43L32 36.2L21.5 43L24.5 30.5L15 22.5L27.5 21.5L32 10Z"
                        fill="currentColor"
                        fillOpacity="0.28"
                        stroke="currentColor"
                        strokeWidth="2.8"
                        strokeLinejoin="round"
                    />
                    <path d="M13 38C13 48 21 54 32 54C43 54 51 48 51 38" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                    <path d="M20 51L23 47M44 51L41 47" stroke="currentColor" strokeWidth="2.4" strokeLinecap="round" />
                </svg>
            );

        default:
            return (
                <svg {...common}>
                    <circle cx="32" cy="32" r="18" stroke="currentColor" strokeWidth="3" />
                    <path d="M32 20L35.5 28L44 29L37.5 34.5L39.5 43L32 38.5L24.5 43L26.5 34.5L20 29L28.5 28L32 20Z" fill="currentColor" />
                </svg>
            );
    }
};
