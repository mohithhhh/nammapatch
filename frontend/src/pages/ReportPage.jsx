import ReportForm from '../components/reports/ReportForm'

export default function ReportPage() {
    return (
        <div className="max-w-2xl mx-auto">
            <div className="mb-8">
                <h1 className="font-display text-3xl font-bold text-slate-100 mb-2">
                    Report an Issue
                </h1>
                <p className="text-slate-400">
                    Help fix Bengaluru. Your report gets AI-classified and routed to the right agency.
                </p>
            </div>
            <ReportForm />
        </div>
    )
}
