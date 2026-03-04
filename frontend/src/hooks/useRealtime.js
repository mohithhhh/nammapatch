import { useEffect, useState } from 'react'
import { supabase } from '../lib/supabase'

export function useRealtimeReports(onNew) {
    const [connectionStatus, setConnectionStatus] = useState('connecting')

    useEffect(() => {
        const channel = supabase
            .channel('reports-realtime')
            .on(
                'postgres_changes',
                { event: 'INSERT', schema: 'public', table: 'reports' },
                (payload) => {
                    onNew?.(payload.new)
                }
            )
            .on(
                'postgres_changes',
                { event: 'UPDATE', schema: 'public', table: 'reports' },
                (payload) => {
                    onNew?.(payload.new, 'update')
                }
            )
            .subscribe((status) => {
                setConnectionStatus(status === 'SUBSCRIBED' ? 'connected' : 'connecting')
            })

        return () => {
            supabase.removeChannel(channel)
        }
    }, [onNew])

    return { connectionStatus }
}
