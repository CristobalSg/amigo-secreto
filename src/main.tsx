import { useState, useEffect, type FormEvent } from 'react'
import { createRoot } from 'react-dom/client'
import {
  ArrowRight,
  ArrowLeft,
  Gift,
  Plus,
  LogIn,
  Eye,
  EyeOff,
  LoaderCircle,
  Users,
  KeyRound,
  PartyPopper,
} from 'lucide-react'
import '@fontsource-variable/dm-sans'
import '@fontsource-variable/fraunces'
import '@fontsource-variable/fraunces/wght-italic.css'
import './styles.css'
import { request, type Role, type Invite } from './api'
import { Wheel } from './Wheel'
import { Room } from './Room'

function Home() {
  return (
    <main className="home">
      <div className="intro">
        <h1>
          Amigo
          <br />
          <em>Secreto</em>
          <span className="period">.</span>
        </h1>
        <p>
          Reúne a tu grupo, comparte las invitaciones y deja que la ruleta revele a quién le
          regalas.
        </p>
        <div className="actions">
          <a className="primary" href="#crear">
            <Plus />
            Crear grupo
          </a>
          <a className="secondary" href="#entrar">
            <LogIn />
            Ya tengo grupo
          </a>
        </div>
      </div>
      <Wheel
        landing
        names={['Camila', 'Lucas', 'Sofía', 'Tomás', 'Isidora', 'Diego', 'Antonia', 'José']}
      />
    </main>
  )
}
function Password({
  confirm = false,
  creating = false,
}: {
  confirm?: boolean
  creating?: boolean
}) {
  const [show, set] = useState(false)
  return (
    <label>
      {confirm ? 'Confirma tu contraseña' : 'Contraseña'}
      <span className="pass">
        <input
          required
          name={confirm ? 'repeat' : 'password'}
          type={show ? 'text' : 'password'}
          minLength={8}
          maxLength={128}
          placeholder={confirm ? 'Escríbela nuevamente' : 'Mínimo 8 caracteres'}
          autoComplete={confirm || creating ? 'new-password' : 'current-password'}
        />
        <button
          type="button"
          className="icon"
          aria-label={show ? 'Ocultar contraseña' : 'Mostrar contraseña'}
          onClick={() => set(!show)}
        >
          {show ? <EyeOff /> : <Eye />}
        </button>
      </span>
    </label>
  )
}
function Access({
  mode,
  token,
  preset,
  initial,
}: {
  mode: string
  token?: string
  preset?: string
  initial: Role
}) {
  const create = mode === 'crear'
  const [role, setRole] = useState<Role>(create ? 'admin' : initial)
  const [inv, setInv] = useState<Invite>()
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const [names, setNames] = useState('')
  const list = names
    .split(/[\n,]+/)
    .map((x) => x.trim())
    .filter(Boolean)
  useEffect(() => {
    if (token)
      request<Invite>('invite', { token })
        .then(setInv)
        .catch((e) => setError(e.message))
  }, [token])
  const join = inv && !inv.registered
  const register = create || join
  async function submit(e: FormEvent<HTMLFormElement>) {
    e.preventDefault()
    if (busy) return
    const f = Object.fromEntries(new FormData(e.currentTarget))
    if (register && f.password !== f.repeat) {
      setError('Las contraseñas no coinciden.')
      return
    }
    setBusy(true)
    setError('')
    try {
      const { code, id } = await request<{ code: string; id?: string }>(
        create ? 'create' : join ? 'join' : 'login',
        {
          role,
          password: f.password,
          title: f.title,
          names: list,
          date: f.date || null,
          budget: f.budget ? Number(f.budget) : null,
          name: inv?.name || f.name,
          code: inv?.code || f.code,
          token,
        },
      )
      location.replace('#' + role + '/' + code + (id ? '/' + id : ''))
    } catch (err) {
      setError((err as Error).message)
    } finally {
      setBusy(false)
    }
  }
  if (token && !inv)
    return (
      <main className="panel center">
        {error || 'Abriendo tu invitación…'}
        <a href="#entrar">Ir al ingreso</a>
      </main>
    )
  return (
    <main className={'panel ' + (create ? 'wide' : '')}>
      <a className="back" href="#">
        <ArrowLeft />
        Inicio
      </a>
      <h2>{create ? 'Crea tu grupo' : inv ? '¡Hola, ' + inv.name + '!' : 'Entra a tu grupo'}</h2>
      {inv && (
        <p>
          <b>{inv.title}</b> · Código {inv.code}
        </p>
      )}
      {join && (
        <p>
          Crea una contraseña personal para confirmar tu lugar. Guarda el enlace para volver
          después.
        </p>
      )}
      {!create && !inv && (
        <div className="tabs">
          <button onClick={() => setRole('player')} aria-pressed={role === 'player'}>
            <Users />
            Participante
          </button>
          <button onClick={() => setRole('admin')} aria-pressed={role === 'admin'}>
            <KeyRound />
            Organizador
          </button>
        </div>
      )}
      <form className="stack" onSubmit={submit}>
        {create ? (
          <>
            <label>
              Nombre del grupo
              <input name="title" maxLength={60} required placeholder="Navidad en familia" />
            </label>
            <div className="fields">
              <label>
                Presupuesto por regalo
                <input
                  name="budget"
                  type="number"
                  min={0}
                  max={99999999}
                  placeholder="Opcional · CLP"
                />
              </label>
              <label>
                Día del intercambio
                <input name="date" type="date" />
              </label>
            </div>
            <label>
              Participantes ({list.length}/40)
              <textarea
                required
                placeholder={'Camila\nCristóbal\nAntonia'}
                value={names}
                onChange={(e) => setNames(e.target.value)}
                rows={4}
                maxLength={1600}
              />
              <small>
                De 3 a 40 nombres, separados por comas o saltos de línea. Inclúyete si también vas a
                jugar.
              </small>
            </label>
            <hr />
            <b>Acceso del organizador</b>
            <small>
              Guarda esta clave. La necesitarás para administrar el grupo y no se puede recuperar
              por correo.
            </small>
          </>
        ) : (
          !inv && (
            <>
              <label>
                Código del grupo
                <input
                  className="uppercase"
                  name="code"
                  required
                  defaultValue={preset}
                  maxLength={8}
                  placeholder="8 caracteres"
                  autoCapitalize="characters"
                />
              </label>
              {role === 'player' && (
                <label>
                  Tu nombre
                  <input
                    name="name"
                    required
                    maxLength={36}
                    placeholder="Como figura en la invitación"
                    autoComplete="username"
                  />
                </label>
              )}
            </>
          )
        )}
        <div className={register ? 'fields' : ''}>
          <Password creating={!!register} />
          {register && <Password confirm />}
        </div>
        {error && (
          <div className="error" role="alert">
            {error}
          </div>
        )}
        <button className="primary" disabled={busy}>
          {busy ? (
            <LoaderCircle className="animate-spin" />
          ) : create ? (
            'Crear grupo'
          ) : join ? (
            'Confirmar participación'
          ) : (
            'Ingresar'
          )}
          <ArrowRight />
        </button>
        {!register && role === 'player' && (
          <small>
            Para registrarte por primera vez o recuperar tu acceso, pide un enlace personal al
            organizador.
          </small>
        )}
      </form>
    </main>
  )
}
function App() {
  const [route, set] = useState(location.hash)
  useEffect(() => {
    const changed = () => {
      set(location.hash)
      window.scrollTo(0, 0)
    }
    window.addEventListener('hashchange', changed)
    return () => window.removeEventListener('hashchange', changed)
  }, [])
  const [page, a, b] = route.slice(1).split('/')
  return (
    <div className="shell">
      <header>
        <a className="brand" href="#">
          <Gift />
          Amigo Secreto
        </a>
        {import.meta.env.MODE === 'sandbox' && <small>Prueba local</small>}
        {!page && (
          <a href="#entrar" className="toplink">
            Ingresar <ArrowRight />
          </a>
        )}
      </header>
      <div className="content" key={route}>
        {page === 'crear' || page === 'entrar' || page === 'i' ? (
          <Access
            mode={page}
            token={page === 'i' ? a : undefined}
            initial={a === 'admin' ? 'admin' : 'player'}
            preset={b}
          />
        ) : (page === 'admin' || page === 'player') && a ? (
          <Room role={page} code={a} expectedId={b} />
        ) : (
          <Home />
        )}
      </div>
      <footer>
        <PartyPopper />
        Amigo Secreto <span>✦</span> Hecho para compartir
      </footer>
    </div>
  )
}
createRoot(document.getElementById('root')!).render(<App />)
