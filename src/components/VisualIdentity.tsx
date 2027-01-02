import { useId } from 'react';

/* ============================================================================
 * 1. BIATHLONPRO CUSTOM CREST LOGO (Sidebar & Mobile Header)
 *    Brushed metallic alpine crest with crossed skis, 5 glowing biathlon targets
 *    and precision golden diopter sight apex.
 * ==========================================================================*/
export const BiathlonProLogoSvg = ({
    size = 42,
    className = '',
}: {
    size?: number;
    className?: string;
}) => {
    const uid = useId().replace(/:/g, '');
    return (
        <svg
            width={size}
            height={size}
            viewBox="0 0 64 64"
            fill="none"
            className={className}
            aria-hidden="true"
        >
            <defs>
                <linearGradient id={`bpl-bg-${uid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#0f172a" />
                    <stop offset="55%" stopColor="#0c4a6e" />
                    <stop offset="100%" stopColor="#020617" />
                </linearGradient>
                <linearGradient id={`bpl-rim-${uid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#e0f2fe" />
                    <stop offset="45%" stopColor="#38bdf8" />
                    <stop offset="100%" stopColor="#0284c7" />
                </linearGradient>
                <linearGradient id={`bpl-gold-${uid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#fef9c3" />
                    <stop offset="50%" stopColor="#facc15" />
                    <stop offset="100%" stopColor="#b45309" />
                </linearGradient>
                <linearGradient id={`bpl-ski-${uid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#ffffff" />
                    <stop offset="55%" stopColor="#7dd3fc" />
                    <stop offset="100%" stopColor="#0369a1" />
                </linearGradient>
            </defs>

            {/* Shield Crest Body */}
            <path
                d="M32 4 L54 12 C54 12 56 36 47 49 C42 56 35 59.5 32 61 C29 59.5 22 56 17 49 C8 36 10 12 10 12 Z"
                fill={`url(#bpl-bg-${uid})`}
                stroke={`url(#bpl-rim-${uid})`}
                strokeWidth="2.4"
                strokeLinejoin="round"
            />
            {/* Inner Alpine Peak Silhouette */}
            <path
                d="M15 44 L26 24 L32 33 L39 21 L49 44 Z"
                fill="#38bdf8"
                fillOpacity="0.22"
            />
            <path
                d="M26 24 L32 33 L39 21"
                stroke="#bae6fd"
                strokeOpacity="0.65"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                fill="none"
            />

            {/* Crossed Biathlon Skis */}
            <path
                d="M19 50 L44 17 C45.5 15 48 16.5 46.5 19 L22.5 51.5 Z"
                fill={`url(#bpl-ski-${uid})`}
                opacity="0.9"
            />
            <path
                d="M45 50 L20 17 C18.5 15 16 16.5 17.5 19 L41.5 51.5 Z"
                fill={`url(#bpl-ski-${uid})`}
                opacity="0.72"
            />

            {/* Golden Precision Diopter Ring at Apex */}
            <circle cx="32" cy="18" r="6.2" fill="#090d16" stroke={`url(#bpl-gold-${uid})`} strokeWidth="2" />
            <circle cx="32" cy="18" r="2" fill="#fef08a" />
            <line x1="32" y1="9.5" x2="32" y2="13.5" stroke="#fef08a" strokeWidth="1.2" strokeLinecap="round" />
            <line x1="32" y1="22.5" x2="32" y2="26.5" stroke="#fef08a" strokeWidth="1.2" strokeLinecap="round" />

            {/* Authentic 5-Target Biathlon Rack Bar */}
            <rect x="13" y="34.5" width="38" height="10" rx="5" fill="#040812" stroke={`url(#bpl-gold-${uid})`} strokeWidth="1.4" />
            {[18.5, 25.25, 32, 38.75, 45.5].map((cx, i) => (
                <g key={i}>
                    <circle cx={cx} cy="39.5" r="2.6" fill="#ffffff" />
                    <circle cx={cx} cy="39.5" r="3.4" stroke="#38bdf8" strokeOpacity="0.45" strokeWidth="0.6" fill="none" />
                </g>
            ))}
        </svg>
    );
};

/* ============================================================================
 * 2. SITE LANDSCAPE VECTOR BACKDROP / BANNER (Méribel · Le Home · Feucherolles · Autres)
 *    Used as rich landscape headers in SelectLocation, subtle hero backdrops in
 *    Home.tsx, and personalized athlete cover banners in CompetitorProfile.tsx.
 * ==========================================================================*/
export const SiteLandscapeBannerSvg = ({
    location,
    className = '',
    prestigeGold = false,
}: {
    location?: string;
    className?: string;
    prestigeGold?: boolean;
}) => {
    const uid = useId().replace(/:/g, '');
    const low = (location || '').toLowerCase();
    const theme: 'meribel' | 'lehome' | 'feucherolles' | 'autres' =
        low.includes('meribel') || low.includes('méribel')
            ? 'meribel'
            : low.includes('home')
                ? 'lehome'
                : low.includes('feucherolles')
                    ? 'feucherolles'
                    : 'autres';

    if (theme === 'meribel') {
        return (
            <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                <defs>
                    <linearGradient id={`lb-m-sky-${uid}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#071529" />
                        <stop offset="50%" stopColor="#0c2d48" />
                        <stop offset="100%" stopColor="#09111f" />
                    </linearGradient>
                    <radialGradient id={`lb-m-glow-${uid}`} cx="74%" cy="22%" r="48%">
                        <stop offset="0%" stopColor={prestigeGold ? '#facc15' : '#38bdf8'} stopOpacity="0.34" />
                        <stop offset="100%" stopColor="#0284c7" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id={`lb-m-pk1-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#7dd3fc" stopOpacity="0.52" />
                        <stop offset="100%" stopColor="#0c4a6e" stopOpacity="0.18" />
                    </linearGradient>
                    <linearGradient id={`lb-m-pk2-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#e0f2fe" stopOpacity="0.72" />
                        <stop offset="45%" stopColor="#0284c7" stopOpacity="0.48" />
                        <stop offset="100%" stopColor="#071222" stopOpacity="0.95" />
                    </linearGradient>
                </defs>
                <rect width="800" height="180" fill={`url(#lb-m-sky-${uid})`} />
                <rect width="800" height="180" fill={`url(#lb-m-glow-${uid})`} />
                {/* Distant Stars */}
                {[
                    [82, 26], [190, 44], [320, 20], [470, 32], [620, 24], [730, 40],
                ].map(([cx, cy], i) => (
                    <circle key={i} cx={cx} cy={cy} r={i % 2 === 0 ? 1.6 : 1.1} fill="#e0f2fe" opacity="0.75" />
                ))}
                {/* Far Alpine Range */}
                <polygon points="-20,180 90,74 175,112 285,54 395,108 515,44 635,102 720,62 820,180" fill={`url(#lb-m-pk1-${uid})`} />
                {/* Foreground Hero Glacier Peaks + Snow Caps */}
                <polygon points="40,180 185,68 330,180" fill={`url(#lb-m-pk2-${uid})`} />
                <polygon points="185,68 152,102 178,94 195,105 215,96" fill="#ffffff" fillOpacity="0.75" />
                <polygon points="365,180 545,38 710,180" fill={`url(#lb-m-pk2-${uid})`} />
                <polygon points="545,38 498,84 532,74 552,88 584,74" fill="#ffffff" fillOpacity="0.82" />
                <polygon points="545,38 710,180 545,180" fill="#04101f" fillOpacity="0.45" />
                <polygon points="595,180 725,78 835,180" fill="#0c2d48" fillOpacity="0.85" />
                {/* Sweeping Ski Track Curve */}
                <path d="M0 156 Q220 124 440 154 T800 138" stroke="#7dd3fc" strokeOpacity="0.42" strokeWidth="2" strokeDasharray="7 6" fill="none" />
                {prestigeGold && (
                    <path d="M0 162 Q230 130 450 160 T800 144" stroke="#facc15" strokeOpacity="0.45" strokeWidth="1.5" fill="none" />
                )}
            </svg>
        );
    }

    if (theme === 'lehome') {
        return (
            <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                <defs>
                    <linearGradient id={`lb-lh-sky-${uid}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#081a1f" />
                        <stop offset="52%" stopColor="#134e4a" />
                        <stop offset="100%" stopColor="#2b1e0a" />
                    </linearGradient>
                    <radialGradient id={`lb-lh-sun-${uid}`} cx="72%" cy="44%" r="44%">
                        <stop offset="0%" stopColor="#fef08a" stopOpacity="0.52" />
                        <stop offset="40%" stopColor="#f59e0b" stopOpacity="0.22" />
                        <stop offset="100%" stopColor="#f59e0b" stopOpacity="0" />
                    </radialGradient>
                    <linearGradient id={`lb-lh-sea-${uid}`} x1="0" y1="0" x2="1" y2="0">
                        <stop offset="0%" stopColor="#0f766e" />
                        <stop offset="50%" stopColor="#14b8a6" />
                        <stop offset="100%" stopColor="#0d9488" />
                    </linearGradient>
                    <linearGradient id={`lb-lh-sand-${uid}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#fef08a" stopOpacity="0.92" />
                        <stop offset="48%" stopColor="#eab308" stopOpacity="0.88" />
                        <stop offset="100%" stopColor="#78350f" stopOpacity="0.95" />
                    </linearGradient>
                </defs>
                <rect width="800" height="180" fill={`url(#lb-lh-sky-${uid})`} />
                <rect width="800" height="180" fill={`url(#lb-lh-sun-${uid})`} />
                {/* Warm Coastal Sun Disc */}
                <circle cx="578" cy="76" r="34" fill="#fde68a" fillOpacity="0.28" />
                <circle cx="578" cy="76" r="21" fill="#fef08a" fillOpacity="0.62" />
                {/* Turquoise Sea Horizon */}
                <path d="M0 94 Q200 84 420 96 T800 90 L800 180 L0 180 Z" fill={`url(#lb-lh-sea-${uid})`} fillOpacity="0.82" />
                {/* Shimmering Sea Wave Lines */}
                <path d="M70 108 Q160 102 250 108" stroke="#99f6e4" strokeOpacity="0.48" strokeWidth="1.6" strokeLinecap="round" fill="none" />
                <path d="M460 105 Q578 99 690 106" stroke="#fef08a" strokeOpacity="0.58" strokeWidth="1.8" strokeLinecap="round" fill="none" />
                {/* White Sea-Foam Surf Arc */}
                <path d="M0 132 Q190 112 390 130 T800 118" stroke="#ffffff" strokeOpacity="0.72" strokeWidth="4.5" strokeLinecap="round" fill="none" />
                {/* Golden Sand Beach & Dunes Foreground */}
                <path d="M0 136 Q190 117 390 135 T800 123 L800 180 L0 180 Z" fill={`url(#lb-lh-sand-${uid})`} />
                <path d="M0 160 Q250 144 520 162 T800 150 L800 180 L0 180 Z" fill="#92400e" fillOpacity="0.42" />
            </svg>
        );
    }

    if (theme === 'feucherolles') {
        return (
            <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
                <defs>
                    <linearGradient id={`lb-f-sky-${uid}`} x1="0" y1="0" x2="1" y2="1">
                        <stop offset="0%" stopColor="#04120e" />
                        <stop offset="55%" stopColor="#063527" />
                        <stop offset="100%" stopColor="#07131a" />
                    </linearGradient>
                    <linearGradient id={`lb-f-beam-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor={prestigeGold ? '#fef08a' : '#34d399'} stopOpacity="0.34" />
                        <stop offset="100%" stopColor="#10b981" stopOpacity="0" />
                    </linearGradient>
                    <linearGradient id={`lb-f-hill-${uid}`} x1="0" y1="0" x2="0" y2="1">
                        <stop offset="0%" stopColor="#059669" stopOpacity="0.48" />
                        <stop offset="100%" stopColor="#02150f" stopOpacity="0.96" />
                    </linearGradient>
                </defs>
                <rect width="800" height="180" fill={`url(#lb-f-sky-${uid})`} />
                {/* Stadium Night Floodlight Cones */}
                <polygon points="145,0 20,180 260,180" fill={`url(#lb-f-beam-${uid})`} />
                <polygon points="625,0 475,180 780,180" fill={`url(#lb-f-beam-${uid})`} />
                {/* Rolling Yvelines Forest Hills */}
                <path d="M0 130 Q180 88 370 122 T800 105 L800 180 L0 180 Z" fill={`url(#lb-f-hill-${uid})`} />
                {/* Stylized Pine & Oak Forest Silhouette */}
                {[
                    [40, 128, 28], [84, 122, 34], [132, 126, 26], [208, 118, 36], [255, 124, 30],
                    [490, 122, 32], [538, 114, 40], [590, 120, 32], [658, 112, 38], [712, 118, 34], [762, 122, 28],
                ].map(([x, y, h], i) => (
                    <polygon
                        key={i}
                        points={`${x},${y - h} ${x - h * 0.44},${y + 38} ${x + h * 0.44},${y + 38}`}
                        fill="#04261c"
                        stroke="#34d399"
                        strokeOpacity="0.22"
                        strokeWidth="1"
                    />
                ))}
                {/* Subtle Biathlon 5-Target Stadium Bar in Clearing */}
                <g opacity="0.55">
                    <rect x="336" y="138" width="128" height="16" rx="8" fill="#04120e" stroke="#facc15" strokeOpacity="0.7" strokeWidth="1.2" />
                    {[356, 378, 400, 422, 444].map((cx, i) => (
                        <circle key={i} cx={cx} cy="146" r="4" fill="#fef08a" />
                    ))}
                </g>
            </svg>
        );
    }

    // Autres / Generic Topographic Horizon
    return (
        <svg viewBox="0 0 800 180" preserveAspectRatio="xMidYMid slice" className={className} aria-hidden="true">
            <defs>
                <linearGradient id={`lb-a-sky-${uid}`} x1="0" y1="0" x2="1" y2="1">
                    <stop offset="0%" stopColor="#140d07" />
                    <stop offset="55%" stopColor="#2c190a" />
                    <stop offset="100%" stopColor="#0b0f1a" />
                </linearGradient>
            </defs>
            <rect width="800" height="180" fill={`url(#lb-a-sky-${uid})`} />
            <circle cx="640" cy="84" r="68" stroke="#f59e0b" strokeOpacity="0.22" strokeWidth="1.4" strokeDasharray="5 5" fill="none" />
            <circle cx="640" cy="84" r="42" stroke="#fde68a" strokeOpacity="0.28" strokeWidth="1.2" fill="none" />
            <path d="M0 135 Q200 95 400 128 T800 112" stroke="#fbbf24" strokeOpacity="0.34" strokeWidth="2" fill="none" />
            <path d="M0 155 Q240 122 460 150 T800 136" stroke="#f97316" strokeOpacity="0.25" strokeWidth="1.6" fill="none" />
        </svg>
    );
};

