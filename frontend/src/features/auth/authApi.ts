function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null
}

function messageFromBody(body: unknown) {
  if (typeof body === 'string' && body.trim()) return body
  if (!isRecord(body)) return null

  for (const key of ['error', 'message']) {
    if (typeof body[key] === 'string' && body[key].trim()) return body[key]
  }
  return null
}

export async function getAuthApiErrorMessage(error: unknown) {
  if (isRecord(error) && isRecord(error.context) && typeof error.context.json === 'function') {
    try {
      const body = await error.context.json()
      const message = messageFromBody(body)
      if (message) return message
    } catch {
      // Fall back to the function error when its response body is not JSON.
    }
  }

  if (error instanceof Error && error.message) return error.message
  if (isRecord(error) && typeof error.message === 'string' && error.message) return error.message
  return 'The request could not be completed.'
}
