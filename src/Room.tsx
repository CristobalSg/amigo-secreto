import { useEffect, useState, useRef, type FormEvent } from 'react'
import {
  Check,
  Copy,
  MessageCircle,
  Trash2,
  KeyRound,
  Plus,
  LogOut,
  CalendarDays,
  Gift,
  Shuffle,
  Eye,
  EyeOff,
  RotateCw,
  Users,
  Ticket,
  LockKeyhole,
  CircleCheck,
  Share2,
} from 'lucide-react'
import confetti from 'canvas-confetti'
import {
  request,
  go,
  money,
  ApiError,
  type Admin,
  type Player,
  type Member,
  type Role,
} from './api'
import { Wheel } from './Wheel'

function CopyButton({ value, label }: { value: string; label: string }) {
  const [done, set] = useState(false)
  async function copy() {
    try {
      await navigator.clipboard.writeText(value)
      set(true)
      setTimeout(() => set(false), 2000)
    } catch {
      window.prompt('Copia este texto', value)
    }
  }
  return (
    <button type="button" className="textbtn" onClick={copy}>
      {done ? <Check /> : <Copy />}
      {done ? 'Copiado' : label}
    </button>
  )
}
function Organizer({ game, refresh }: { game: Admin; refresh: () => Promise<void> }) {
  const [busy, setBusy] = useState(false)
  const [adding, setAdding] = useState('')
  const [error, setError] = useState('')
  const [selected, select] = useState<string>('')
  const count = game.members.length
  const ready = game.members.filter((m) => (game.drawn ? m.seen : m.joined)).length
  async function change(op: string, m?: Member) {
    if (busy) return
    const note =
      op === 'draw'
        ? 'Se sorteará a todo el grupo una sola vez. Después no podrás editar la lista ni repetir el sorteo. ¿Continuar?'
        : op === 'reset'
          ? '¿Generar un enlace nuevo para ' +
            m?.name +
            '? Se invalidarán el enlace, la contraseña y la sesión anteriores. Se conservará el resultado.'
          : op === 'remove'
            ? '¿Quitar a ' + m?.name + ' del grupo?'
            : ''
    if (note && !window.confirm(note)) return
    setBusy(true)
    setError('')
    try {
      await request(op, { role: 'admin', code: game.code, id: m?.id, rev: m?.rev, name: adding })
      if (op === 'add') setAdding('')
      select(op === 'reset' ? m!.id : '')
      await refresh()
    } catch (e) {
      setError((e as Error).message)
      await refresh()
    } finally {
      setBusy(false)
    }
  }
  const add = (e: FormEvent) => {
    e.preventDefault()
    change('add')
  }
  return (
    <div className="stack">
      <div className="codebar">
        <b>
          <Ticket /> {game.code}
        </b>
        <CopyButton value={game.code} label="Copiar código" />
      </div>
      <small>Guarda el código para volver a entrar como organizador.</small>
      <section className="meter">
        <div className="flex justify-between items-center gap-2">
          <strong>{game.drawn ? 'Resultados abiertos' : 'Participación confirmada'}</strong>
          <b>
            {ready} de {count}
          </b>
        </div>
        <progress value={ready} max={count} />
        {game.drawn ? (
          <div className="note">
            <LockKeyhole />
            Sorteo realizado. Cada persona puede entrar con su enlace.
          </div>
        ) : (
          <button
            className="primary"
            disabled={ready !== count || busy}
            onClick={() => change('draw')}
          >
            <Shuffle />
            Realizar sorteo
          </button>
        )}
      </section>
      <div>
        <h3>Participantes</h3>
        {!game.drawn && (
          <p className="muted">
            Envía cada enlace por privado. Si juegas, abre tu propia invitación y crea una clave de
            participante.
          </p>
        )}
      </div>
      {error && (
        <div role="alert" className="error">
          {error}
        </div>
      )}
      <ul>
        {game.members.map((m, i) => {
          const link = location.origin + location.pathname + '#i/' + m.token
          const text =
            '¡Hola, ' +
            m.name +
            '! Te invito al Amigo Secreto de ' +
            game.title +
            '. Abre tu enlace personal, crea tu clave y guárdalo para consultar el resultado. Código del grupo: ' +
            game.code +
            '\n' +
            link
          return (
            <li key={m.id}>
              <div className="person">
                <div className={'avatar a' + (i % 3)}>{m.name[0].toUpperCase()}</div>
                <div className="grow min-w-0">
                  <b>{m.name}</b>
                  <small>
                    {!m.joined
                      ? 'Por confirmar'
                      : game.drawn
                        ? m.seen
                          ? 'Abrió su resultado'
                          : 'Sin abrir'
                        : 'Confirmado'}
                  </small>
                </div>
                {m.token && (
                  <button className="textbtn" onClick={() => select(selected === m.id ? '' : m.id)}>
                    <Share2 />
                    Invitar
                  </button>
                )}
                {m.joined && <CircleCheck className="check" />}
                <button
                  className="icon"
                  title={'Renovar acceso de ' + m.name}
                  aria-label={'Renovar acceso de ' + m.name}
                  onClick={() => change('reset', m)}
                  disabled={busy}
                >
                  <KeyRound />
                </button>
                {!game.drawn && count > 3 && (
                  <button
                    className="icon"
                    aria-label={'Quitar a ' + m.name}
                    onClick={() => change('remove', m)}
                    disabled={busy}
                  >
                    <Trash2 />
                  </button>
                )}
              </div>
              {m.token && selected === m.id && (
                <div className="share">
                  <CopyButton value={link} label="Copiar enlace" />
                  <a
                    className="textbtn"
                    href={'https://wa.me/?text=' + encodeURIComponent(text)}
                    target="_blank"
                    rel="noreferrer"
                  >
                    <MessageCircle />
                    WhatsApp
                  </a>
                  <a className="textbtn" href={link} target="_blank" rel="noreferrer">
                    Soy {m.name}
                  </a>
                </div>
              )}
            </li>
          )
        })}
      </ul>
      {!game.drawn && count < 40 && (
        <form onSubmit={add} className="flex gap-2">
          <input
            required
            maxLength={36}
            placeholder="Nuevo participante"
            aria-label="Nuevo participante"
            value={adding}
            onChange={(e) => setAdding(e.target.value)}
          />
          <button className="secondary" disabled={busy}>
            <Plus />
            Agregar
          </button>
        </form>
      )}
      <small>
        Usa el botón de la llave para renovar una invitación o recuperar el acceso de alguien.
        Verifica su identidad antes de enviar el nuevo enlace.
      </small>
    </div>
  )
}
function Participant({
  game,
  refresh,
  expectedId,
}: {
  game: Player
  refresh: () => Promise<void>
  expectedId?: string
}) {
  const [rotation, turn] = useState(0)
  const [busy, setBusy] = useState(false)
  const [target, setTarget] = useState('')
  const [seen, setSeen] = useState(game.seen)
  const [error, setError] = useState('')
  const alive = useRef(true)
  useEffect(() => {
    alive.current = true
    return () => {
      alive.current = false
    }
  }, [])
  async function spin(skip: boolean) {
    if (busy) return
    setBusy(true)
    setError('')
    try {
      const { target } = await request<Player>('reveal', {
        role: 'player',
        code: game.code,
        expectedId,
      })
      if (!target || !game.others.includes(target)) throw new Error('Vuelve a cargar el grupo.')
      const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches
      if (!skip && !reduced) {
        const stop = 360 - (game.others.indexOf(target) * 360) / game.others.length
        turn((prev) => Math.ceil(prev / 360) * 360 + 1800 + stop)
        await new Promise((r) => setTimeout(r, 4700))
      }
      if (!alive.current) return
      setTarget(target)
      setSeen(true)
      if (!skip && !reduced)
        void confetti({
          particleCount: 115,
          spread: 86,
          origin: { y: 0.56 },
          colors: ['#b93636', '#ecc06e', '#20624e', '#ed8066'],
        })
    } catch (e) {
      setError((e as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (!game.drawn)
    return (
      <div className="center stack">
        <div className="stamp">
          <Users />
        </div>
        <h3>¡Ya estás dentro, {game.name}!</h3>
        <p>
          {game.joined} de {game.others.length + 1} personas confirmaron su participación.
        </p>
        <progress max={game.others.length + 1} value={game.joined} />
        <p>
          Cuando el organizador haga el sorteo, aquí aparecerá tu ruleta. Puedes esperar o volver
          con tu enlace.
        </p>
        <button className="secondary" onClick={refresh}>
          <RotateCw />
          Actualizar
        </button>
      </div>
    )
  return (
    <div className="center stack">
      {target ? (
        <div className="result stack center" aria-live="polite">
          <div className="stamp">
            <Gift />
          </div>
          <p>¡{game.name}, te toca regalarle a…</p>
          <h2>{target}!</h2>
          <p>Guarda el secreto. Puedes volver a consultarlo con tu contraseña.</p>
          <button
            className="secondary"
            onClick={() => {
              setTarget('')
              turn(0)
            }}
          >
            <EyeOff />
            Ocultar resultado
          </button>
        </div>
      ) : (
        <>
          <p>{game.name}, ¿a quién le regalas?</p>
          <Wheel names={game.others} rotation={rotation} />
          {error && (
            <div role="alert" className="error">
              {error}
            </div>
          )}
          <button className="primary" disabled={busy} onClick={() => spin(seen)}>
            {busy ? (
              'Revelando…'
            ) : seen ? (
              <>
                <Eye />
                Ver mi resultado
              </>
            ) : (
              <>
                <RotateCw />
                Girar la ruleta
              </>
            )}
          </button>
          {seen && !busy && (
            <button className="textbtn" onClick={() => spin(false)}>
              Repetir animación
            </button>
          )}
          <small>El sorteo ya está hecho. La ruleta siempre mostrará a la misma persona.</small>
        </>
      )}
    </div>
  )
}

export function Room({
  role,
  code,
  expectedId,
}: {
  role: Role
  code: string
  expectedId?: string
}) {
  const [game, setGame] = useState<Admin | Player>()
  const [error, setError] = useState('')
  const current = useRef(0)
  async function refresh() {
    const id = ++current.current
    try {
      const data = await request<Admin | Player>(role, { role, code, expectedId })
      if (id === current.current) {
        setGame(data)
        setError('')
      }
    } catch (e) {
      if (id !== current.current) return
      if (e instanceof ApiError && e.status === 401) go('entrar/' + role + '/' + code)
      else setError((e as Error).message)
    }
  }
  async function leave() {
    try {
      await request('logout', { role, code })
      location.replace('#')
    } catch (e) {
      setError((e as Error).message)
    }
  }
  useEffect(() => {
    refresh()
    const update = () => {
      if (!document.hidden) refresh()
    }
    const timer = setInterval(update, 9000)
    document.addEventListener('visibilitychange', update)
    return () => {
      clearInterval(timer)
      current.current++
      document.removeEventListener('visibilitychange', update)
    }
  }, [code, role])
  if (!game)
    return (
      <main className="panel center">
        {error || 'Abriendo el grupo…'}
        {error && (
          <button className="secondary" onClick={refresh}>
            Reintentar
          </button>
        )}
      </main>
    )
  return (
    <main className={'panel ' + (role === 'admin' ? 'wide' : 'play')}>
      <div className="toolbar">
        <small>{role === 'admin' ? 'Organizador' : 'Participante · ' + game.code}</small>
        <button className="textbtn" onClick={leave}>
          <LogOut />
          Salir
        </button>
      </div>
      <h2>{game.title}</h2>
      <div className="facts">
        {game.date && (
          <span>
            <CalendarDays />
            {new Date(game.date + 'T12:00:00').toLocaleDateString('es-CL', {
              day: 'numeric',
              month: 'long',
              year: 'numeric',
            })}
          </span>
        )}
        {game.budget !== null && (
          <span>
            <Gift />
            {money(game.budget)}
          </span>
        )}
      </div>
      {error && (
        <div className="error" role="alert">
          {error}
        </div>
      )}
      {'members' in game ? (
        <Organizer game={game} refresh={refresh} />
      ) : (
        <Participant expectedId={expectedId} key={game.name} game={game} refresh={refresh} />
      )}
    </main>
  )
}
