import { useQuery } from '@tanstack/react-query'
import { wardsApi } from '../../lib/api'
import { Link } from 'react-router-dom'
import { useState } from 'react'
import { Trophy, ChevronUp, ChevronDown, Twitter, Share2, ExternalLink, Minus } from 'lucide-react'

const SORT_OPTIONS = [
    { key: 'open_issues', label: 'Open Issues', desc: true },
    { key: 'resolution_rate', label: 'Resolution Rate', desc: false },
    { key: 'avg_resolution_days', label: 'Avg Days', desc: true },
    { key: 'total_reports', label: 'Total Reports', desc: true },
]

function ScoreBadge({ score }) {
    const color = score >= 70 ? 'text-green-400 bg-green-500/20' :
        score >= 40 ? 'text-amber-400 bg-amber-500/20' :
            'text-red-400 bg-red-500/20'
    return (
        <span className={`badge ${color} font-bold tabular-nums`}>
            {score ?? '—'}
        </span>
    )
}

function RankBadge({ rank }) {
    if (rank === 1) return <span className="text-2xl">🥇</span>
    if (rank === 2) return <span className="text-2xl">🥈</span>
    if (rank === 3) return <span className="text-2xl">🥉</span>
    return <span className="text-sm font-bold text-slate-500 w-8 text-center">#{rank}</span>
}

