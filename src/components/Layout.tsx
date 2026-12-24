import { useState, useEffect } from 'react';
import { NavLink, Outlet, Link, useLocation as useRouteLocation } from 'react-router-dom';
import { LayoutDashboard, Users, Timer, Trophy, MapPin, Menu, X, Star, ChevronDown, Globe, Brain, Sparkles, HelpCircle, Crosshair, Ticket } from 'lucide-react';
import clsx from 'clsx';
import { useLocation } from '../context/LocationContext';
import { useLiveQuery } from 'dexie-react-hooks';
import { db } from '../db/db';
import { SiteAtmosphere, useAtmosphereEnabled } from './SiteAtmosphere';

const NavItem = ({
    to,
    icon: Icon,
    label,
    onClick,
    accent = false,
    ai = false,
    shooting = false
}: {
    to: string;
    icon: React.ElementType;
    label: string;
    onClick?: () => void;
    accent?: boolean;
    ai?: boolean;
    shooting?: boolean;
}) => (
    <NavLink
        to={to}
        onClick={onClick}
        className={({ isActive }) =>
            clsx(
                "flex items-center gap-3 px-4 py-3 rounded-xl transition-all duration-200 group text-sm font-medium",
                isActive
                    ? accent
                        ? "bg-yellow-500 text-slate-950 font-bold shadow-lg shadow-yellow-500/20"
                        : ai
                            ? "bg-gradient-to-r from-violet-600 to-indigo-600 text-white font-bold shadow-lg shadow-violet-600/25"
                            : shooting
                                ? "bg-gradient-to-r from-amber-500 to-orange-500 text-slate-950 font-bold shadow-lg shadow-amber-500/25"
                                : "bg-blue-600 text-white shadow-lg shadow-blue-900/20"
                    : accent
                        ? "text-yellow-400 hover:text-yellow-300 hover:bg-yellow-500/10"
                        : ai
                            ? "text-violet-300 hover:text-white hover:bg-violet-500/15"
                            : shooting
                                ? "text-amber-300 hover:text-amber-200 hover:bg-amber-500/15 border border-amber-500/20"
                                : "text-slate-400 hover:text-white hover:bg-white/5"
            )
        }
    >
        <Icon className="w-5 h-5 shrink-0" />
        <span>{label}</span>
    </NavLink>
);

