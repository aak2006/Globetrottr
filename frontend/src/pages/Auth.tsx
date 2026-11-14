import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { Link, useNavigate, useSearchParams } from 'react-router-dom'
import { AlertBanner, Button, Card, Input } from '../components/ui'
import { useAuth } from '../lib/authContext'
import type { Role } from '../lib/authContext'
import { cn } from '../lib/cn'

type Mode = 'login' | 'register'
type Field = 'name' | 'companyName' | 'email' | 'password' | 'confirm'
type Errors = Partial<Record<Field, string>>

const home: Record<Role, string> = { company: '/company/dashboard', traveller: '/traveller/dashboard' }
const emailOk = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim())
const emptyForm: Record<Field, string> = { name: '', companyName: '', email: '', password: '', confirm: '' }

export default function Auth() {
  const [params, setParams] = useSearchParams()
  const navigate = useNavigate()
  const { signIn } = useAuth()

  const mode: Mode = params.get('mode') === 'register' ? 'register' : 'login'
  const role: Role = params.get('role') === 'company' ? 'company' : 'traveller'

  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Errors>({})
  const [loading, setLoading] = useState(false)

  const setView = (next: { mode?: Mode; role?: Role }) => {
    setParams({ mode: next.mode ?? mode, role: next.role ?? role }, { replace: true })
    setErrors({})
  }

  const set = (field: Field) => (e: ChangeEvent<HTMLInputElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((er) => ({ ...er, [field]: undefined }))
  }

  const validate = (): Errors => {
    const e: Errors = {}
    if (mode === 'register') {
      if (!form.name.trim()) e.name = 'Enter your name'
      if (role === 'company' && !form.companyName.trim()) e.companyName = 'Enter your company name'
    }
    if (!emailOk(form.email)) e.email = 'Enter a valid email address'
    if (mode === 'register') {
      if (form.password.length < 8) e.password = 'Use at least 8 characters'
      if (form.confirm !== form.password) e.confirm = 'Passwords do not match'
    } else if (!form.password) {
      e.password = 'Enter your password'
    }
    return e
  }

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (loading) return // Button ignores clicks while loading, but a form can still submit
    const found = validate()
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    await new Promise((r) => setTimeout(r, 600)) // TODO Saturday: replace with Supabase auth
    signIn({
      name: mode === 'register' ? form.name.trim() : form.email.split('@')[0],
      email: form.email.trim(),
      role,
      companyName: role === 'company' ? form.companyName.trim() || undefined : undefined,
    })
    navigate(home[role])
  }

  const demo = (r: Role) => {
    signIn(
      r === 'company'
        ? { name: 'Demo Company', email: 'company@demo.com', role: 'company', companyName: 'Demo Tours' }
        : { name: 'Demo Traveller', email: 'traveller@demo.com', role: 'traveller' },
    )
    navigate(home[r])
  }

  return (
    <div className="mx-auto max-w-md">
      <h1 className="text-center text-4xl">
        {mode === 'login' ? 'Welcome back' : 'Create your account'}
      </h1>
      <p className="mt-1 text-center text-sm text-ink/70">
        {role === 'company' ? 'Manage trips and approve itineraries.' : 'Get an itinerary that fits you.'}
      </p>

      <Card className="mt-6">
        <div className="grid grid-cols-2 gap-1 rounded-lg bg-stone-100 p-1">
          {(['traveller', 'company'] as Role[]).map((r) => (
            <button
              key={r}
              type="button"
              aria-pressed={role === r}
              onClick={() => setView({ role: r })}
              className={cn(
                'rounded-md px-3 py-2 text-sm font-medium transition-colors',
                role === r ? 'bg-white text-navy shadow-sm' : 'text-ink/60 hover:text-ink',
              )}
            >
              {r === 'company' ? 'Travel company' : 'Traveller'}
            </button>
          ))}
        </div>

        <div className="mt-4">
          <AlertBanner variant="info">Demo mode: any valid email and password will work.</AlertBanner>
        </div>

        <form onSubmit={onSubmit} noValidate className="mt-4 space-y-4">
          {mode === 'register' && (
            <>
              <Input name="name" label="Full name" value={form.name} onChange={set('name')} error={errors.name} autoComplete="name" />
              {role === 'company' && (
                <Input name="companyName" label="Company name" value={form.companyName} onChange={set('companyName')} error={errors.companyName} autoComplete="organization" />
              )}
            </>
          )}
          <Input name="email" label="Email" type="email" value={form.email} onChange={set('email')} error={errors.email} autoComplete="email" />
          <Input
            name="password"
            label="Password"
            type="password"
            value={form.password}
            onChange={set('password')}
            error={errors.password}
            helperText={mode === 'register' ? 'At least 8 characters' : undefined}
            autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
          />
          {mode === 'register' && (
            <Input name="confirm" label="Confirm password" type="password" value={form.confirm} onChange={set('confirm')} error={errors.confirm} autoComplete="new-password" />
          )}
          <Button type="submit" className="w-full" loading={loading}>
            {mode === 'login' ? 'Log in' : 'Create account'}
          </Button>
        </form>

        <p className="mt-4 text-center text-sm text-ink/70">
          {mode === 'login' ? "Don't have an account? " : 'Already have an account? '}
          <button
            type="button"
            onClick={() => setView({ mode: mode === 'login' ? 'register' : 'login' })}
            className="font-medium text-sky hover:underline"
          >
            {mode === 'login' ? 'Sign up' : 'Log in'}
          </button>
        </p>
      </Card>

      <div className="mt-6 text-center">
        <p className="text-xs uppercase tracking-wide text-ink/50">Quick demo access</p>
        <div className="mt-2 flex justify-center gap-2">
          <Button variant="outline" size="sm" onClick={() => demo('company')}>Demo company</Button>
          <Button variant="outline" size="sm" onClick={() => demo('traveller')}>Demo traveller</Button>
        </div>
        <Link to="/" className="mt-4 inline-block text-sm text-ink/60 hover:text-sky">← Back to home</Link>
      </div>
    </div>
  )
}