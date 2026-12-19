import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createService } from '../server/core.mjs'
import { localDatabase } from '../server/local.mjs'

test('Partida completa con PostgreSQL local, credenciales, permisos y concurrencia', async (t) => {
  const { db, rpc } = await localDatabase()
  t.after(() => db.close())
  const api = createService(rpc, 'solo-test')
  const password = 'Sorteo2026!'
  let code
  function client(role) {
    const jar = {}
    return async (op, fields = {}, status = 200) => {
      const res = await api({ code, op, role, ...fields }, jar)
      assert.equal(res.status, status, op + ' ' + JSON.stringify(res.data))
      if (res.cookie) {
        const [k, v] = res.cookie.split(';')[0].split('=')
        jar[k] = v
      }
      return res.data
    }
  }
  const admin = client('admin'),
    guest = client('player')
  const names = ['Antonia', 'Juan', 'María', 'Pedro', 'Yuri', 'José']
  await admin('create', { names: ['A', 'a', 'c'], title: 'Prueba', password }, 400)
  code = (await admin('create', { title: 'Familia', names, password })).code
  await guest('admin', {}, 401)
  await guest('reveal', {}, 401)
  await admin('add', { name: 'Francisca' })
  const extra = (await admin('admin')).members.find((x) => x.name === 'Francisca')
  await admin('remove', extra)
  const members = (await admin('admin')).members
  assert.equal(members.length, 6)
  const clients = members.map(() => client('player'))
  await admin('draw', {}, 400)
  await guest('invite', { token: members[0].token + 'x' }, 400)
  for (const [i, m] of members.entries()) {
    const { token } = m
    assert.equal((await guest('invite', { token })).name, m.name)
    await clients[i]('join', { token, password })
    if (i === 0) {
      await clients[i]('reveal', {}, 400)
      await clients[i]('admin', {}, 403)
      await clients[i]('player', { expectedId: members[1].id }, 401)
      await clients[i]('draw', {}, 403)
      await admin('draw', {}, 400)
      await guest('join', { token, password }, 400)
    }
  }
  const results = await Promise.allSettled([admin('draw'), admin('draw')])
  assert.equal(results.filter((r) => r.status === 'fulfilled').length, 1)
  await admin('draw', {}, 400)
  await admin('remove', members[0], 400)
  await admin('add', { name: 'Último' }, 400)
  const targets = []
  for (const [i, player] of clients.entries()) {
    const state = await player('player')
    assert.equal(state.target, null)
    assert.equal(state.others.includes(state.name), false)
    const { target } = await player('reveal', { id: members[(i + 1) % 6].id })
    assert.notEqual(target, state.name)
    assert.equal((await player('reveal')).target, target)
    targets.push(target)
  }
  assert.deepEqual([...targets].sort(), [...names].sort())
  assert.ok((await admin('admin')).members.every((m) => m.seen && !m.token && !m.target))
  await guest('login', { name: members[0].name, password: 'incorrecta' }, 400)
  await guest('login', { name: members[0].name, password })
  assert.equal((await guest('reveal')).target, targets[0])
  await admin('reset', members[0])
  await guest('player', {}, 401)
  await guest('invite', { token: members[0].token }, 401)
  await guest('join', {
    token: (await admin('admin')).members[0].token,
    password: 'OtraClaveNueva',
  })
  assert.equal((await guest('reveal')).target, targets[0])
  await guest('logout')
  await guest('reveal', {}, 401)
  await admin('logout')
  await admin('login', { password })
  assert.ok((await admin('admin')).drawn)
  const roles = await db.query(
    "select has_function_privilege('anon','public.amigo_api(jsonb)','execute') a,has_function_privilege('authenticated','public.amigo_api(jsonb)','execute') b,has_function_privilege('service_role','public.amigo_api(jsonb)','execute') c",
  )
  assert.deepEqual(roles.rows[0], { a: false, b: false, c: true })
})

test('Tamaños de grupo, integridad del ciclo, independencia y sorteo único', async (t) => {
  const { db, rpc } = await localDatabase()
  t.after(() => db.close())
  for (const size of [3, 4, 5, 8, 11, 20, 39, 40]) {
    const code = 'TEST' + size
    const names = Array.from({ length: size }, (_, index) => ({
      name: 'Persona ' + index,
      key: 'persona ' + index,
    }))
    await rpc({ op: 'create', code, names, title: 'Grupo ' + size, hash: 'hash' })
    await db.query("update amigo.members set password_hash='test' where game=$1", [code])
    await rpc({ op: 'draw', code })
    const { rows } = await db.query('select giver,recipient from amigo.assignments where game=$1', [
      code,
    ])
    const cycle = new Map(rows.map((r) => [r.giver, r.recipient]))
    const visited = new Set()
    let current = rows[0].giver
    for (let i = 0; i < size; i++) {
      assert.ok(cycle.has(current))
      assert.notEqual(current, cycle.get(current))
      visited.add(current)
      current = cycle.get(current)
    }
    assert.equal(current, rows[0].giver)
    assert.equal(visited.size, size)
    await assert.rejects(rpc({ op: 'draw', code }), /LOCKED/)
  }
})