export const Layout = () => {
    const { location } = useLocation();
    const routeLocation = useRouteLocation();
    const [isSidebarOpen, setIsSidebarOpen] = useState(false);
    const [isEventsOpen, setIsEventsOpen] = useState(false);
    const [isStatsOpen, setIsStatsOpen] = useState(false);
    const [atmosphereEnabled, toggleAtmosphere] = useAtmosphereEnabled();
    const relayEventsCount = useLiveQuery(() => db.events.where('type').equals('relay').count()) ?? 0;
    const hasRelays = relayEventsCount > 0;

    // Close mobile sidebar on route change
    useEffect(() => {
        setIsSidebarOpen(false);
    }, [routeLocation]);

    const isEventsActive = routeLocation.pathname.startsWith('/events');
    const isStatsActive = routeLocation.pathname.startsWith('/stats');

    return (
        <div className="flex h-screen bg-slate-900 text-slate-100 overflow-hidden bg-[url('/biathlon_bg.png')] bg-cover bg-center">
            {/* Dynamic Site-Aware Overlay & Atmosphere */}
            <div
                className={clsx(
                    'absolute inset-0 backdrop-blur-sm transition-colors duration-700',
                    location === 'Meribel'
                        ? 'bg-gradient-to-br from-slate-950/85 via-sky-950/75 to-slate-900/85'
                        : location === 'Le Home'
                            ? 'bg-gradient-to-br from-slate-950/85 via-amber-950/45 to-teal-950/75'
                            : 'bg-slate-900/80'
                )}
            />
            <SiteAtmosphere enabled={atmosphereEnabled} />

            {/* Mobile Navigation Header */}
            <header className="md:hidden fixed top-0 left-0 right-0 z-[100] bg-slate-900/60 backdrop-blur-md border-b border-white/10 p-4 flex items-center justify-between">
                <Link to="/" className="flex items-center gap-2">
                    <div className="w-8 h-8 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-lg flex items-center justify-center">
                        <Trophy className="w-5 h-5 text-white" />
                    </div>
                    <span className="font-bold tracking-tight">BiathlonPro</span>
                </Link>
                <button
                    onClick={() => setIsSidebarOpen(true)}
                    className="p-2 bg-white/5 rounded-lg text-white hover:bg-white/10 transition-colors"
                >
                    <Menu className="w-6 h-6" />
                </button>
            </header>

            {/* Backdrop for Mobile Menu */}
            <div
                className={clsx(
                    "fixed inset-0 z-[100] bg-slate-950/80 backdrop-blur-lg transition-opacity duration-300 md:hidden",
                    isSidebarOpen ? "opacity-100 pointer-events-auto" : "opacity-0 pointer-events-none"
                )}
                onClick={() => setIsSidebarOpen(false)}
            />

            {/* Sidebar / Mobile Menu */}
            <aside className={clsx(
                "fixed inset-y-0 left-0 z-[110] transition-transform duration-500 ease-out",
                "-translate-x-full",
                "md:relative md:translate-x-0 md:z-10",
                isSidebarOpen && "translate-x-0 shadow-2xl shadow-blue-500/20",
                "w-full sm:w-80 md:w-64 h-full border-r border-white/10 bg-slate-900 md:bg-slate-900/40 p-6 flex flex-col"
            )}>
                <div className="flex items-center justify-between mb-8">
                    <Link to="/select-location" className="block group">
                        <div className="flex items-center gap-3 mb-2">
                            <div className="w-11 h-11 bg-gradient-to-br from-blue-500 to-cyan-400 rounded-2xl flex items-center justify-center shadow-lg shadow-blue-500/30 group-hover:scale-110 transition-transform">
                                <Trophy className="w-6 h-6 text-white" />
                            </div>
                            <h1 className="text-xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-white to-slate-400 group-hover:to-white transition-all">
                                BiathlonPro
                            </h1>
                        </div>

                        <div className="flex items-center gap-1.5">
                            <div className="flex items-center gap-2 text-xs font-medium text-slate-300 bg-white/5 py-1.5 px-3.5 rounded-full w-fit border border-white/10 group-hover:border-white/25 transition-colors">
                                <MapPin className={clsx('w-3.5 h-3.5', location === 'Meribel' ? 'text-cyan-300' : location === 'Le Home' ? 'text-amber-300' : 'text-blue-400')} />
                                {location}
                            </div>
                            <button
                                type="button"
                                onClick={(e) => {
                                    e.preventDefault();
                                    e.stopPropagation();
                                    toggleAtmosphere();
                                }}
                                title={atmosphereEnabled ? 'Désactiver ambiance & particules' : 'Activer ambiance & particules du site'}
                                className={clsx(
                                    'px-2.5 py-1.5 rounded-full text-xs border transition-all cursor-pointer',
                                    atmosphereEnabled
                                        ? 'bg-cyan-500/15 border-cyan-400/35 text-cyan-200 hover:bg-cyan-500/25'
                                        : 'bg-white/5 border-white/10 text-slate-500 hover:text-slate-300'
                                )}
                            >
                                {location === 'Meribel' ? '❄️' : location === 'Le Home' ? '🌊' : '✨'}
                            </button>
                        </div>
                    </Link>

                    <button
                        onClick={() => setIsSidebarOpen(false)}
                        className="md:hidden p-3 text-slate-400 hover:text-white hover:bg-white/10 rounded-2xl transition-all"
                        aria-label="Close Menu"
                    >
                        <X className="w-7 h-7" />
                    </button>
                </div>

                <nav className="flex-1 space-y-1.5 overflow-y-auto pr-1 custom-scrollbar">
                    <NavItem to="/" icon={LayoutDashboard} label="Tableau de bord" onClick={() => setIsSidebarOpen(false)} />
                    <NavItem to="/competitors" icon={Users} label="Concurrents" onClick={() => setIsSidebarOpen(false)} />

                    {/* Dropdown Événements */}
                    <div className="pt-2">
                        <button
                            type="button"
                            onClick={() => setIsEventsOpen(prev => !prev)}
                            className={clsx(
                                "w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium",
                                isEventsActive && !isEventsOpen
                                    ? "bg-blue-600/20 text-blue-300 border border-blue-500/30"
                                    : "text-slate-300 hover:text-white hover:bg-white/5"
                            )}
                        >
                            <span className="flex items-center gap-3">
                                <Timer className="w-5 h-5" />
                                <span>Événements</span>
                            </span>
                            <ChevronDown
                                className={clsx(
                                    "w-4 h-4 text-slate-400 transition-transform duration-200",
                                    isEventsOpen && "rotate-180 text-white"
                                )}
                            />
                        </button>

                        {isEventsOpen && (
                            <div className="mt-1 ml-3 pl-3 border-l border-white/10 space-y-1">
                                <NavItem to="/events/sprint" icon={Timer} label="Sprint" onClick={() => setIsSidebarOpen(false)} />
                                <NavItem to="/events/pursuit" icon={Timer} label="Poursuite" onClick={() => setIsSidebarOpen(false)} />
                                {hasRelays && <NavItem to="/events/relay" icon={Timer} label="Relais" onClick={() => setIsSidebarOpen(false)} />}
                                <NavItem to="/events/individual" icon={Timer} label="Individuel" onClick={() => setIsSidebarOpen(false)} />
                            </div>
                        )}
                    </div>

                    {/* Dropdown Statistiques */}
                    <div>
                        <button
                            type="button"
                            onClick={() => setIsStatsOpen(prev => !prev)}
                            className={clsx(
                                "w-full flex items-center justify-between px-4 py-3 rounded-xl transition-all duration-200 text-sm font-medium",
                                isStatsActive && !isStatsOpen
                                    ? "bg-blue-600/20 text-blue-300 border border-blue-500/30"
                                    : "text-slate-300 hover:text-white hover:bg-white/5"
                            )}
                        >
                            <span className="flex items-center gap-3">
                                <Trophy className="w-5 h-5" />
                                <span>Statistiques</span>
                            </span>
                            <ChevronDown
                                className={clsx(
                                    "w-4 h-4 text-slate-400 transition-transform duration-200",
                                    isStatsOpen && "rotate-180 text-white"
                                )}
                            />
                        </button>

                        {isStatsOpen && (
                            <div className="mt-1 ml-3 pl-3 border-l border-white/10 space-y-1">
                                <NavItem to="/stats/general" icon={Trophy} label="Général" onClick={() => setIsSidebarOpen(false)} />
                                <div className="border-t border-white/5 my-1.5" />
                                <NavItem to="/stats/sprint" icon={Trophy} label="Sprint" onClick={() => setIsSidebarOpen(false)} />
                                <NavItem to="/stats/pursuit" icon={Trophy} label="Poursuite" onClick={() => setIsSidebarOpen(false)} />
                                {hasRelays && <NavItem to="/stats/relay" icon={Trophy} label="Relais" onClick={() => setIsSidebarOpen(false)} />}
                                <NavItem to="/stats/individual" icon={Trophy} label="Individuel" onClick={() => setIsSidebarOpen(false)} />
                            </div>
                        )}
                    </div>

                    {/* Super Classement Général & IA */}
                    <div className="pt-2 space-y-1">
                        <NavItem
                            to="/global-rankings"
                            icon={Globe}
                            label="Super Classement Général"
                            accent
                            onClick={() => setIsSidebarOpen(false)}
                        />
                        <NavItem
                            to="/ai-predictions"
                            icon={Brain}
                            label="IA & Prédictions"
                            ai
                            onClick={() => setIsSidebarOpen(false)}
                        />
                        <NavItem
                            to="/parions"
                            icon={Ticket}
                            label="Parions Biathlon"
                            onClick={() => setIsSidebarOpen(false)}
                        />
                    </div>

                    {/* Archives */}
                    <div className="pt-4 pb-2">
                        <div className="px-4 text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                            Archives
                        </div>
                        <div className="space-y-1">
                            <NavItem to="/hall-of-fame" icon={Star} label="Palmarès & Records" onClick={() => setIsSidebarOpen(false)} />
                            <NavItem to="/globes" icon={Trophy} label="Tableau des Globes" onClick={() => setIsSidebarOpen(false)} />
                            <NavItem to="/cards" icon={Sparkles} label="Cartes & Trophées" onClick={() => setIsSidebarOpen(false)} />
                            <NavItem to="/quiz" icon={HelpCircle} label="Quiz Biathlon" onClick={() => setIsSidebarOpen(false)} />
                        </div>
                    </div>
                </nav>

                <div className="pt-4 mt-2 border-t border-white/10">
                    <NavItem to="/shooting" icon={Crosshair} label="Concours de Tir" shooting onClick={() => setIsSidebarOpen(false)} />
                </div>
            </aside>

            {/* Main Content */}
            <main className="relative z-10 flex-1 overflow-auto pt-20 md:pt-0">
                <div
                    className={clsx(
                        'mx-auto',
                        routeLocation.pathname.startsWith('/competitors/')
                            ? 'w-full max-w-[1680px] px-4 sm:px-6 lg:px-8 py-4 sm:py-8'
                            : 'container p-4 sm:p-10 max-w-7xl'
                    )}
                >
                    <Outlet />
                </div>
            </main>
        </div>
    );
};