export default function PublicLeaderboard() {
    const [sortBy, setSortBy] = useState('open_issues')
    const [sortDesc, setSortDesc] = useState(true)

    const { data, isLoading, error } = useQuery({
        queryKey: ['leaderboard'],
        queryFn: () => wardsApi.getLeaderboard().then(r => r.data),
        staleTime: 60000,
    })

    const wards = data?.wards || data || []

    const sorted = [...wards].sort((a, b) => {
        const aVal = a[sortBy] ?? 0
        const bVal = b[sortBy] ?? 0
        return sortDesc ? bVal - aVal : aVal - bVal
    })

    const handleSort = (key) => {
        const opt = SORT_OPTIONS.find(o => o.key === key)
        if (sortBy === key) {
            setSortDesc(!sortDesc)
        } else {
            setSortBy(key)
            setSortDesc(opt?.desc ?? true)
        }
    }

    const SortIcon = ({ k }) => {
        if (sortBy !== k) return <Minus className="w-3 h-3 opacity-30" />
        return sortDesc ? <ChevronDown className="w-3.5 h-3.5 text-brand-400" /> : <ChevronUp className="w-3.5 h-3.5 text-brand-400" />
    }

    const shareWard = (ward) => {
        const text = encodeURIComponent(
            `Ward ${ward.ward_number} (${ward.ward_name}) has ${ward.open_issues} open civic issues in Bengaluru. Check the Namma Fix leaderboard! 🏙️ #NammaFix #BengaluruCivic`
        )
        window.open(`https://twitter.com/intent/tweet?text=${text}`, '_blank')
    }

    return (
        <div className="max-w-6xl mx-auto animate-fade-in">
            {/* Header */}
            <div className="mb-8 text-center">
                <div className="inline-flex items-center gap-2 px-4 py-2 glass rounded-full text-sm text-brand-400 mb-4">
                    <Trophy className="w-4 h-4" />
                    Public Accountability Dashboard
                </div>
                <h1 className="font-display text-4xl font-bold text-slate-100 mb-3">
                    Ward <span className="text-gradient">Leaderboard</span>
                </h1>
                <p className="text-slate-400 max-w-xl mx-auto">
                    Track civic issue resolution across all Bengaluru wards. Hold your councillor accountable.
                </p>
            </div>

            {isLoading ? (
                <div className="card animate-pulse h-96" />
            ) : error ? (
                <div className="card text-center py-16">
                    <p className="text-red-400">Failed to load leaderboard</p>
                </div>
            ) : wards.length === 0 ? (
                <div className="card text-center py-16">
                    <div className="text-5xl mb-4">🏆</div>
                    <p className="text-slate-300 font-semibold">No ward data yet</p>
                    <p className="text-slate-500 text-sm">Start reporting issues to populate the leaderboard</p>
                </div>
            ) : (
                <>
                    {/* Summary stats */}
                    <div className="grid grid-cols-3 gap-4 mb-6">
                        {[
                            { label: 'Total Wards', value: wards.length },
                            { label: 'Open Issues', value: wards.reduce((s, w) => s + (w.open_issues || 0), 0) },
                            { label: 'Resolved Issues', value: wards.reduce((s, w) => s + (w.resolved || 0), 0) },
                        ].map(({ label, value }) => (
                            <div key={label} className="card text-center py-4">
                                <p className="text-2xl font-bold text-gradient">{value}</p>
                                <p className="text-sm text-slate-500">{label}</p>
                            </div>
                        ))}
                    </div>

                    {/* Table */}
                    <div className="card p-0 overflow-hidden">
                        <div className="overflow-x-auto">
                            <table className="w-full">
                                <thead>
                                    <tr className="border-b border-slate-700/60">
                                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Rank</th>
                                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide">Ward</th>
                                        <th className="px-4 py-3 text-left text-xs font-semibold text-slate-500 uppercase tracking-wide hidden md:table-cell">Councillor</th>
                                        {SORT_OPTIONS.map(opt => (
                                            <th
                                                key={opt.key}
                                                className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide cursor-pointer hover:text-slate-300 transition-colors"
                                                onClick={() => handleSort(opt.key)}
                                            >
                                                <div className="flex items-center justify-end gap-1">
                                                    {opt.label}
                                                    <SortIcon k={opt.key} />
                                                </div>
                                            </th>
                                        ))}
                                        <th className="px-4 py-3 text-right text-xs font-semibold text-slate-500 uppercase tracking-wide">Score</th>
                                        <th className="px-4 py-3" />
                                    </tr>
                                </thead>
                                <tbody>
                                    {sorted.map((ward, idx) => (
                                        <tr
                                            key={ward.ward_number || idx}
                                            className="border-b border-slate-700/30 hover:bg-slate-800/40 transition-colors group"
                                        >
                                            <td className="px-4 py-3">
                                                <RankBadge rank={idx + 1} />
                                            </td>
                                            <td className="px-4 py-3">
                                                <div>
                                                    <Link
                                                        to={`/ward/${ward.ward_number}`}
                                                        className="font-semibold text-slate-200 hover:text-brand-400 transition-colors text-sm"
                                                    >
                                                        Ward {ward.ward_number}
                                                    </Link>
                                                    <p className="text-xs text-slate-500 truncate max-w-32">{ward.ward_name}</p>
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 hidden md:table-cell">
                                                <div className="flex items-center gap-1.5">
                                                    <span className="text-sm text-slate-400 truncate max-w-32">{ward.councillor_name || '—'}</span>
                                                    {ward.councillor_twitter && (
                                                        <a
                                                            href={`https://twitter.com/${ward.councillor_twitter.replace('@', '')}`}
                                                            target="_blank"
                                                            rel="noopener noreferrer"
                                                            className="text-sky-400 hover:text-sky-300 flex-shrink-0"
                                                        >
                                                            <Twitter className="w-3.5 h-3.5" />
                                                        </a>
                                                    )}
                                                </div>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <span className={`text-sm font-bold tabular-nums ${(ward.open_issues || 0) > 20 ? 'text-red-400' : 'text-slate-300'}`}>
                                                    {ward.open_issues ?? 0}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <span className={`text-sm font-semibold tabular-nums ${(ward.resolution_rate || 0) >= 70 ? 'text-green-400' :
                                                        (ward.resolution_rate || 0) >= 40 ? 'text-amber-400' : 'text-red-400'
                                                    }`}>
                                                    {ward.resolution_rate != null ? `${ward.resolution_rate}%` : '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <span className="text-sm text-slate-400 tabular-nums">
                                                    {ward.avg_resolution_days != null ? `${Math.round(ward.avg_resolution_days)}d` : '—'}
                                                </span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <span className="text-sm text-slate-400 tabular-nums">{ward.total_reports ?? 0}</span>
                                            </td>
                                            <td className="px-4 py-3 text-right">
                                                <ScoreBadge score={ward.score} />
                                            </td>
                                            <td className="px-4 py-3">
                                                <div className="flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                                                    <Link
                                                        to={`/ward/${ward.ward_number}`}
                                                        className="p-1.5 glass glass-hover rounded-lg text-slate-500 hover:text-brand-400"
                                                    >
                                                        <ExternalLink className="w-3.5 h-3.5" />
                                                    </Link>
                                                    <button
                                                        onClick={() => shareWard(ward)}
                                                        className="p-1.5 glass glass-hover rounded-lg text-slate-500 hover:text-sky-400"
                                                    >
                                                        <Share2 className="w-3.5 h-3.5" />
                                                    </button>
                                                </div>
                                            </td>
                                        </tr>
                                    ))}
                                </tbody>
                            </table>
                        </div>
                    </div>
                </>
            )}
        </div>
    )
}
