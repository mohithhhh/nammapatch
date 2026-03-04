import { formatDistanceToNow } from 'date-fns'
import { ThumbsUp, ChevronDown, ChevronUp, AlertTriangle, Clock, MapPin, Building2 } from 'lucide-react'
import { useState } from 'react'
import { useMutation, useQueryClient } from '@tanstack/react-query'
import { reportsApi } from '../../lib/api'
import { useAuth } from '../../hooks/useAuth'
import { ISSUE_TYPES, STATUS_CONFIG, SEVERITY_CONFIG, AGENCY_CONFIG } from '../../lib/constants'

export default function ReportCard({ report, onAuthRequired }) {
    const [expanded, setExpanded] = useState(false)
    const { user } = useAuth()
    const queryClient = useQueryClient()

    const issueConfig = ISSUE_TYPES[report.type] || {}
    const statusConfig = STATUS_CONFIG[report.status] || STATUS_CONFIG.open
    const severityConfig = SEVERITY_CONFIG[report.severity] || SEVERITY_CONFIG.medium
    const agencyConfig = AGENCY_CONFIG[report.agency] || {}

    const upvoteMutation = useMutation({
        mutationFn: () => reportsApi.upvote(report.id),
        onSuccess: () => {
            queryClient.invalidateQueries({ queryKey: ['reports'] })
        },
        onError: (err) => {
            if (err.response?.status === 401) onAuthRequired?.()
        },
    })

    const escalateMutation = useMutation({
        mutationFn: () => reportsApi.escalate(report.id),
        onSuccess: (data) => {
            alert(`📧 Escalation letter generated:\n\n${data.data.complaint_letter?.substring(0, 300)}...`)
            queryClient.invalidateQueries({ queryKey: ['reports'] })
        },
        onError: (err) => {
            if (err.response?.status === 401) onAuthRequired?.()
            else if (err.response?.status === 400) {
                alert(err.response.data.detail || 'Cannot escalate yet. Report needs 30+ days or 25+ upvotes.')
            }
        },
    })

    const handleUpvote = (e) => {
        e.stopPropagation()
        if (!user) { onAuthRequired?.(); return }
        upvoteMutation.mutate()
    }

    const handleEscalate = (e) => {
        e.stopPropagation()
        if (!user) { onAuthRequired?.(); return }
        escalateMutation.mutate()
    }

    const canEscalate = report.upvotes >= 25 || (
        new Date() - new Date(report.created_at) > 30 * 24 * 60 * 60 * 1000
    )

    return (
        <div className={`card hover:border-slate-600/70 cursor-pointer group animate-fade-in transition-all duration-300 ${expanded ? 'border-brand-500/40' : ''}`}>
            <div onClick={() => setExpanded(!expanded)}>
                {/* Header row */}
                <div className="flex items-start justify-between gap-3 mb-3">
                    <div className="flex items-center gap-3">
                        <div
                            className="w-10 h-10 rounded-xl flex items-center justify-center text-xl flex-shrink-0"
                            style={{ background: `${issueConfig.color}22`, border: `1px solid ${issueConfig.color}44` }}
                        >
                            {issueConfig.emoji}
                        </div>
                        <div>
                            <h3 className="font-semibold text-slate-100 capitalize text-sm">
                                {issueConfig.label || report.type}
                            </h3>
                            <div className="flex items-center gap-2 mt-0.5">
                                <MapPin className="w-3 h-3 text-slate-500" />
                                <span className="text-xs text-slate-500 truncate max-w-48">{report.area}</span>
                            </div>
                        </div>
                    </div>

                    <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                        <span className={`badge ${statusConfig.bg} ${statusConfig.color}`}>
                            <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dot}`} />
                            {statusConfig.label}
                        </span>
                        <div className="flex items-center gap-1 text-xs text-slate-500">
                            <Clock className="w-3 h-3" />
                            {formatDistanceToNow(new Date(report.created_at), { addSuffix: true })}
                        </div>
                    </div>
                </div>

                {/* Description */}
                <p className="text-sm text-slate-400 line-clamp-2 mb-3 leading-relaxed">
                    {report.description}
                </p>

                {/* Photo thumbnail */}
                {report.photo_url && (
                    <div className="mb-3 rounded-lg overflow-hidden aspect-video max-h-32 object-cover">
                        <img
                            src={report.photo_url}
                            alt="Report photo"
                            className="w-full h-full object-cover opacity-80 group-hover:opacity-100 transition-opacity"
                            loading="lazy"
                        />
                    </div>
                )}

                {/* Footer row */}
                <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                        {/* Agency badge */}
                        <span
                            className="badge text-xs"
                            style={{ background: `${agencyConfig.color}22`, color: agencyConfig.color }}
                        >
                            <Building2 className="w-3 h-3" />
                            {report.agency || issueConfig.agency}
                        </span>

                        {/* Severity */}
                        <span className={`badge bg-slate-800 ${severityConfig.color} text-xs`}>
                            {severityConfig.label}
                        </span>

                        {/* AI category badge */}
                        {report.ai_category && report.ai_category !== report.type && (
                            <span className="badge bg-purple-500/20 text-purple-400 text-xs">
                                AI: {ISSUE_TYPES[report.ai_category]?.label}
                            </span>
                        )}
                    </div>

                    <div className="flex items-center gap-2">
                        <button
                            onClick={handleUpvote}
                            disabled={upvoteMutation.isPending}
                            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg glass glass-hover text-sm font-semibold text-slate-300 hover:text-brand-400 transition-all"
                        >
                            <ThumbsUp className="w-3.5 h-3.5" />
                            {report.upvotes}
                        </button>
                        <button
                            onClick={() => setExpanded(!expanded)}
                            className="p-1.5 rounded-lg glass glass-hover text-slate-500"
                        >
                            {expanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                        </button>
                    </div>
                </div>
            </div>

            {/* Expanded content */}
            {expanded && (
                <div className="mt-4 pt-4 border-t border-slate-700/50 animate-fade-in space-y-3">
                    {/* Full description */}
                    <p className="text-sm text-slate-300 leading-relaxed">{report.description}</p>

                    {/* Resolution photo */}
                    {report.resolved_photo_url && (
                        <div className="mt-2">
                            <p className="text-xs text-green-400 font-semibold mb-1 uppercase tracking-wide">✅ Resolved Photo</p>
                            <img
                                src={report.resolved_photo_url}
                                alt="Resolution photo"
                                className="w-full rounded-xl max-h-48 object-cover"
                            />
                        </div>
                    )}

                    {/* Ward info */}
                    {report.ward_id && (
                        <a
                            href={`/ward/${report.ward_number}`}
                            className="flex items-center gap-2 text-sm text-brand-400 hover:text-brand-300"
                        >
                            <Building2 className="w-4 h-4" />
                            View Ward Dashboard
                        </a>
                    )}

                    {/* Escalate CTA */}
                    {report.status !== 'resolved' && (
                        <div className="pt-2">
                            {canEscalate ? (
                                <button
                                    onClick={handleEscalate}
                                    disabled={escalateMutation.isPending}
                                    className="btn-danger w-full justify-center text-sm"
                                >
                                    <AlertTriangle className="w-4 h-4" />
                                    {escalateMutation.isPending ? 'Generating Complaint Letter...' : 'Escalate — Generate Complaint Letter'}
                                </button>
                            ) : (
                                <p className="text-xs text-slate-500 text-center">
                                    Escalation available after 30 days open or 25+ upvotes ({report.upvotes}/25 upvotes)
                                </p>
                            )}
                        </div>
                    )}
                </div>
            )}
        </div>
    )
}
