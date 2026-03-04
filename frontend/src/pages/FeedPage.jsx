import { useState } from 'react'
import ReportFeed from '../components/reports/ReportFeed'
import { useAuth } from '../hooks/useAuth'
import { LogIn, X, Zap } from 'lucide-react'

export default function FeedPage() {
    const { user, signInWithGoogle } = useAuth()
    const [showAuthModal, setShowAuthModal] = useState(false)

    const handleAuthRequired = () => {
        if (!user) setShowAuthModal(true)
    }

    return (
        <div className="max-w-2xl mx-auto">
            {/* Hero banner */}
            <div className="mb-6 p-5 rounded-2xl bg-gradient-to-r from-brand-900/60 via-slate-800/60 to-saffron-900/30 border border-slate-700/50">
                <div className="flex items-center gap-2 mb-1">
                    <Zap className="w-4 h-4 text-saffron-400" />
                    <span className="text-sm font-semibold text-saffron-400">Live Civic Feed</span>
                </div>
                <h1 className="font-display text-2xl font-bold text-slate-100 mb-1">
                    Bengaluru Issues
                </h1>
                <p className="text-slate-400 text-sm">
                    Community-reported civic issues. Upvote to escalate, track resolution by ward.
                </p>
            </div>

            <ReportFeed onAuthRequired={handleAuthRequired} />

            {/* Auth Modal */}
            {showAuthModal && (
                <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/80 backdrop-blur-sm">
                    <div className="card max-w-sm w-full text-center animate-slide-up">
                        <button
                            onClick={() => setShowAuthModal(false)}
                            className="absolute top-4 right-4 text-slate-500 hover:text-slate-300"
                        >
                            <X className="w-5 h-5" />
                        </button>
                        <div className="text-5xl mb-4">🏙️</div>
                        <h2 className="font-display text-xl font-bold mb-2">Sign in to interact</h2>
                        <p className="text-slate-400 text-sm mb-6">
                            Sign in with Google to upvote issues and escalate complaints to BBMP/BESCOM/BWSSB.
                        </p>
                        <button
                            onClick={() => { signInWithGoogle(); setShowAuthModal(false) }}
                            className="btn-primary w-full justify-center"
                        >
                            <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4" />
                            Continue with Google
                        </button>
                    </div>
                </div>
            )}
        </div>
    )
}
