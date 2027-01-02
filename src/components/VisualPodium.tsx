import { motion } from 'framer-motion';
import { Crown, Trophy } from 'lucide-react';
import clsx from 'clsx';
import { MiniBibSvg, PodiumMedalSvg } from './TrophyArtworks';

export interface PodiumEntry {
    id: number;
    rank: 1 | 2 | 3;
    firstName: string;
    avatarUrl?: string;
    bibRole?: 'yellow' | 'violet' | 'red' | null;
    bibRoles?: ('yellow' | 'violet' | 'red')[];
    primaryValue: string;
    secondaryValue?: string;
    onClick: () => void;
}

export const VisualPodium = ({
    title,
    subtitle,
    location = 'Feucherolles',
    entries,
}: {
    title: string;
    subtitle?: string;
    location?: string;
    entries: PodiumEntry[];
}) => {
    if (entries.length < 2) return null;

    const first = entries.find(e => e.rank === 1);
    const second = entries.find(e => e.rank === 2);
    const third = entries.find(e => e.rank === 3);

    // Classic Olympic stage order on desktop: [2nd, 1st, 3rd]
    const ordered: { entry: PodiumEntry; stepHeight: string; orderCls: string; delay: number }[] = [];
    if (second) ordered.push({ entry: second, stepHeight: 'sm:min-h-[152px]', orderCls: 'order-2 sm:order-1', delay: 0.08 });
    if (first) ordered.push({ entry: first, stepHeight: 'sm:min-h-[192px]', orderCls: 'order-1 sm:order-2', delay: 0 });
    if (third) ordered.push({ entry: third, stepHeight: 'sm:min-h-[130px]', orderCls: 'order-3 sm:order-3', delay: 0.16 });

    const styleByRank = {
        1: {
            border: 'border-yellow-400/55 border-t-4 border-t-yellow-400 shadow-[0_16px_42px_rgba(250,204,21,0.22)]',
            bg: 'bg-slate-950 bg-[radial-gradient(ellipse_at_top,rgba(250,204,21,0.22),transparent_68%)]',
            stepBg: 'from-yellow-200 via-amber-400 to-yellow-700 text-slate-950 border-t border-yellow-100/70',
            valColor: 'text-yellow-300',
            label: '1er',
        },
        2: {
            border: 'border-slate-300/40 border-t-4 border-t-slate-300 shadow-[0_12px_30px_rgba(148,163,184,0.14)]',
            bg: 'bg-slate-950 bg-[radial-gradient(ellipse_at_top,rgba(226,232,240,0.14),transparent_68%)]',
            stepBg: 'from-slate-100 via-slate-300 to-slate-500 text-slate-950 border-t border-white/70',
            valColor: 'text-slate-100',
            label: '2e',
        },
        3: {
            border: 'border-amber-600/45 border-t-4 border-t-amber-500 shadow-[0_12px_30px_rgba(217,119,6,0.14)]',
            bg: 'bg-slate-950 bg-[radial-gradient(ellipse_at_top,rgba(245,158,11,0.15),transparent_68%)]',
            stepBg: 'from-orange-300 via-amber-600 to-amber-900 text-white border-t border-orange-200/50',
            valColor: 'text-amber-300',
            label: '3e',
        },
    } as const;

    return (
        <section className="relative overflow-hidden rounded-3xl border border-white/10 bg-slate-900/75 p-5 sm:p-6 shadow-2xl">
            {/* Overhead Champion Spotlight Beam */}
            <div
                className="pointer-events-none absolute top-0 left-1/2 -translate-x-1/2 w-96 h-48 opacity-40"
                style={{
                    background: 'conic-gradient(from 180deg at 50% 0%, transparent 145deg, rgba(250,204,21,0.28) 180deg, transparent 215deg)',
                }}
            />
            <div className="pointer-events-none absolute -top-20 left-1/2 -translate-x-1/2 w-80 h-36 rounded-full bg-yellow-500/12 blur-3xl" />

            <div className="relative flex items-center gap-2.5 mb-5">
                <div className="w-8 h-8 rounded-xl bg-yellow-500/15 border border-yellow-400/35 flex items-center justify-center text-yellow-300 shrink-0">
                    <Trophy className="w-4 h-4" />
                </div>
                <div className="min-w-0">
                    <h3 className="text-sm sm:text-base font-black uppercase tracking-wider text-white truncate">
                        {title}
                    </h3>
                    {subtitle && <p className="text-xs text-slate-400 truncate">{subtitle}</p>}
                </div>
            </div>

            <div className="relative grid grid-cols-1 sm:grid-cols-3 items-end gap-4 pt-1">
                {ordered.map(({ entry, stepHeight, orderCls, delay }) => {
                    const st = styleByRank[entry.rank];

                    return (
                        <motion.div
                            key={entry.id}
                            initial={{ opacity: 0, y: 22, scale: 0.97 }}
                            animate={{ opacity: 1, y: 0, scale: 1 }}
                            transition={{ duration: 0.4, delay, ease: [0.22, 1, 0.36, 1] }}
                            onClick={entry.onClick}
                            className={clsx('group cursor-pointer flex flex-col items-center', orderCls)}
                        >
                            {/* Crisp Solid Dark Card (High Contrast) */}
                            <div
                                className={clsx(
                                    'relative w-full rounded-t-2xl rounded-b-lg border px-4 py-5 flex flex-col items-center text-center justify-center gap-2.5 transition-transform duration-300 group-hover:-translate-y-1.5 overflow-hidden',
                                    st.border,
                                    st.bg,
                                    stepHeight
                                )}
                            >
                                {entry.rank === 1 && (
                                    <div className="pointer-events-none absolute -top-10 left-1/2 -translate-x-1/2 w-36 h-24 rounded-full bg-yellow-300/20 blur-2xl" />
                                )}

                                {/* Bespoke 3D Vector Medal (site-colored ribbon) + Optional Photo */}
                                {entry.avatarUrl ? (
                                    <div className="relative">
                                        {entry.rank === 1 && (
                                            <Crown className="w-5 h-5 text-yellow-400 mx-auto mb-1 drop-shadow-[0_0_8px_rgba(250,204,21,0.75)]" />
                                        )}
                                        <img
                                            src={entry.avatarUrl}
                                            alt={entry.firstName}
                                            className="w-14 h-14 rounded-full object-cover border-2 border-white/30 shadow-lg"
                                        />
                                        <div className="absolute -bottom-2 -right-2 drop-shadow-[0_4px_8px_rgba(0,0,0,0.75)]">
                                            <PodiumMedalSvg rank={entry.rank} location={location} size={26} />
                                        </div>
                                    </div>
                                ) : (
                                    <div className="relative flex flex-col items-center">
                                        <PodiumMedalSvg
                                            rank={entry.rank}
                                            location={location}
                                            size={entry.rank === 1 ? 48 : 40}
                                            className="drop-shadow-[0_8px_12px_rgba(0,0,0,0.75)] transition-transform duration-300 group-hover:scale-110"
                                        />
                                    </div>
                                )}

                                {/* Athlete Name + Bespoke Mini Biathlon Bib SVG(s) */}
                                <div className="flex items-center justify-center gap-1.5 max-w-full">
                                    <span
                                        className={clsx(
                                            'font-black tracking-tight truncate',
                                            entry.rank === 1 ? 'text-xl sm:text-2xl' : 'text-lg sm:text-xl',
                                            entry.bibRole === 'yellow'
                                                ? 'text-yellow-400 drop-shadow-[0_0_10px_rgba(250,204,21,0.35)]'
                                                : entry.bibRole === 'violet'
                                                    ? 'text-violet-400 drop-shadow-[0_0_10px_rgba(167,139,250,0.35)]'
                                                    : entry.bibRole === 'red'
                                                        ? 'text-rose-400 drop-shadow-[0_0_10px_rgba(248,113,113,0.35)]'
                                                        : 'text-white'
                                        )}
                                    >
                                        {entry.firstName}
                                    </span>
                                    {(() => {
                                        const bibs = entry.bibRoles && entry.bibRoles.length > 0
                                            ? entry.bibRoles
                                            : entry.bibRole
                                                ? [entry.bibRole]
                                                : [];
                                        if (bibs.length === 0) return null;
                                        return (
                                            <span className="inline-flex items-center gap-0.5 shrink-0">
                                                {bibs.map(b => (
                                                    <MiniBibSvg
                                                        key={b}
                                                        color={b}
                                                        size={17}
                                                        title={
                                                            b === 'yellow'
                                                                ? 'Dossard Jaune'
                                                                : b === 'violet'
                                                                    ? 'Dossard Violet (Leader du Lieu)'
                                                                    : 'Dossard Rouge (Leader Discipline)'
                                                        }
                                                    />
                                                ))}
                                            </span>
                                        );
                                    })()}
                                </div>

                                {/* Chrono & Gap */}
                                <div className="space-y-0.5">
                                    <div
                                        className={clsx(
                                            'font-mono font-black leading-none',
                                            entry.rank === 1 ? 'text-2xl sm:text-3xl' : 'text-xl sm:text-2xl',
                                            st.valColor
                                        )}
                                    >
                                        {entry.primaryValue}
                                    </div>
                                    {entry.secondaryValue && (
                                        <div className="text-xs font-mono text-slate-400">
                                            {entry.secondaryValue}
                                        </div>
                                    )}
                                </div>
                            </div>

                            {/* Brushed Metallic Podium Pedestal Step */}
                            <div
                                className={clsx(
                                    'relative w-[94%] rounded-b-xl bg-gradient-to-r text-center font-mono font-black tracking-widest shadow-lg overflow-hidden',
                                    st.stepBg,
                                    entry.rank === 1 ? 'py-2.5 text-sm' : entry.rank === 2 ? 'py-1.5 text-xs' : 'py-1 text-xs'
                                )}
                            >
                                <div className="pointer-events-none absolute inset-x-0 top-0 h-1/2 bg-gradient-to-b from-white/30 to-transparent" />
                                <span className="relative">#{entry.rank}</span>
                            </div>
                        </motion.div>
                    );
                })}
            </div>
        </section>
    );
};
