import { useEffect, useMemo, useState } from 'react'
import Layout from '../components/Layout'
import StepBodySensations from '../components/record/StepBodySensations'
import StepValence from '../components/record/StepValence'
import StepActivation from '../components/record/StepActivation'
import StepFeelingWord from '../components/record/StepFeelingWord'
import StepDescription from '../components/record/StepDescription'
import RecordSuccess from '../components/record/RecordSuccess'
import OfflineStatusBanner from '../components/OfflineStatusBanner'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { useOfflineSync } from '../context/OfflineSyncContext'
import { addPendingRecord, createLocalId, isNetworkLikeError } from '../lib/offlineRecords'

const MAX_DESCRIPTION = 140
const TOTAL_STEPS = 5

function createInitialForm() {
  return {
    sensationRows: [],
    valence: '',
    valenceIntensity: null,
    activation: '',
    activationIntensity: null,
    feelingWord: '',
    description: '',
  }
}

function isFormEmpty(form) {
  return (
    form.sensationRows.length === 0 &&
    form.valence === '' &&
    form.valenceIntensity === null &&
    form.activation === '' &&
    form.activationIntensity === null &&
    form.feelingWord.trim() === '' &&
    form.description.trim() === ''
  )
}

function validateStep(step, form) {
  switch (step) {
    case 1: {
      // P1 opcional: 0 filas es válido. Si hay filas, todas deben estar completas.
      for (let i = 0; i < form.sensationRows.length; i += 1) {
        const row = form.sensationRows[i]
        const bodyPart = row.bodyPart.trim()
        const sensation = row.sensation.trim()
        const hasAny = bodyPart || sensation || row.intensity !== null
        if (!hasAny) {
          return `La sensación ${i + 1} está vacía. Complétala o quítala.`
        }
        if (!bodyPart) return `Completa la parte del cuerpo en la sensación ${i + 1}, o quita la fila.`
        if (!sensation) return `Completa la sensación en la fila ${i + 1}, o quita la fila.`
        if (row.intensity === null) return `Elige la intensidad (1-5) en la sensación ${i + 1}.`
      }
      return null
    }
    case 2:
      if (!form.valence) return 'Elige si lo que sientes es agradable o desagradable.'
      if (form.valenceIntensity === null) return 'Elige la intensidad (1-5) para agradable/desagradable.'
      return null
    case 3:
      if (!form.activation) return 'Elige si lo que sientes te activa o te desactiva.'
      if (form.activationIntensity === null) return 'Elige la intensidad (1-5) para activa/desactiva.'
      return null
    case 4: {
      const word = form.feelingWord.trim()
      if (!word) return 'Escribe una palabra para describir cómo te sientes.'
      if (/\s/.test(word)) return 'Usa solo una palabra (sin espacios).'
      return null
    }
    case 5:
      if (form.description.length > MAX_DESCRIPTION) {
        return `La descripción no puede superar ${MAX_DESCRIPTION} caracteres.`
      }
      return null
    default:
      return null
  }
}

