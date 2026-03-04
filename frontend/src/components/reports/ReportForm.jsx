import { useState, useRef } from 'react'
import { useMutation } from '@tanstack/react-query'
import { reportsApi } from '../../lib/api'
import { ISSUE_TYPES, BLR_WARDS } from '../../lib/constants'
import { useAuth } from '../../hooks/useAuth'
import { useNavigate } from 'react-router-dom'
import {
    MapPin, Camera, ChevronRight, ChevronLeft, Loader2,
    CheckCircle2, AlertCircle, Locate, Bot
} from 'lucide-react'

const SEVERITY_OPTIONS = [
    { value: 'low', label: 'Low', desc: 'Minor inconvenience', emoji: '🟢' },
    { value: 'medium', label: 'Medium', desc: 'Affects daily life', emoji: '🟡' },
    { value: 'high', label: 'High', desc: 'Safety hazard', emoji: '🔴' },
]

const STEPS = ['Issue Type', 'Location', 'Details', 'Photo & Submit']

export default function ReportForm() {
    const { user, signInWithGoogle } = useAuth()
    const navigate = useNavigate()
    const fileRef = useRef()

    const [step, setStep] = useState(0)
    const [formData, setFormData] = useState({
        type: '',
        area: '',
        ward_id: '',
        lat: null,
        lng: null,
        description: '',
        severity: 'medium',
        photo: null,
        photoPreview: null,
    })
    const [aiResult, setAiResult] = useState(null)
    const [locationLoading, setLocationLoading] = useState(false)
    const [confirmed, setConfirmed] = useState(false)

    const submitMutation = useMutation({
        mutationFn: async () => {
            const fd = new FormData()
            fd.append('type', aiResult?.confirmed_type || formData.type)
            fd.append('description', formData.description)
            fd.append('lat', formData.lat)
            fd.append('lng', formData.lng)
            fd.append('area', formData.area)
            fd.append('severity', formData.severity)
            if (formData.photo) fd.append('photo', formData.photo)
            return reportsApi.create(fd)
        },
        onSuccess: () => {
            navigate('/?submitted=true')
        },
    })

    const handleGPS = async () => {
        setLocationLoading(true)
        navigator.geolocation.getCurrentPosition(
            async (pos) => {
                const { latitude: lat, longitude: lng } = pos.coords
                setFormData(f => ({ ...f, lat, lng }))
                // Reverse geocode using Mapbox
                try {
                    const token = import.meta.env.VITE_MAPBOX_TOKEN
                    if (token) {
                        const res = await fetch(
                            `https://api.mapbox.com/geocoding/v5/mapbox.places/${lng},${lat}.json?access_token=${token}&country=IN&language=en`
                        )
                        const data = await res.json()
                        const place = data.features?.[0]?.place_name || `${lat.toFixed(4)}, ${lng.toFixed(4)}`
                        setFormData(f => ({ ...f, area: place }))
                    } else {
                        setFormData(f => ({ ...f, area: `${lat.toFixed(4)}, ${lng.toFixed(4)}` }))
                    }
                } catch {
                    setFormData(f => ({ ...f, area: `${lat.toFixed(4)}, ${lng.toFixed(4)}` }))
                }
                setLocationLoading(false)
            },
            () => setLocationLoading(false)
        )
    }

    const handlePhoto = (e) => {
        const file = e.target.files[0]
        if (file) {
            setFormData(f => ({
                ...f,
                photo: file,
                photoPreview: URL.createObjectURL(file),
            }))
        }
    }

    const handleNextStep = async () => {
        if (step === 2) {
            // Step 3 → Preview AI suggestion
            setStep(3)
            // AI categorization is done server-side on submit
            return
        }
        setStep(s => s + 1)
    }

    const canProceed = () => {
        if (step === 0) return !!formData.type
        if (step === 1) return !!formData.area && formData.lat !== null
        if (step === 2) return formData.description.length >= 20
        if (step === 3) return !!formData.photo
        return false
    }

    if (!user) {
        return (
            <div className="card text-center py-16 max-w-md mx-auto">
                <div className="text-6xl mb-6 animate-float">📍</div>
                <h2 className="font-display text-2xl font-bold text-slate-100 mb-2">Sign in to Report</h2>
                <p className="text-slate-400 mb-8">Help fix Bengaluru — sign in with Google to submit civic issues.</p>
                <button onClick={signInWithGoogle} className="btn-primary mx-auto">
                    <img src="https://www.google.com/favicon.ico" alt="Google" className="w-4 h-4" />
                    Continue with Google
                </button>
            </div>
        )
    }

    return (
        <div className="max-w-2xl mx-auto">
            {/* Step Progress */}
            <div className="mb-8">
                <div className="flex items-center justify-between mb-3">
                    {STEPS.map((label, i) => (
                        <div key={i} className="flex-1 flex flex-col items-center">
                            <div className={`w-8 h-8 rounded-full flex items-center justify-center text-sm font-bold transition-all duration-300 ${i < step ? 'bg-green-500 text-white' :
                                    i === step ? 'bg-brand-500 text-white shadow-lg shadow-brand-500/40' :
                                        'bg-slate-700 text-slate-500'
                                }`}>
                                {i < step ? <CheckCircle2 className="w-4 h-4" /> : i + 1}
                            </div>
                            <span className={`text-xs mt-1 font-medium text-center ${i === step ? 'text-brand-400' : 'text-slate-600'}`}>
                                {label}
                            </span>
                        </div>
                    ))}
                    <div className="absolute left-0 right-0 h-0.5 bg-slate-700 mx-8 -z-10" style={{ top: '16px' }} />
                </div>
                <div className="w-full bg-slate-800 rounded-full h-1.5">
                    <div
                        className="bg-gradient-to-r from-brand-500 to-saffron-400 h-1.5 rounded-full transition-all duration-500"
                        style={{ width: `${((step + 1) / STEPS.length) * 100}%` }}
                    />
                </div>
            </div>

            {/* Step Content */}
            <div className="card animate-fade-in">
                {/* Step 0: Issue Type */}
                {step === 0 && (
                    <div>
                        <h2 className="font-display text-xl font-bold mb-1">What's the issue?</h2>
                        <p className="text-slate-500 text-sm mb-6">Select the type of civic problem</p>
                        <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                            {Object.entries(ISSUE_TYPES).map(([type, config]) => (
                                <button
                                    key={type}
                                    onClick={() => setFormData(f => ({ ...f, type }))}
                                    className={`p-4 rounded-xl border-2 flex flex-col items-center gap-2 transition-all duration-200 hover:scale-105 ${formData.type === type
                                            ? 'border-current shadow-lg scale-105'
                                            : 'border-slate-700 hover:border-slate-600'
                                        }`}
                                    style={formData.type === type ? {
                                        borderColor: config.color,
                                        background: `${config.color}15`,
                                        boxShadow: `0 4px 20px ${config.color}25`,
                                    } : {}}
                                >
                                    <span className="text-3xl">{config.emoji}</span>
                                    <span className="text-xs font-semibold text-slate-300">{config.label}</span>
                                    <span className="text-xs text-slate-500 text-center leading-tight">{config.agency}</span>
                                </button>
                            ))}
                        </div>
                    </div>
                )}

                {/* Step 1: Location */}
                {step === 1 && (
                    <div>
                        <h2 className="font-display text-xl font-bold mb-1">Where is it?</h2>
                        <p className="text-slate-500 text-sm mb-6">Pinpoint the exact location for faster resolution</p>

                        <button
                            onClick={handleGPS}
                            disabled={locationLoading}
                            className="btn-primary w-full justify-center mb-4"
                        >
                            {locationLoading ? (
                                <Loader2 className="w-4 h-4 animate-spin" />
                            ) : (
                                <Locate className="w-4 h-4" />
                            )}
                            {formData.lat ? 'Location Detected ✓' : 'Detect My Location (GPS)'}
                        </button>

                        {formData.lat && (
                            <div className="mb-4 p-3 bg-green-500/10 border border-green-500/30 rounded-xl text-sm text-green-400 flex items-center gap-2">
                                <MapPin className="w-4 h-4 flex-shrink-0" />
                                {formData.lat.toFixed(5)}, {formData.lng.toFixed(5)}
                            </div>
                        )}

                        <div className="space-y-3">
                            <label className="block text-sm font-medium text-slate-400">Area / Locality</label>
                            <input
                                type="text"
                                className="input-field"
                                placeholder="e.g. Indiranagar 5th Main, Bengaluru"
                                value={formData.area}
                                onChange={e => setFormData(f => ({ ...f, area: e.target.value }))}
                            />

                            <label className="block text-sm font-medium text-slate-400">Ward (optional)</label>
                            <select
                                className="input-field"
                                value={formData.ward_id}
                                onChange={e => setFormData(f => ({ ...f, ward_id: e.target.value }))}
                            >
                                <option value="">Select ward...</option>
                                {BLR_WARDS.map(w => (
                                    <option key={w.number} value={w.number}>
                                        Ward {w.number} — {w.name}
                                    </option>
                                ))}
                            </select>
                        </div>
                    </div>
                )}

                {/* Step 2: Description + Severity */}
                {step === 2 && (
                    <div>
                        <h2 className="font-display text-xl font-bold mb-1">Describe the issue</h2>
                        <p className="text-slate-500 text-sm mb-6">The more detail you give, the faster it gets resolved</p>

                        <div className="space-y-4">
                            <textarea
                                className="input-field min-h-32 resize-none"
                                placeholder={`Describe the ${ISSUE_TYPES[formData.type]?.label || 'issue'} clearly. What's the exact location? How long has it been there? What's the impact?`}
                                value={formData.description}
                                onChange={e => setFormData(f => ({ ...f, description: e.target.value }))}
                                maxLength={1000}
                            />
                            <div className="flex justify-between text-xs text-slate-500">
                                <span>{formData.description.length < 20 ? `${20 - formData.description.length} more chars required` : '✓ Good description'}</span>
                                <span>{formData.description.length}/1000</span>
                            </div>

                            <div>
                                <label className="block text-sm font-medium text-slate-400 mb-3">Severity Level</label>
                                <div className="grid grid-cols-3 gap-3">
                                    {SEVERITY_OPTIONS.map(opt => (
                                        <button
                                            key={opt.value}
                                            onClick={() => setFormData(f => ({ ...f, severity: opt.value }))}
                                            className={`p-3 rounded-xl border-2 flex flex-col items-center gap-1 transition-all duration-200 ${formData.severity === opt.value
                                                    ? 'border-brand-500 bg-brand-500/15'
                                                    : 'border-slate-700 hover:border-slate-600'
                                                }`}
                                        >
                                            <span className="text-xl">{opt.emoji}</span>
                                            <span className="text-xs font-semibold">{opt.label}</span>
                                            <span className="text-xs text-slate-500 text-center">{opt.desc}</span>
                                        </button>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>
                )}

                {/* Step 3: Photo + Submit */}
                {step === 3 && (
                    <div>
                        <h2 className="font-display text-xl font-bold mb-1">Add a photo</h2>
                        <p className="text-slate-500 text-sm mb-6">A photo is required — it's processed by AI to verify and categorize the issue</p>

                        <input type="file" ref={fileRef} accept="image/*" onChange={handlePhoto} className="hidden" />

                        {formData.photoPreview ? (
                            <div className="relative mb-4">
                                <img
                                    src={formData.photoPreview}
                                    alt="Preview"
                                    className="w-full rounded-2xl max-h-64 object-cover"
                                />
                                <button
                                    onClick={() => { setFormData(f => ({ ...f, photo: null, photoPreview: null })) }}
                                    className="absolute top-2 right-2 btn-secondary text-xs py-1 px-2"
                                >
                                    Change
                                </button>
                            </div>
                        ) : (
                            <button
                                onClick={() => fileRef.current.click()}
                                className="w-full border-2 border-dashed border-slate-700 hover:border-brand-500 rounded-2xl p-12 flex flex-col items-center gap-3 transition-all duration-200 hover:bg-brand-500/5"
                            >
                                <Camera className="w-12 h-12 text-slate-600" />
                                <span className="text-slate-400 font-medium">Tap to take a photo or upload</span>
                            </button>
                        )}

                        {/* AI Preview / Summary */}
                        <div className="mt-4 p-4 bg-purple-500/10 border border-purple-500/30 rounded-xl">
                            <div className="flex items-center gap-2 mb-2">
                                <Bot className="w-4 h-4 text-purple-400" />
                                <span className="text-sm font-semibold text-purple-300">AI will process your report</span>
                            </div>
                            <div className="text-sm text-slate-400 space-y-1">
                                <div>Type: <span className="text-slate-200">{ISSUE_TYPES[formData.type]?.label}</span></div>
                                <div>Area: <span className="text-slate-200">{formData.area || '—'}</span></div>
                                <div>Severity: <span className="text-slate-200 capitalize">{formData.severity}</span></div>
                                <div>Agency: <span className="text-slate-200">{ISSUE_TYPES[formData.type]?.agency}</span></div>
                                <p className="text-xs text-slate-500 mt-2">Claude AI will confirm category, assign responsible agency & priority score</p>
                            </div>
                        </div>

                        {submitMutation.isError && (
                            <div className="mt-3 p-3 bg-red-500/10 border border-red-500/30 rounded-xl text-sm text-red-400 flex items-center gap-2">
                                <AlertCircle className="w-4 h-4" />
                                {submitMutation.error?.response?.data?.detail || 'Submission failed. Please try again.'}
                            </div>
                        )}
                    </div>
                )}
            </div>

            {/* Navigation Buttons */}
            <div className="flex gap-3 mt-6">
                {step > 0 && (
                    <button onClick={() => setStep(s => s - 1)} className="btn-secondary flex-1 justify-center">
                        <ChevronLeft className="w-4 h-4" />
                        Back
                    </button>
                )}

                {step < STEPS.length - 1 ? (
                    <button
                        onClick={handleNextStep}
                        disabled={!canProceed()}
                        className="btn-primary flex-1 justify-center"
                    >
                        Next
                        <ChevronRight className="w-4 h-4" />
                    </button>
                ) : (
                    <button
                        onClick={() => submitMutation.mutate()}
                        disabled={!canProceed() || submitMutation.isPending}
                        className="btn-primary flex-1 justify-center"
                    >
                        {submitMutation.isPending ? (
                            <>
                                <Loader2 className="w-4 h-4 animate-spin" />
                                Submitting...
                            </>
                        ) : (
                            <>
                                <CheckCircle2 className="w-4 h-4" />
                                Submit Report
                            </>
                        )}
                    </button>
                )}
            </div>
        </div>
    )
}
