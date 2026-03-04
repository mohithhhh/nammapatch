import axios from 'axios'

const API_URL = import.meta.env.VITE_API_URL || '/api'

export const api = axios.create({
    baseURL: API_URL,
    timeout: 30000,
})

// Attach Supabase JWT to every request
api.interceptors.request.use(async (config) => {
    const { supabase } = await import('./supabase')
    const { data } = await supabase.auth.getSession()
    if (data?.session?.access_token) {
        config.headers.Authorization = `Bearer ${data.session.access_token}`
    }
    return config
})

// Reports API
export const reportsApi = {
    getAll: (params) => api.get('/reports', { params }),
    getById: (id) => api.get(`/reports/${id}`),
    create: (formData) => api.post('/reports', formData, {
        headers: { 'Content-Type': 'multipart/form-data' }
    }),
    upvote: (id) => api.post(`/reports/${id}/upvote`),
    escalate: (id) => api.post(`/reports/${id}/escalate`),
}

// Wards API
export const wardsApi = {
    getDashboard: (wardNumber) => api.get(`/wards/${wardNumber}/dashboard`),
    getLeaderboard: () => api.get('/wards/leaderboard'),
}

export default api
