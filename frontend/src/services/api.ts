export function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null && !Array.isArray(value)
}

export async function postImage(endpoint: string, file: File, signal: AbortSignal): Promise<unknown> {
  const body = new FormData()
  body.append('file', file)
  const response = await fetch(endpoint, {
    method: 'POST', body, signal: AbortSignal.any([signal, AbortSignal.timeout(30000)]),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => null)
    throw new Error(typeof body?.detail === 'string' ? body.detail : 'Image request failed (HTTP ' + response.status + '). Please retry.')
  }
  return response.json()
}
