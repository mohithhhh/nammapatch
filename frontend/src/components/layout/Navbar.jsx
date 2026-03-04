import { Link, useLocation, useNavigate } from 'react-router-dom'
import { MapPin, AlertCircle, Map, BarChart2, Trophy, Plus, LogIn, LogOut, User, Wifi } from 'lucide-react'
import { useAuth } from '../../hooks/useAuth'
import { useState } from 'react'

const NAV_LINKS = [
    { to: '/', icon: AlertCircle, label: 'Feed' },
    { to: '/map', icon: Map, label: 'Map' },
    { to: '/leaderboard', icon: Trophy, label: 'Leaderboard' },
]

export default function Navbar({ liveCount }) {
    const { user, signInWithGoogle, signOut, loading } = useAuth()
    const location = useLocation()
    const navigate = useNavigate()
    const [userMenuOpen, setUserMenuOpen] = useState(false)

    const isActive = (to) => {
        if (to === '/') return location.pathname === '/'
        return location.pathname.startsWith(to)
    }

    const handleAuth = async () => {
        if (user) {
            setUserMenuOpen(!userMenuOpen)
        } else {
            try {
                await signInWithGoogle()
            } catch (e) {
                console.error(e)
            }
        }
    }

    return (
        <nav className="sticky top-0 z-50 border-b border-slate-700/50 bg-slate-950/80 backdrop-blur-xl">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
                <div className="flex items-center justify-between h-16">
                    {/* Logo */}
                    <Link to="/" className="flex items-center gap-2.5 group">
                        <div className="relative">
                            <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-saffron-400 to-brand-500 flex items-center justify-center shadow-lg shadow-saffron-500/30 group-hover:shadow-saffron-500/50 transition-all duration-300">
                                <MapPin className="w-5 h-5 text-white" strokeWidth={2.5} />
                            </div>
                            {liveCount > 0 && (
                                <span className="absolute -top-1 -right-1 w-3 h-3 bg-green-400 rounded-full border-2 border-slate-950 animate-pulse" />
                            )}
                        </div>
                        <div className="hidden sm:block">
                            <span className="font-display font-bold text-xl text-gradient">Namma Fix</span>
                            <p className="text-xs text-slate-500 leading-none -mt-0.5">Fix Bengaluru Together</p>
                        </div>
                    </Link>

                    {/* Nav Links */}
                    <div className="flex items-center gap-1">
                        {NAV_LINKS.map(({ to, icon: Icon, label }) => (
                            <Link
                                key={to}
                                to={to}
                                className={`flex items-center gap-1.5 px-3 py-2 rounded-lg text-sm font-medium transition-all duration-200 ${isActive(to)
                                        ? 'bg-brand-500/20 text-brand-400'
                                        : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                                    }`}
                            >
                                <Icon className="w-4 h-4" />
                                <span className="hidden sm:inline">{label}</span>
                            </Link>
                        ))}
                    </div>

                    {/* Right: Live indicator + Report + Auth */}
                    <div className="flex items-center gap-3">
                        {liveCount > 0 && (
                            <div className="hidden md:flex items-center gap-1.5 text-xs text-green-400">
                                <Wifi className="w-3 h-3 animate-pulse" />
                                <span>{liveCount} live</span>
                            </div>
                        )}

                        <button
                            onClick={() => navigate('/report')}
                            className="btn-primary text-sm py-2"
                        >
                            <Plus className="w-4 h-4" />
                            <span className="hidden sm:inline">Report</span>
                        </button>

                        <div className="relative">
                            {loading ? (
                                <div className="w-9 h-9 rounded-lg bg-slate-800 animate-pulse" />
                            ) : user ? (
                                <>
                                    <button
                                        onClick={handleAuth}
                                        className="flex items-center gap-2 px-3 py-2 glass glass-hover rounded-lg text-sm"
                                    >
                                        {user.user_metadata?.avatar_url ? (
                                            <img
                                                src={user.user_metadata.avatar_url}
                                                alt={user.user_metadata.full_name}
                                                className="w-6 h-6 rounded-full"
                                            />
                                        ) : (
                                            <User className="w-4 h-4 text-slate-400" />
                                        )}
                                        <span className="hidden sm:inline text-slate-300 max-w-24 truncate">
                                            {user.user_metadata?.full_name?.split(' ')[0] || 'Me'}
                                        </span>
                                    </button>
                                    {userMenuOpen && (
                                        <div className="absolute right-0 mt-2 w-48 glass rounded-xl py-1 shadow-xl border border-slate-700/50 z-50">
                                            <div className="px-4 py-2 border-b border-slate-700/50">
                                                <p className="text-sm font-medium text-slate-200 truncate">{user.user_metadata?.full_name}</p>
                                                <p className="text-xs text-slate-500 truncate">{user.email}</p>
                                            </div>
                                            <button
                                                onClick={() => { signOut(); setUserMenuOpen(false) }}
                                                className="flex items-center gap-2 w-full px-4 py-2 text-sm text-red-400 hover:bg-slate-700/50 transition-colors"
                                            >
                                                <LogOut className="w-4 h-4" />
                                                Sign Out
                                            </button>
                                        </div>
                                    )}
                                </>
                            ) : (
                                <button
                                    onClick={handleAuth}
                                    className="btn-secondary text-sm py-2"
                                >
                                    <LogIn className="w-4 h-4" />
                                    <span className="hidden sm:inline">Sign In</span>
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            </div>
        </nav>
    )
}
