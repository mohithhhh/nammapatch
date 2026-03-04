import { useQuery } from '@tanstack/react-query'
import { useParams, Link } from 'react-router-dom'
import { wardsApi } from '../../lib/api'
import {
    BarChart, Bar, XAxis, YAxis, Tooltip, ResponsiveContainer, Cell
} from 'recharts'
import {
    Twitter, Mail, User, CheckCircle, Clock, AlertCircle, BarChart2, TrendingUp
} from 'lucide-react'
import { ISSUE_TYPES } from '../../lib/constants'

function GaugeChart({ percent, label }) {
    const r = 64
    const circ = 2 * Math.PI * r
    const dashoffset = circ * (1 - Math.min(percent / 100, 1))
    const color = percent >= 70 ? '#22c55e' : percent >= 40 ? '#f59e0b' : '#ef4444'

    return (
        <div className="flex flex-col items-center">
            <svg width="160" height="100" viewBox="0 0 160 100">
                <path
                    d={`M 16 92 A ${r} ${r} 0 0 1 144 92`}
                    fill="none" stroke="#1e293b" strokeWidth="16" strokeLinecap="round"
                />
                <path
                    d={`M 16 92 A ${r} ${r} 0 0 1 144 92`}
                    fill="none" stroke={color} strokeWidth="16" strokeLinecap="round"
                    strokeDasharray={circ * 0.5}
                    strokeDashoffset={circ * 0.5 * (1 - Math.min(percent / 100, 1))}
                    style={{ transition: 'stroke-dashoffset 1s ease', transform: 'rotate(0deg)' }}
                />
                <text x="80" y="85" textAnchor="middle" fill="white" fontSize="22" fontWeight="bold">
                    {Math.round(percent)}%
                </text>
            </svg>
            <p className="text-sm text-slate-400">{label}</p>
        </div>
    )
}

