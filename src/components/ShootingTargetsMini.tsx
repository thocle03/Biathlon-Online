import clsx from 'clsx';
import type { Race, ShootingScore } from '../db/db';

function getTargetArray(score?: ShootingScore): boolean[] {
    if (score?.targets && score.targets.length === 5) {
        return score.targets;
    }
    const errs = Math.max(0, Math.min(5, score?.errors || 0));
    const hits = 5 - errs;
    return Array.from({ length: 5 }, (_, i) => i < hits);
}

const PostureIcon = ({ isProne, compact }: { isProne: boolean; compact?: boolean }) => (
    <svg
        width={compact ? 11 : 13}
        height={compact ? 9 : 10}
        viewBox="0 0 16 12"
        fill="none"
        className="shrink-0"
        aria-hidden="true"
    >
        {isProne ? (
            <>
                {/* Prone Silhouette (Couché) */}
                <path d="M1.5 9.5 H14.5" stroke="currentColor" strokeOpacity="0.45" strokeWidth="1.2" strokeLinecap="round" />
                <circle cx="9.2" cy="4.4" r="1.4" fill="currentColor" />
                <path d="M2.5 8.6 L7.5 6.8 L10.2 6.8 L14.5 5.4" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
            </>
        ) : (
            <>
                {/* Standing Silhouette (Debout) */}
                <circle cx="5.6" cy="2.3" r="1.4" fill="currentColor" />
                <path d="M5.6 4.1 V8.2 L3.8 11 M5.6 8.2 L7.2 11" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" strokeLinejoin="round" />
                <path d="M5.6 5.4 L10.2 5.4 L14.2 4.3" stroke="currentColor" strokeWidth="1.4" strokeLinecap="round" />
            </>
        )}
    </svg>
);

const MiniRackRow = ({
    label,
    score,
    compact,
}: {
    label: string;
    score?: ShootingScore;
    compact?: boolean;
}) => {
    const targets = getTargetArray(score);
    const hits = targets.filter(Boolean).length;
    const isExact = Boolean(score?.targets && score.targets.length === 5);
    const isProne = label.startsWith('C');
    const isClean = hits === 5;

    return (
        <div
            title={`${isProne ? 'Couché' : 'Debout'} (${label}) : ${hits}/5${isExact ? ' (cibles exactes 1–5)' : ''}`}
            className={clsx(
                'inline-flex items-center gap-1.5 rounded-md bg-gradient-to-b from-slate-800 via-slate-900 to-slate-950 border shadow-[inset_0_1px_0_rgba(255,255,255,0.12),0_2px_6px_rgba(0,0,0,0.65)]',
                isClean ? 'border-emerald-400/45' : 'border-slate-600/60',
                compact ? 'px-1.5 py-[3px]' : 'px-2 py-1'
            )}
        >
            {/* Broadcast TV Posture Indicator */}
            <span
                className={clsx(
                    'inline-flex items-center gap-0.5 font-mono font-black rounded px-1 py-[1px] border',
                    isProne
                        ? 'text-cyan-300 bg-cyan-500/10 border-cyan-400/25'
                        : 'text-amber-300 bg-amber-500/10 border-amber-400/25',
                    compact ? 'text-[7.5px]' : 'text-[8.5px]'
                )}
            >
                <PostureIcon isProne={isProne} compact={compact} />
                <span>{label}</span>
            </span>

            {/* Machined Metallic 5-Target Port Rack */}
            <div
                className={clsx(
                    'flex items-center rounded bg-slate-950/95 border border-black/80 shadow-[inset_0_1px_4px_rgba(0,0,0,0.95)]',
                    compact ? 'gap-[3px] px-1 py-[2px]' : 'gap-1 px-1.5 py-[3px]'
                )}
            >
                {targets.map((hit, idx) => (
                    <span
                        key={idx}
                        className={clsx(
                            'relative rounded-full flex items-center justify-center transition-transform',
                            compact ? 'w-[9px] h-[9px]' : 'w-[11px] h-[11px]',
                            hit
                                ? 'bg-gradient-to-br from-white via-slate-100 to-slate-300 ring-1 ring-white/90 shadow-[0_0_6px_rgba(255,255,255,0.85)]'
                                : 'bg-slate-950 ring-[1.5px] ring-rose-500/90 shadow-[inset_0_1px_3px_rgba(0,0,0,0.95),0_0_4px_rgba(244,63,94,0.45)]'
                        )}
                    >
                        {hit ? (
                            <span className="w-[3px] h-[2px] rounded-full bg-white -translate-y-[1.5px] -translate-x-[1px] opacity-90" />
                        ) : (
                            <span className={clsx('rounded-full bg-rose-500/90', compact ? 'w-[3px] h-[3px]' : 'w-[4px] h-[4px]')} />
                        )}
                    </span>
                ))}
            </div>
        </div>
    );
};

export const ShootingTargetsMini = ({
    race,
    isIndividual,
    standingOnly = false,
    shortIndividual = false,
    compact = false,
    showTotal = true,
}: {
    race: Race;
    isIndividual: boolean;
    standingOnly?: boolean;
    shortIndividual?: boolean;
    compact?: boolean;
    showTotal?: boolean;
}) => {
    const stages = isIndividual
        ? shortIndividual
            ? [
                { label: 'C1', score: race.shooting1 },
                { label: 'D1', score: race.shooting2 },
                { label: 'C2', score: race.shooting3 },
                { label: 'D2', score: race.shooting4 },
            ]
            : [
                { label: standingOnly ? 'D1' : 'C', score: race.shooting1 },
                { label: standingOnly ? 'D2' : 'C', score: race.shooting2 },
                { label: standingOnly ? 'D3' : 'D', score: race.shooting3 },
                { label: standingOnly ? 'D4' : 'D', score: race.shooting4 },
            ]
        : [
            { label: standingOnly ? 'D1' : 'C', score: race.shooting1 },
            { label: standingOnly ? 'D2' : 'D', score: race.shooting2 },
        ];

    const totalShots = stages.length * 5;
    const totalErrors = stages.reduce((acc, s) => acc + (s.score?.errors || 0), 0);
    const totalHits = Math.max(0, totalShots - totalErrors);

    return (
        <div className="inline-flex flex-col items-center gap-1">
            {showTotal && (
                <div
                    className={clsx(
                        'font-mono font-black leading-none',
                        compact ? 'text-[11px]' : 'text-xs',
                        totalErrors === 0 ? 'text-emerald-400' : totalErrors <= 2 ? 'text-cyan-300' : 'text-rose-400'
                    )}
                >
                    {totalHits}/{totalShots}
                </div>
            )}
            <div className={clsx('grid gap-1', isIndividual ? 'grid-cols-2' : 'grid-cols-1')}>
                {stages.map((st, idx) => (
                    <MiniRackRow key={idx} label={st.label} score={st.score} compact={compact} />
                ))}
            </div>
        </div>
    );
};