export default function RecordPage() {
  const { user, signOut } = useAuth()
  const { isOnline, pendingCount, syncing, lastSyncError, refreshPendingCount, syncNow } = useOfflineSync()

  const [form, setForm] = useState(() => createInitialForm())
  const [step, setStep] = useState(1)
  const [status, setStatus] = useState('editing') // 'editing' | 'saving' | 'saved'
  const [stepError, setStepError] = useState('')
  const [saveError, setSaveError] = useState('')
  const [savedMode, setSavedMode] = useState('cloud') // 'cloud' | 'pending'

  const isDirty = status !== 'saved' && !isFormEmpty(form)

  useEffect(() => {
    if (!isDirty) return undefined
    const handler = (e) => {
      e.preventDefault()
      e.returnValue = ''
    }
    window.addEventListener('beforeunload', handler)
    return () => window.removeEventListener('beforeunload', handler)
  }, [isDirty])

  useEffect(() => {
    // Al cambiar de paso, llevar al inicio para que se vea la nueva pregunta.
    window.scrollTo({ top: 0, behavior: 'smooth' })
  }, [step, status])

  const currentStepError = useMemo(() => validateStep(step, form), [step, form])
  const canGoNext = currentStepError === null

  function updateForm(patch) {
    setForm((prev) => ({ ...prev, ...patch }))
    setStepError('')
    setSaveError('')
  }

  function goNext() {
    const err = validateStep(step, form)
    if (err) {
      setStepError(err)
      return
    }
    setStepError('')
    setStep((s) => Math.min(TOTAL_STEPS, s + 1))
  }

  function goBack() {
    setStepError('')
    setSaveError('')
    setStep((s) => Math.max(1, s - 1))
  }

  function resetForm() {
    setForm(createInitialForm())
    setStep(1)
    setStatus('editing')
    setStepError('')
    setSaveError('')
    setSavedMode('cloud')
  }

  async function savePendingLocally(recordPayload, sensationsPayload) {
    await addPendingRecord({
      localId: createLocalId(),
      userId: user.id,
      createdAtLocal: new Date().toISOString(),
      payload: recordPayload,
      sensationRows: sensationsPayload,
    })
    await refreshPendingCount()
    setSavedMode('pending')
    setStatus('saved')
    setSaveError('')
  }

  async function handleSave() {
    setStepError('')
    setSaveError('')

    // Validar todos los pasos por seguridad antes de guardar.
    for (let s = 1; s <= TOTAL_STEPS; s += 1) {
      const err = validateStep(s, form)
      if (err) {
        setStep(s)
        setStepError(err)
        return
      }
    }

    if (!user) {
      setSaveError('No hay sesión activa. Vuelve a iniciar sesión.')
      return
    }

    const recordPayload = {
      user_id: user.id,
      valence: form.valence,
      valence_intensity: form.valenceIntensity,
      activation: form.activation,
      activation_intensity: form.activationIntensity,
      feeling_word: form.feelingWord.trim(),
      description: form.description.trim() || null,
    }
    const sensationsPayload = form.sensationRows.map((row) => ({
      body_part: row.bodyPart.trim(),
      sensation: row.sensation.trim(),
      intensity: row.intensity,
    }))

    setStatus('saving')

    // Sin conexión: guardar directamente en la cola local.
    if (typeof navigator !== 'undefined' && navigator.onLine === false) {
      try {
        await savePendingLocally(recordPayload, sensationsPayload)
      } catch (err) {
        console.error(err)
        setStatus('editing')
        setSaveError('No se pudo guardar el registro en el dispositivo.')
      }
      return
    }

    try {
      const { data: record, error: recordError } = await supabase
        .from('emotion_records')
        .insert(recordPayload)
        .select('id')
        .single()

      if (recordError) throw recordError

      if (sensationsPayload.length > 0) {
        const sensationsInsert = sensationsPayload.map((row) => ({ ...row, record_id: record.id }))
        const { error: sensationsError } = await supabase
          .from('body_sensations')
          .insert(sensationsInsert)
        if (sensationsError) throw sensationsError
      }

      setSavedMode('cloud')
      setStatus('saved')
      setSaveError('')
    } catch (err) {
      console.error(err)
      // Fallback offline/red: conservar el registro en IndexedDB para sincronizar luego.
      const offline = (typeof navigator !== 'undefined' && navigator.onLine === false) || isNetworkLikeError(err)
      if (offline) {
        try {
          await savePendingLocally(recordPayload, sensationsPayload)
          return
        } catch (localErr) {
          console.error(localErr)
        }
      }
      setStatus('editing')
      setSaveError(
        err?.message
          ? `No se pudo guardar el registro: ${err.message}`
          : 'No se pudo guardar el registro. Inténtalo de nuevo.'
      )
    }
  }

  async function handleExit() {
    await signOut()
  }

  const progressPercent = (step / TOTAL_STEPS) * 100

  return (
    <Layout title="Nuevo registro" hasUnsavedChanges={isDirty}>
      <OfflineStatusBanner
        isOnline={isOnline}
        pendingCount={pendingCount}
        syncing={syncing}
        lastSyncError={lastSyncError}
        onSyncNow={() => syncNow()}
      />

      {status === 'saved' ? (
        <RecordSuccess onNewRecord={resetForm} onExit={handleExit} mode={savedMode} pendingCount={pendingCount} />
      ) : (
        <>
          <p className="muted intro-text">
            Tómate un momento para observar cómo estás ahora mismo. No hay respuestas correctas o incorrectas.
          </p>

          <div className="step-progress" aria-label={`Paso ${step} de ${TOTAL_STEPS}`}>
            <div className="step-progress-header">
              <span className="step-progress-label">Pregunta {step} de {TOTAL_STEPS}</span>
              <span className="step-progress-count">{Math.round(progressPercent)}%</span>
            </div>
            <div className="step-progress-track" aria-hidden="true">
              <div className="step-progress-bar" style={{ width: `${progressPercent}%` }} />
            </div>
          </div>

          <div className="step-content">
            {step === 1 && (
              <StepBodySensations
                rows={form.sensationRows}
                onChange={(rows) => updateForm({ sensationRows: rows })}
              />
            )}
            {step === 2 && (
              <StepValence
                valence={form.valence}
                intensity={form.valenceIntensity}
                onChangeValence={(valence) => updateForm({ valence })}
                onChangeIntensity={(valenceIntensity) => updateForm({ valenceIntensity })}
              />
            )}
            {step === 3 && (
              <StepActivation
                activation={form.activation}
                intensity={form.activationIntensity}
                onChangeActivation={(activation) => updateForm({ activation })}
                onChangeIntensity={(activationIntensity) => updateForm({ activationIntensity })}
              />
            )}
            {step === 4 && (
              <StepFeelingWord
                value={form.feelingWord}
                onChange={(feelingWord) => updateForm({ feelingWord })}
              />
            )}
            {step === 5 && (
              <StepDescription
                value={form.description}
                onChange={(description) => updateForm({ description })}
              />
            )}
          </div>

          {stepError && <p className="message message-error" role="alert">{stepError}</p>}
          {saveError && <p className="message message-error" role="alert">{saveError}</p>}

          <div className="step-nav">
            {step > 1 ? (
              <button type="button" className="btn-secondary" onClick={goBack} disabled={status === 'saving'}>
                Anterior
              </button>
            ) : (
              <span />
            )}

            {step < TOTAL_STEPS ? (
              <button type="button" className="btn-primary" onClick={goNext} disabled={!canGoNext}>
                Siguiente
              </button>
            ) : (
              <button type="button" className="btn-primary" onClick={handleSave} disabled={status === 'saving' || !canGoNext}>
                {status === 'saving' ? 'Guardando registro...' : 'Guardar registro'}
              </button>
            )}
          </div>
        </>
      )}
    </Layout>
  )
}
