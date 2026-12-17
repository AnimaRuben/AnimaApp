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
    .select('id, user_id, created_at')
    .order('created_at', { ascending: true })

  if (selectedUserId && selectedUserId !== 'all') {
    query = query.eq('user_id', selectedUserId)
  }

  const { data, error } = await query
  if (error) throw error
  return data || []
}
