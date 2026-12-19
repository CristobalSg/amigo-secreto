import { randomBytes, randomInt, createHmac, scrypt, timingSafeEqual } from 'node:crypto'
import { promisify } from 'node:util'
const derive = promisify(scrypt)
const passwordKey = async (pass, salt) =>
  (await derive(pass, salt, 32, { N: 32768, r: 8, p: 3, maxmem: 64 * 1024 * 1024 })).toString(
    'base64url',
  )
const equal = (a, b) =>
  Buffer.byteLength(a) === Buffer.byteLength(b) && timingSafeEqual(Buffer.from(a), Buffer.from(b))
const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'
const newCode = () => Array.from({ length: 8 }, () => alphabet[randomInt(alphabet.length)]).join('')
const clean = (s) => (typeof s === 'string' ? s.normalize('NFC').trim().replace(/\s+/g, ' ') : '')
const errors = {
  INVALID_ACCESS: 'Revisa el código, el nombre y la contraseña.',
  OLD_LINK: 'El enlace o la sesión ya no es válido. Solicita la invitación actual.',
  TAKEN: 'Este acceso ya está registrado. Vuelve a abrir el enlace e inicia sesión.',
  NOT_READY: 'El sorteo aún no está disponible. Todos deben registrarse primero.',
  LOCKED: 'El grupo ya fue sorteado. Las asignaciones están bloqueadas.',
  BAD_SIZE: 'El grupo debe tener entre 3 y 40 personas.',
  23505: 'Ya existe ese nombre en el grupo. Usa un apellido para distinguirlo.',
}
class Failure extends Error {
  constructor(message, status = 400) {
    super(message)
    this.status = status
  }
}
function fail(message, status) {
  throw new Failure(message, status)
}
function named(input) {
  const name = clean(input)
  if (!name || name.length > 36) fail('Cada nombre debe tener entre 1 y 36 caracteres.')
  return { name, key: name.toLowerCase() }
}
export function createService(rpc, secret, secure = true) {
  const sign = (s) => createHmac('sha256', secret).update(s).digest('base64url')
  function pack(info) {
    const raw = Buffer.from(JSON.stringify(info)).toString('base64url')
    return raw + '.' + sign(raw)
  }
  function unpack(value, type) {
    const [raw, sig, extra] = String(value || '').split('.')
    if (!sig || extra !== undefined || !equal(sig, sign(raw))) return null
    const data = JSON.parse(Buffer.from(raw, 'base64url').toString())
    return data.type === type && (!data.exp || data.exp > Date.now()) ? data : null
  }
  async function run(body, cookies, ip) {
    const { op, password } = body
    const admin = body.role === 'admin'
    const role = admin ? 'admin' : 'player'
    const code = clean(body.code).toUpperCase()
    const cookie = 'as_' + role + '_' + code
    const session = unpack(cookies[cookie], role)
    function setCookie(value, key = cookie) {
      return (
        key +
        '=' +
        value +
        '; Path=/; HttpOnly; SameSite=Strict; Max-Age=' +
        (value ? 43200 : 0) +
        (secure ? '; Secure' : '')
      )
    }
    const enter = (id, rev) => ({
      data: { code, id },
      cookie: setCookie(pack({ type: role, code, id, rev, exp: Date.now() + 43200000 })),
    })
    const limit = async (k, max) => {
      if ((await rpc({ op: 'limit', bucket: sign(k) })) > max)
        fail('Demasiados intentos. Vuelve a probar en 10 minutos.', 429)
    }
    if (['create', 'login', 'join'].includes(op)) {
      if (typeof password !== 'string' || password.length < 8 || password.length > 128)
        fail('Usa entre 8 y 128 caracteres para tu contraseña.')
      await limit('IP:' + ip, 120)
    }
    async function hash() {
      const salt = randomBytes(16).toString('hex')
      return salt + ':' + (await passwordKey(password, salt))
    }
    if (op === 'create') {
      if (!admin) fail('Acceso inválido.')
      await limit('create:' + ip, 15)
      const title = clean(body.title),
        budget = body.budget ?? null,
        date = body.date || null
      if (!title || title.length > 60) fail('Indica un nombre de grupo de hasta 60 caracteres.')
      if (budget !== null && (!Number.isInteger(budget) || budget < 0 || budget > 99999999))
        fail('Monto inválido.')
      if (
        date &&
        (!/^\d{4}-\d\d-\d\d$/.test(date) ||
          isNaN(Date.parse(date)) ||
          new Date(date).toISOString().slice(0, 10) !== date)
      )
        fail('Fecha inválida.')
      if (!Array.isArray(body.names) || body.names.length < 3 || body.names.length > 40)
        fail(errors.BAD_SIZE)
      const names = body.names.map(named)
      if (new Set(names.map((n) => n.key)).size !== names.length) fail(errors['23505'])
      const generated = newCode()
      await rpc({ op, code: generated, title, budget, date, names, hash: await hash() })
      const value = pack({ type: 'admin', code: generated, exp: Date.now() + 43200000 })
      return { data: { code: generated }, cookie: setCookie(value, 'as_admin_' + generated) }
    }
    if (op === 'invite' || op === 'join') {
      const invite = unpack(body.token, 'invitation')
      if (!invite || admin) fail(errors.OLD_LINK)
      const { id, rev } = invite
      if (op === 'invite')
        return { data: { ...(await rpc({ op, code: invite.code, id, rev })), code: invite.code } }
      if (code !== invite.code) fail(errors.OLD_LINK)
      await limit('join:' + id, 15)
      await rpc({ op, code, id, rev, hash: await hash() })
      return enter(id, rev)
    }
    if (!/^[A-Z2-9]{8}$/.test(code)) fail('El código del grupo tiene 8 caracteres.')
    if (op === 'login') {
      const key = admin ? '' : named(body.name).key
      await limit('login:' + code + ':' + role + ':' + key, 12)
      const credentials = await rpc({ op: 'credentials', code, role, key })
      const [salt, expected] = (credentials.hash || 'none:missing').split(':')
      if (!equal(await passwordKey(password, salt), expected)) fail(errors.INVALID_ACCESS)
      return enter(credentials.id, credentials.rev)
    }
    if (op === 'logout') return { data: {}, cookie: setCookie('') }
    if (
      !session ||
      session.code !== code ||
      (!admin && body.expectedId && body.expectedId !== session.id)
    )
      fail('Inicia sesión para continuar.', 401)
    if (!admin && ['player', 'reveal'].includes(op)) {
      return { data: await rpc({ op, code, id: session.id, rev: session.rev }) }
    }
    if (!admin) fail('Acceso restringido.', 403)
    if (op === 'admin') {
      const data = await rpc({ op, code })
      for (const member of data.members) {
        if (!member.joined)
          member.token = pack({ type: 'invitation', code, id: member.id, rev: member.rev })
      }
      return { data }
    }
    if (op === 'add') return { data: await rpc({ op, code, ...named(body.name) }) }
    if (op === 'draw') return { data: await rpc({ op, code }) }
    if (
      ['reset', 'remove'].includes(op) &&
      /^[a-f0-9-]{36}$/.test(body.id) &&
      Number.isInteger(body.rev)
    ) {
      return { data: await rpc({ op, code, id: body.id, rev: body.rev }) }
    }
    fail('Operación desconocida.')
  }
  return async (body, cookies = {}, ip = 'local') => {
    try {
      return { status: 200, ...(await run(body, cookies, ip)) }
    } catch (err) {
      const known = errors[err.code] || errors[err.message]
      if (known || err instanceof Failure)
        return {
          status: err.status || (err.message === 'OLD_LINK' ? 401 : 400),
          data: { error: known || err.message },
        }
      console.error('amigo_api', err.code || err.name)
      return {
        status: 503,
        data: {
          error: 'No se pudo consultar la base de datos. Revisa la conexión y la migración.',
        },
      }
    }
  }
}
