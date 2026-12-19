import test from 'node:test'
import assert from 'node:assert/strict'
import { createServer } from 'node:http'
import { remote, handle } from '../server/http.mjs'
import { localDatabase } from '../server/local.mjs'
import { once } from 'node:events'

test('Contrato HTTP con servidor RPC local, cookies y clave privada', async (t) => {
  const { db, rpc } = await localDatabase()
  const listen = async (server) => {
    server.listen(0, '127.0.0.1')
    await once(server, 'listening')
    return 'http://127.0.0.1:' + server.address().port
  }
  const secret = 'sb_secret_prueba'
  const mock = createServer(async (req, res) => {
    if (
      req.url !== '/rest/v1/rpc/amigo_api' ||
      req.headers.apikey !== secret ||
      req.headers.authorization
    ) {
      res.writeHead(403)
      res.end('{}')
      return
    }
    let raw = ''
    for await (const chunk of req) raw += chunk
    res.setHeader('Content-Type', 'application/json')
    try {
      res.end(JSON.stringify(await rpc(JSON.parse(raw).p)))
    } catch (e) {
      res.writeHead(400)
      res.end(JSON.stringify({ message: e.message, code: e.code }))
    }
  })
  const service = remote({
    SUPABASE_URL: await listen(mock),
    SUPABASE_SECRET_KEY: secret,
    APP_SECRET: 'x'.repeat(40),
    VERCEL: '1',
  })
  const api = createServer((req, res) => handle(req, res, service))
  const url = await listen(api)
  t.after(async () => {
    api.close()
    mock.close()
    await db.close()
  })
  const post = (data, cookie = '') =>
    fetch(url, {
      method: 'POST',
      body: JSON.stringify({ ...data, role: 'admin' }),
      headers: { 'x-amigo': '1', 'content-type': 'application/json', cookie },
    })
  assert.equal((await fetch(url)).status, 403)
  const res = await post({
    op: 'create',
    title: 'Grupo',
    names: ['Uno', 'Dos', 'Tres'],
    password: 'solo-test',
  })
  assert.equal(res.status, 200)
  const cookie = res.headers.get('set-cookie')
  assert.match(cookie, /HttpOnly; SameSite=Strict; Max-Age=43200; Secure/)
  const { code } = await res.json()
  const data = await (await post({ op: 'admin', code }, cookie.split(';')[0])).json()
  assert.equal(data.members.length, 3)
  assert.ok(!JSON.stringify(data).includes(secret))
  assert.equal((await post({ op: 'draw', code }, cookie.split(';')[0])).status, 400)
})
