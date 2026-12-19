import { createService } from './core.mjs'
export function remote(env) {
  const { SUPABASE_URL: url, SUPABASE_SECRET_KEY: key, APP_SECRET: secret } = env
  if (!url || !key || !secret || secret.length < 32) return null
  const rpc = async (p) => {
    const headers = { 'Content-Type': 'application/json', apikey: key }
    if (!key.startsWith('sb_secret_')) headers.Authorization = 'Bearer ' + key
    const response = await fetch(url.replace(/\/$/, '') + '/rest/v1/rpc/amigo_api', {
      method: 'POST',
      headers,
      body: JSON.stringify({ p }),
      signal: AbortSignal.timeout(10000),
    })
    const data = await response.json()
    if (!response.ok) throw Object.assign(new Error(data.message), { code: data.code })
    return data
  }
  return createService(rpc, secret, !!env.VERCEL || env.NODE_ENV === 'production')
}
export async function handle(req, res, service) {
  res.setHeader('Cache-Control', 'private, no-store')
  res.setHeader('Content-Type', 'application/json; charset=utf-8')
  const send = (status, data) => {
    res.statusCode = status
    res.end(JSON.stringify(data))
  }
  if (
    req.method !== 'POST' ||
    !req.headers['content-type']?.startsWith('application/json') ||
    req.headers['x-amigo'] !== '1'
  )
    return send(403, { error: 'Solicitud inválida.' })
  if (!service)
    return send(503, {
      error:
        'Falta configurar Supabase y APP_SECRET. Consulta el README o ejecuta npm run dev:local.',
    })
  try {
    let body = req.body
    if (!body) {
      body = ''
      req.setEncoding('utf8')
      for await (const chunk of req) {
        body += chunk
        if (body.length > 16000) throw Error()
      }
    }
    if (typeof body === 'string') body = JSON.parse(body)
    if (!body || JSON.stringify(body).length > 16000) throw Error()
    const cookies = Object.fromEntries(
      (req.headers.cookie || '').split(';').map((c) => c.trim().split('=')),
    )
    const ip =
      req.headers['x-vercel-forwarded-for'] || req.headers['x-real-ip'] || req.socket?.remoteAddress
    const result = await service(body, cookies, ip)
    if (result.cookie) res.setHeader('Set-Cookie', result.cookie)
    send(result.status, result.data)
  } catch {
    send(400, { error: 'Revisa los datos enviados.' })
  }
}
