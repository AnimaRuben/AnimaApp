import { supabase } from './supabaseClient'

export async function fetchDashboardProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, timezone, role')
    .order('email', { ascending: true })

  if (error) throw error
  return data || []
}

export async function fetchDashboardRecords(selectedUserId) {
  let query = supabase
    .from('emotion_records')
    .select('id, user_id, created_at, valence, valence_intensity, activation, activation_intensity, feeling_word, description')
    .order('created_at', { ascending: true })

  if (selectedUserId && selectedUserId !== 'all') {
    query = query.eq('user_id', selectedUserId)
  }

  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function fetchBodySensationsByRecordIds(recordIds) {
  const ids = Array.isArray(recordIds) ? recordIds.filter(Boolean) : []
  if (ids.length === 0) return []

  const chunkSize = 100
  const results = []

  for (let i = 0; i < ids.length; i += chunkSize) {
    const chunk = ids.slice(i, i + chunkSize)
    const { data, error } = await supabase
      .from('body_sensations')
      .select('id, record_id, body_part, sensation, intensity')
      .in('record_id', chunk)

    if (error) throw error
    if (data?.length) results.push(...data)
  }

  return results
}
