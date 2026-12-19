export function isNetworkLikeError(err) {
  if (!err) return false
  const msg = String(err?.message || err || '').toLowerCase()
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('load failed') ||
    (msg.includes('fetch') && msg.includes('failed')) ||
    (err?.name === 'TypeError' && msg.includes('fetch'))
  )
}

export function isOfflineNow() {
  return typeof navigator !== 'undefined' && navigator.onLine === false
}
