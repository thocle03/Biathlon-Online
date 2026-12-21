import { useRef, type ReactNode } from 'react';
import type { CardTier } from '../utils/cardsAndBadges';

interface HoloTiltWrapperProps {
    tier: CardTier;
    onClick: () => void;
    children: ReactNode;
}

/**
 * 60fps pointer-tracking 3D tilt wrapper using direct DOM CSS variables (zero React re-renders on hover).
 * Harmoniously wraps a 3D flippable card and drives a dynamic holographic specular sheen inside it.
 */
export const HoloTiltWrapper = ({ onClick, children }: HoloTiltWrapperProps) => {
    const outerRef = useRef<HTMLDivElement>(null);
    const tiltRef = useRef<HTMLDivElement>(null);

    const handleMouseMove = (e: React.MouseEvent<HTMLDivElement>) => {
        const el = outerRef.current;
        const tiltEl = tiltRef.current;
        if (!el || !tiltEl) return;

        const rect = el.getBoundingClientRect();
        const px = (e.clientX - rect.left) / rect.width; // 0..1
        const py = (e.clientY - rect.top) / rect.height; // 0..1
        const rx = (0.5 - py) * 14; // ±7deg
        const ry = (px - 0.5) * 18; // ±9deg

        tiltEl.style.transition = 'transform 80ms ease-out';
        tiltEl.style.transform = `rotateX(${rx.toFixed(2)}deg) rotateY(${ry.toFixed(2)}deg) translateY(-6px) scale3d(1.02, 1.02, 1.02)`;
        el.style.setProperty('--holo-x', `${(px * 100).toFixed(1)}%`);
        el.style.setProperty('--holo-y', `${(py * 100).toFixed(1)}%`);
        el.style.setProperty('--holo-angle', `${Math.round(110 + (px - 0.5) * 90)}deg`);
        el.style.setProperty('--holo-op', '1');
    };

    const handleMouseLeave = () => {
        const el = outerRef.current;
        const tiltEl = tiltRef.current;
        if (!el || !tiltEl) return;

        tiltEl.style.transition = 'transform 420ms cubic-bezier(0.22, 1, 0.36, 1)';
        tiltEl.style.transform = 'rotateX(0deg) rotateY(0deg) translateY(0px) scale3d(1, 1, 1)';
        el.style.setProperty('--holo-op', '0');
    };

    return (
        <div
            ref={outerRef}
            onClick={onClick}
            onMouseMove={handleMouseMove}
            onMouseLeave={handleMouseLeave}
            style={{
                perspective: '1200px',
                ['--holo-x' as string]: '50%',
                ['--holo-y' as string]: '30%',
                ['--holo-angle' as string]: '130deg',
                ['--holo-op' as string]: '0',
            }}
            className="group h-full cursor-pointer select-none"
        >
            <div
                ref={tiltRef}
                style={{ transformStyle: 'preserve-3d', willChange: 'transform' }}
                className="h-full"
            >
                {children}
            </div>
        </div>
    );
};

/**
 * Dynamic cursor-following holographic foil & specular glare overlay.
 * Drop directly inside any Front or Back card surface inside <HoloTiltWrapper>.
 */
export const HoloGlareOverlay = ({ tier }: { tier: CardTier }) => {
    const glareStyle: React.CSSProperties =
        tier === 'legend'
            ? {
                opacity: 'var(--holo-op, 0)',
                backgroundImage:
                    'radial-gradient(circle 220px at var(--holo-x, 50%) var(--holo-y, 30%), rgba(255,255,255,0.34), rgba(103,232,249,0.22) 32%, rgba(232,121,249,0.20) 58%, transparent 80%), linear-gradient(var(--holo-angle, 130deg), transparent 18%, rgba(56,189,248,0.22) 38%, rgba(232,121,249,0.24) 50%, rgba(52,211,153,0.20) 62%, transparent 82%)',
                mixBlendMode: 'screen',
                transition: 'opacity 280ms ease-out',
            }
            : tier === 'gold'
                ? {
                    opacity: 'var(--holo-op, 0)',
                    backgroundImage:
                        'radial-gradient(circle 210px at var(--holo-x, 50%) var(--holo-y, 30%), rgba(254,249,195,0.34), rgba(250,204,21,0.18) 45%, transparent 78%), linear-gradient(var(--holo-angle, 130deg), transparent 28%, rgba(253,224,71,0.22) 50%, transparent 72%)',
                    mixBlendMode: 'screen',
                    transition: 'opacity 280ms ease-out',
                }
                : tier === 'silver'
                    ? {
                        opacity: 'var(--holo-op, 0)',
                        backgroundImage:
                            'radial-gradient(circle 200px at var(--holo-x, 50%) var(--holo-y, 30%), rgba(255,255,255,0.30), rgba(203,213,225,0.14) 45%, transparent 76%)',
                        mixBlendMode: 'screen',
                        transition: 'opacity 280ms ease-out',
                    }
                    : {
                        opacity: 'var(--holo-op, 0)',
                        backgroundImage:
                            'radial-gradient(circle 190px at var(--holo-x, 50%) var(--holo-y, 30%), rgba(254,215,170,0.28), rgba(234,88,12,0.14) 45%, transparent 76%)',
                        mixBlendMode: 'screen',
                        transition: 'opacity 280ms ease-out',
                    };

    return <div className="pointer-events-none absolute inset-0 z-[5] rounded-[1.95rem]" style={glareStyle} />;
};