export default function WardDashboard() {
    const { wardNumber } = useParams()

    const { data, isLoading, error } = useQuery({
        queryKey: ['ward', wardNumber],
        queryFn: () => wardsApi.getDashboard(wardNumber).then(r => r.data),
    })

    if (isLoading) {
        return (
            <div className="max-w-4xl mx-auto space-y-6">
                {[1, 2, 3].map(i => (
                    <div key={i} className="card animate-pulse h-40" />
                ))}
            </div>
        )
    }

    if (error || !data) {
        return (
            <div className="card text-center py-16 max-w-md mx-auto">
                <p className="text-red-400 mb-2">Ward not found</p>
                <Link to="/leaderboard" className="btn-secondary text-sm">View Leaderboard</Link>
            </div>
        )
    }

    const { ward, stats, top_issue_types = [] } = data
    const resolutionRate = stats?.total > 0 ? Math.round((stats.resolved / stats.total) * 100) : 0
    const chartData = top_issue_types.map(item => ({
        name: ISSUE_TYPES[item.type]?.emoji + ' ' + (ISSUE_TYPES[item.type]?.label || item.type),
        count: item.count,
        color: ISSUE_TYPES[item.type]?.color || '#0ea5e9',
    }))

    return (
        <div className="max-w-4xl mx-auto space-y-5 animate-fade-in">
            {/* Header */}
            <div className="card">
                <div className="flex items-start justify-between flex-wrap gap-4">
                    <div>
                        <div className="flex items-center gap-2 text-sm text-slate-500 mb-1">
                            <Link to="/leaderboard" className="hover:text-slate-300">Leaderboard</Link>
                            <span>/</span>
                            <span className="text-slate-300">Ward {wardNumber}</span>
                        </div>
                        <h1 className="font-display text-3xl font-bold text-slate-100">
                            Ward {wardNumber}
                        </h1>
                        <p className="text-slate-400 mt-1">{ward?.ward_name || 'Bengaluru Ward'}</p>
                    </div>

                    {/* Councillor Card */}
                    {ward?.councillor_name && (
                        <div className="glass rounded-xl p-4 min-w-0">
                            <div className="flex items-center gap-3 mb-3">
                                <div className="w-10 h-10 rounded-full bg-gradient-to-br from-brand-400 to-saffron-400 flex items-center justify-center">
                                    <User className="w-5 h-5 text-white" />
                                </div>
                                <div>
                                    <p className="font-semibold text-slate-200">{ward.councillor_name}</p>
                                    <p className="text-xs text-slate-500">Ward Councillor</p>
                                </div>
                            </div>
                            <div className="flex gap-2">
                                {ward.councillor_twitter && (
                                    <a
                                        href={`https://twitter.com/${ward.councillor_twitter.replace('@', '')}`}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="btn-secondary text-xs py-1.5 px-3"
                                    >
                                        <Twitter className="w-3.5 h-3.5" />
                                        Twitter
                                    </a>
                                )}
                                {ward.engineering_officer_email && (
                                    <a
                                        href={`mailto:${ward.engineering_officer_email}`}
                                        className="btn-secondary text-xs py-1.5 px-3"
                                    >
                                        <Mail className="w-3.5 h-3.5" />
                                        Email
                                    </a>
                                )}
                            </div>
                        </div>
                    )}
                </div>
            </div>

            {/* Stats Grid */}
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                {[
                    { icon: BarChart2, label: 'Total Issues', value: stats?.total || 0, color: 'text-brand-400' },
                    { icon: AlertCircle, label: 'Open', value: stats?.open || 0, color: 'text-red-400' },
                    { icon: Clock, label: 'In Progress', value: stats?.in_progress || 0, color: 'text-amber-400' },
                    { icon: CheckCircle, label: 'Resolved', value: stats?.resolved || 0, color: 'text-green-400' },
                ].map(({ icon: Icon, label, value, color }) => (
                    <div key={label} className="card text-center">
                        <Icon className={`w-5 h-5 mx-auto mb-2 ${color}`} />
                        <p className={`text-2xl font-bold ${color}`}>{value}</p>
                        <p className="text-xs text-slate-500">{label}</p>
                    </div>
                ))}
            </div>

            {/* Resolution Rate + Avg Days */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-5">
                <div className="card flex flex-col items-center py-6">
                    <GaugeChart percent={resolutionRate} label="Resolution Rate" />
                    {stats?.avg_resolution_days != null && (
                        <p className="text-sm text-slate-500 mt-2">
                            Avg resolution: <span className="text-slate-300 font-semibold">{Math.round(stats.avg_resolution_days)} days</span>
                        </p>
                    )}
                </div>

                {/* Top Issues Chart */}
                <div className="card">
                    <h3 className="font-semibold text-slate-300 mb-4 flex items-center gap-2">
                        <TrendingUp className="w-4 h-4 text-brand-400" />
                        Top Issue Types
                    </h3>
                    {chartData.length > 0 ? (
                        <ResponsiveContainer width="100%" height={180}>
                            <BarChart data={chartData} layout="vertical" margin={{ left: 8, right: 16 }}>
                                <XAxis type="number" hide />
                                <YAxis type="category" dataKey="name" width={110} tick={{ fill: '#94a3b8', fontSize: 11 }} />
                                <Tooltip
                                    contentStyle={{ background: '#1e293b', border: '1px solid #475569', borderRadius: '8px' }}
                                    itemStyle={{ color: '#e2e8f0' }}
                                />
                                <Bar dataKey="count" radius={4}>
                                    {chartData.map((entry, idx) => (
                                        <Cell key={idx} fill={entry.color} />
                                    ))}
                                </Bar>
                            </BarChart>
                        </ResponsiveContainer>
                    ) : (
                        <p className="text-slate-500 text-sm text-center py-8">No data yet</p>
                    )}
                </div>
            </div>
        </div>
    )
}
