export type Role = 'admin' | 'player'
export type Invite = { name: string; code: string; title: string; registered: boolean }
export type Member = {
  id: string
  name: string
  rev: number
  joined: boolean
  seen: boolean
  token?: string
}
export type Game = {
  code: string
  title: string
  date: string | null
  budget: number | null
  drawn: boolean
}
export type Admin = Game & { members: Member[] }
export type Player = Game & {
  name: string
  others: string[]
  joined: number
  seen: boolean
  target: string | null
}
export class ApiError extends Error {
  constructor(
    message: string,
    public status: number,
  ) {
    super(message)
  }
}
export async function request<T = unknown>(
  op: string,
  fields: Record<string, unknown> = {},
): Promise<T> {
  const response = await fetch('/api/game', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', 'X-Amigo': '1' },
    body: JSON.stringify({ op, ...fields }),
    signal: AbortSignal.timeout(18000),
  }).catch(() => {
    throw new Error('No hay conexión. Vuelve a intentarlo.')
  })
  const result = await response.json().catch(() => {
    throw new Error('La API no respondió. Revisa la configuración del servidor.')
  })
  if (!response.ok) throw new ApiError(result.error || 'Ocurrió un error.', response.status)
  return result
}
export function go(hash: string) {
  location.hash = hash
}
export const money = (value: number) =>
  new Intl.NumberFormat('es-CL', { style: 'currency', currency: 'CLP' }).format(value)
