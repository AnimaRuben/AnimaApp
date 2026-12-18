import { supabase } from './supabaseClient'
import { normalizeBase } from './rulerDictionary'

export async function fetchDashboardProfiles() {
  const { data, error } = await supabase
    .from('profiles')
    .select('id, email, timezone, role')
    .order('email', { ascending: true })

  if (error) throw error
  return data || []
}

export async function fetchDashboardRecords(selection) {
  // selection: 'all' | userId | {type:'all'|'user'|'group', userId?, userIds?}
  let query = supabase
    .from('emotion_records')
    .select('id, user_id, created_at, valence, valence_intensity, activation, activation_intensity, feeling_word, description')
    .order('created_at', { ascending: true })

  if (selection && typeof selection === 'object') {
    if (selection.type === 'user' && selection.userId) {
      query = query.eq('user_id', selection.userId)
    } else if (selection.type === 'group') {
      const ids = Array.isArray(selection.userIds) ? selection.userIds.filter(Boolean) : []
      if (ids.length === 0) return []
      query = query.in('user_id', ids)
    }
  } else if (selection && selection !== 'all') {
    query = query.eq('user_id', selection)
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

export async function fetchRulerDissonances(selection) {
  let query = supabase
    .from('ruler_dissonances')
    .select('*')
    .order('created_at', { ascending: false })

  if (selection && typeof selection === 'object') {
    if (selection.type === 'user' && selection.userId) {
      query = query.eq('user_id', selection.userId)
    } else if (selection.type === 'group') {
      const ids = Array.isArray(selection.userIds) ? selection.userIds.filter(Boolean) : []
      if (ids.length === 0) return []
      query = query.in('user_id', ids)
    }
  } else if (selection && selection !== 'all') {
    query = query.eq('user_id', selection)
  }

  const { data, error } = await query
  if (error) throw error
  return data || []
}

export async function confirmRulerDissonance(payload) {
  const { data, error } = await supabase
    .from('ruler_dissonances')
    .upsert(payload, { onConflict: 'record_id' })
    .select('*')
    .single()

  if (error) throw error
  return data
}

export async function deleteRulerDissonance(id) {
  const { error } = await supabase
    .from('ruler_dissonances')
    .delete()
    .eq('id', id)

  if (error) throw error
}

export async function fetchRulerDictionaryAdditions() {
  const { data, error } = await supabase
    .from('ruler_dictionary_additions')
    .select('*')
    .order('created_at', { ascending: true })

  if (error) throw error
  return data || []
}

export async function addRulerDictionaryWord({ word, quadrant, confirmedBy }) {
  const cleanWord = String(word || '').trim()
  const normalizedWord = normalizeBase(cleanWord)
  if (!cleanWord || !normalizedWord) throw new Error('La palabra no puede estar vacía.')

  const validQuadrants = [
    'desagradable|activa',
    'agradable|activa',
    'desagradable|desactiva',
    'agradable|desactiva',
  ]
  if (!validQuadrants.includes(quadrant)) throw new Error('Selecciona un cuadrante válido.')

  const { data, error } = await supabase
    .from('ruler_dictionary_additions')
    .upsert(
      {
        word: cleanWord,
        normalized_word: normalizedWord,
        quadrant,
        confirmed_by: confirmedBy,
      },
      { onConflict: 'normalized_word' }
    )
    .select('*')
    .single()

  if (error) throw error
  return data
}

