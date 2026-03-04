import { useState, useCallback } from 'react'
import { useQuery, useQueryClient } from '@tanstack/react-query'
import { reportsApi } from '../../lib/api'
import ReportCard from './ReportCard'
import { ISSUE_TYPES } from '../../lib/constants'
import { useRealtimeReports } from '../../hooks/useRealtime'
import { Filter, SortDesc, RefreshCw, Zap } from 'lucide-react'

const STATUS_TABS = ['all', 'open', 'in_progress', 'resolved']

export default function ReportFeed({ onAuthRequired }) {
    const [filters, setFilters] = useState({
        type: '',
        status: 'all',
        sort: 'votes',
    })
    const [liveCount, setLiveCount] = useState(0)
    const queryClient = useQueryClient()

    const params = {
        ...(filters.type && { type: filters.type }),
        ...(filters.status !== 'all' && { status: filters.status }),
        sort: filters.sort,
    }

    const { data, isLoading, error, refetch } = useQuery({
        queryKey: ['reports', params],
        queryFn: () => reportsApi.getAll(params).then(r => r.data),
        refetchInterval: 60000,
    })

    const handleNewReport = useCallback((newReport, eventType) => {
        setLiveCount(c => c + 1)
        queryClient.invalidateQueries({ queryKey: ['reports'] })
    }, [queryClient])

    useRealtimeReports(handleNewReport)

    const reports = data?.reports || data || []

    return (
        <div className="space-y-5">
            {/* Filter Bar */}
            <div className="glass rounded-2xl p-4 space-y-3">
                {/* Status tabs */}
                <div className="flex gap-1 p-1 bg-slate-900/60 rounded-xl">
                    {STATUS_TABS.map(tab => (
                        <button
                            key={tab}
                            onClick={() => setFilters(f => ({ ...f, status: tab }))}
                            className={`flex-1 py-1.5 px-2 rounded-lg text-xs font-semibold transition-all duration-200 capitalize ${filters.status === tab
                                    ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/30'
                                    : 'text-slate-500 hover:text-slate-300'
                                }`}
                        >
                            {tab.replace('_', ' ')}
                        </button>
                    ))}
                </div>

                {/* Issue type chips */}
                <div className="flex gap-2 flex-wrap">
                    <button
                        onClick={() => setFilters(f => ({ ...f, type: '' }))}
                        className={`badge cursor-pointer transition-all duration-200 ${!filters.type
                                ? 'bg-brand-500/30 text-brand-300 border border-brand-500/50'
                                : 'bg-slate-800 text-slate-500 hover:text-slate-300 border border-slate-700/50'
                            }`}
                    >
                        All types
                    </button>
                    {Object.entries(ISSUE_TYPES).map(([type, config]) => (
                        <button
                            key={type}
                            onClick={() => setFilters(f => ({ ...f, type: type === f.type ? '' : type }))}
                            className={`badge cursor-pointer transition-all duration-200 ${filters.type === type
                                    ? 'border'
                                    : 'bg-slate-800 text-slate-500 hover:text-slate-300 border border-slate-700/50'
                                }`}
                            style={filters.type === type ? {
                                background: `${config.color}22`,
                                color: config.color,
                                borderColor: `${config.color}55`,
                            } : {}}
                        >
                            {config.emoji} {config.label}
                        </button>
                    ))}
                </div>

                {/* Sort + Live indicator */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        <SortDesc className="w-4 h-4 text-slate-500" />
                        <div className="flex gap-1">
                            {[
                                { value: 'votes', label: 'Most Voted' },
                                { value: 'recent', label: 'Most Recent' },
                            ].map(opt => (
                                <button
                                    key={opt.value}
                                    onClick={() => setFilters(f => ({ ...f, sort: opt.value }))}
                                    className={`px-3 py-1 rounded-lg text-xs font-medium transition-all ${filters.sort === opt.value
                                            ? 'bg-brand-500/20 text-brand-400'
                                            : 'text-slate-500 hover:text-slate-300'
                                        }`}
                                >
                                    {opt.label}
                                </button>
                            ))}
                        </div>
                    </div>

                    <div className="flex items-center gap-2">
                        {liveCount > 0 && (
                            <span className="flex items-center gap-1.5 text-xs text-green-400">
                                <Zap className="w-3 h-3" />
                                {liveCount} new
                            </span>
                        )}
                        <button
                            onClick={() => { refetch(); setLiveCount(0) }}
                            className="p-1.5 glass glass-hover rounded-lg text-slate-500"
                        >
                            <RefreshCw className="w-3.5 h-3.5" />
                        </button>
                    </div>
                </div>
            </div>

            {/* Reports Grid */}
            {isLoading ? (
                <div className="space-y-4">
                    {[1, 2, 3, 4].map(i => (
                        <div key={i} className="card animate-pulse">
                            <div className="flex gap-3 mb-3">
                                <div className="w-10 h-10 bg-slate-700 rounded-xl" />
                                <div className="flex-1 space-y-2">
                                    <div className="h-4 bg-slate-700 rounded w-1/3" />
                                    <div className="h-3 bg-slate-700 rounded w-1/4" />
                                </div>
                            </div>
                            <div className="h-3 bg-slate-700 rounded w-full mb-2" />
                            <div className="h-3 bg-slate-700 rounded w-4/5" />
                        </div>
                    ))}
                </div>
            ) : error ? (
                <div className="card text-center py-12">
                    <p className="text-red-400 mb-2">Failed to load reports</p>
                    <p className="text-slate-500 text-sm mb-4">Make sure the backend is running at {import.meta.env.VITE_API_URL || 'http://localhost:8000'}</p>
                    <button onClick={() => refetch()} className="btn-secondary text-sm">
                        <RefreshCw className="w-4 h-4" />
                        Retry
                    </button>
                </div>
            ) : reports.length === 0 ? (
                <div className="card text-center py-16">
                    <div className="text-5xl mb-4">🌟</div>
                    <p className="text-slate-300 font-semibold mb-1">No issues found</p>
                    <p className="text-slate-500 text-sm">Be the first to report a civic issue in Bengaluru!</p>
                </div>
            ) : (
                <div className="space-y-3">
                    <p className="text-sm text-slate-500 px-1">{reports.length} issue{reports.length !== 1 ? 's' : ''} found</p>
                    {reports.map(report => (
                        <ReportCard
                            key={report.id}
                            report={report}
                            onAuthRequired={onAuthRequired}
                        />
                    ))}
                </div>
            )}
        </div>
    )
}
