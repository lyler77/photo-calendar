const ALLOWED_PARAMS = new Set([
  'type',
  'count',
  'failed',
])

export function track(eventName, params = {}) {
  if (
    typeof window === 'undefined' ||
    typeof eventName !== 'string' ||
    typeof window.umami?.track !== 'function'
  ) {
    return
  }

  // Only send the small set of anonymous event properties used by the app.
  const safeParams = {}

  for (const [key, value] of Object.entries(params ?? {})) {
    if (!ALLOWED_PARAMS.has(key)) continue

    if (
      typeof value === 'string' ||
      typeof value === 'boolean' ||
      (typeof value === 'number' && Number.isFinite(value))
    ) {
      safeParams[key] = value
    }
  }

  try {
    const result = Object.keys(safeParams).length
      ? window.umami.track(eventName, safeParams)
      : window.umami.track(eventName)

    // Analytics failures must never interrupt the calendar.
    result?.catch?.(() => {})
  } catch {
    // Ignore analytics errors.
  }
}
