import { useEffect, useRef, useState } from 'react'
import { useQuery } from '@tanstack/react-query'
import { reportsApi } from '../../lib/api'
import { ISSUE_TYPES, MAPBOX_CENTER, MAPBOX_ZOOM } from '../../lib/constants'
import { Layers, X } from 'lucide-react'

export default function MapView() {
    const mapRef = useRef(null)
    const mapInstance = useRef(null)
    const markersRef = useRef([])
    const [popup, setPopup] = useState(null)
    const [wardBoundaries, setWardBoundaries] = useState(false)
    const [mapReady, setMapReady] = useState(false)

    const { data } = useQuery({
        queryKey: ['reports', {}],
        queryFn: () => reportsApi.getAll({ sort: 'recent' }).then(r => r.data),
    })

    const reports = data?.reports || data || []

    useEffect(() => {
        const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN
        if (!MAPBOX_TOKEN || !mapRef.current || mapInstance.current) return

        import('mapbox-gl').then(({ default: mapboxgl }) => {
            mapboxgl.accessToken = MAPBOX_TOKEN

            const map = new mapboxgl.Map({
                container: mapRef.current,
                style: 'mapbox://styles/mapbox/dark-v11',
                center: MAPBOX_CENTER,
                zoom: MAPBOX_ZOOM,
                attributionControl: false,
            })

            map.addControl(new mapboxgl.NavigationControl(), 'bottom-right')
            map.addControl(new mapboxgl.GeolocateControl({
                positionOptions: { enableHighAccuracy: true },
                trackUserLocation: true,
            }), 'bottom-right')
            map.addControl(new mapboxgl.AttributionControl({ compact: true }))

            map.on('load', () => {
                setMapReady(true)
            })

            mapInstance.current = map
        })

        return () => {
            if (mapInstance.current) {
                mapInstance.current.remove()
                mapInstance.current = null
            }
        }
    }, [])

    // Add markers when map is ready and reports are loaded
    useEffect(() => {
        if (!mapReady || !mapInstance.current || !reports.length) return

        import('mapbox-gl').then(({ default: mapboxgl }) => {
            // Clear existing markers
            markersRef.current.forEach(m => m.remove())
            markersRef.current = []

            reports.forEach(report => {
                if (!report.lat || !report.lng) return

                const config = ISSUE_TYPES[report.type] || {}
                const el = document.createElement('div')
                el.className = 'map-marker'
                el.innerHTML = `
          <div style="
            width: 36px; height: 36px;
            background: ${config.color || '#0ea5e9'}22;
            border: 2px solid ${config.color || '#0ea5e9'};
            border-radius: 50%;
            display: flex;
            align-items: center;
            justify-content: center;
            font-size: 16px;
            cursor: pointer;
            transition: transform 0.2s;
            box-shadow: 0 4px 12px ${config.color || '#0ea5e9'}44;
          " onmouseover="this.style.transform='scale(1.2)'" onmouseout="this.style.transform='scale(1)'">
            ${config.emoji || '📍'}
          </div>
        `

                const marker = new mapboxgl.Marker({ element: el })
                    .setLngLat([report.lng, report.lat])
                    .addTo(mapInstance.current)

                el.addEventListener('click', () => {
                    setPopup(report)
                    mapInstance.current.flyTo({ center: [report.lng, report.lat], zoom: 15, speed: 1.5 })
                })

                markersRef.current.push(marker)
            })
        })
    }, [mapReady, reports])

    const MAPBOX_TOKEN = import.meta.env.VITE_MAPBOX_TOKEN

    return (
        <div className="relative h-[calc(100vh-64px)]">
            {!MAPBOX_TOKEN ? (
                <div className="flex items-center justify-center h-full">
                    <div className="card text-center max-w-md">
                        <div className="text-5xl mb-4">🗺️</div>
                        <h2 className="text-xl font-bold text-slate-100 mb-2">Map Configuration Required</h2>
                        <p className="text-slate-400 text-sm">Add your <code className="text-brand-400">VITE_MAPBOX_TOKEN</code> to <code className="text-slate-300">.env</code> to enable the interactive map.</p>
                    </div>
                </div>
            ) : (
                <>
                    <div ref={mapRef} className="w-full h-full" />

                    {/* Legend */}
                    <div className="absolute top-4 left-4 glass rounded-xl p-3 max-w-52">
                        <p className="text-xs font-semibold text-slate-400 uppercase tracking-wide mb-2">Issue Types</p>
                        <div className="grid grid-cols-2 gap-1">
                            {Object.entries(ISSUE_TYPES).slice(0, 6).map(([type, config]) => (
                                <div key={type} className="flex items-center gap-1.5 text-xs text-slate-400">
                                    <span>{config.emoji}</span>
                                    <span className="truncate">{config.label}</span>
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Report count */}
                    <div className="absolute top-4 right-4 glass rounded-xl px-3 py-2">
                        <p className="text-sm font-semibold text-slate-300">
                            <span className="text-brand-400 font-bold">{reports.length}</span> issues mapped
                        </p>
                    </div>

                    {/* Report Popup */}
                    {popup && (
                        <div className="absolute bottom-8 left-1/2 -translate-x-1/2 glass rounded-2xl p-4 w-80 shadow-2xl animate-slide-up">
                            <button
                                onClick={() => setPopup(null)}
                                className="absolute top-3 right-3 text-slate-500 hover:text-slate-300"
                            >
                                <X className="w-4 h-4" />
                            </button>
                            <div className="flex items-center gap-3 mb-2">
                                <span className="text-2xl">{ISSUE_TYPES[popup.type]?.emoji}</span>
                                <div>
                                    <p className="font-semibold text-slate-100">{ISSUE_TYPES[popup.type]?.label}</p>
                                    <p className="text-xs text-slate-500">{popup.area}</p>
                                </div>
                            </div>
                            <p className="text-sm text-slate-400 line-clamp-2 mb-3">{popup.description}</p>
                            <div className="flex items-center justify-between text-xs">
                                <span className={`badge ${popup.status === 'resolved' ? 'bg-green-500/20 text-green-400' :
                                        popup.status === 'in_progress' ? 'bg-amber-500/20 text-amber-400' :
                                            'bg-red-500/20 text-red-400'
                                    }`}>
                                    {popup.status?.replace('_', ' ')}
                                </span>
                                <span className="text-slate-500">👍 {popup.upvotes}</span>
                            </div>
                        </div>
                    )}
                </>
            )}
        </div>
    )
}
