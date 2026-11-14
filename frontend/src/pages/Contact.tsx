import { useState } from 'react'
import type { ChangeEvent, FormEvent } from 'react'
import { AlertBanner, Button, ImageSlot, Input, Select, Textarea } from '../components/ui'
import { siteImages as images } from '../lib/siteImages'
import { siteInfo } from '../lib/siteInfo'

type Field = 'name' | 'email' | 'role' | 'message'
type Errors = Partial<Record<Field, string>>

const emptyForm: Record<Field, string> = { name: '', email: '', role: '', message: '' }
const emailOk = (v: string) => /^\S+@\S+\.\S+$/.test(v.trim())

const roleOptions = [
  { value: 'company', label: 'Travel company' },
  { value: 'traveller', label: 'Traveller' },
  { value: 'other', label: 'Just curious' },
]

export default function Contact() {
  const [form, setForm] = useState(emptyForm)
  const [errors, setErrors] = useState<Errors>({})
  const [loading, setLoading] = useState(false)
  const [sent, setSent] = useState(false)

  const set = (field: Field) => (e: ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => {
    setForm((f) => ({ ...f, [field]: e.target.value }))
    setErrors((er) => ({ ...er, [field]: undefined }))
    setSent(false)
  }

  const onSubmit = async (ev: FormEvent) => {
    ev.preventDefault()
    if (loading) return
    const found: Errors = {}
    if (!form.name.trim()) found.name = 'Enter your name'
    if (!emailOk(form.email)) found.email = 'Enter a valid email address'
    if (form.message.trim().length < 10) found.message = 'Write at least 10 characters'
    setErrors(found)
    if (Object.keys(found).length) return

    setLoading(true)
    await new Promise((r) => setTimeout(r, 600)) // TODO: send to the backend when a contact endpoint exists
    setLoading(false)
    setForm(emptyForm)
    setSent(true)
  }

  return (
    <>
      {/* Heading + form over an image */}
      <section className="relative isolate overflow-hidden bg-linear-to-b from-navy to-sky/70">
        <ImageSlot label="Background image" src={images.statement} tone="ghost" className="absolute inset-0 -z-20" />
        <div className="absolute inset-0 -z-10 bg-navy/70" />
        <div className="mx-auto grid max-w-6xl items-center gap-10 px-4 py-16 md:grid-cols-2 md:py-24">
          <div>
            <p className="text-xs font-medium uppercase tracking-[0.2em] text-white/80">Contact us</p>
            <h1 className="mt-4 font-serif text-5xl font-light leading-none tracking-tight text-sun sm:text-7xl">
              Let's plan something worth travelling
            </h1>
            <p className="mt-6 max-w-md text-lg text-white/90">
              Travel company or traveller, drop us a message and we'll get back to you.
            </p>
          </div>

          <div className="rounded-3xl bg-cream p-6 shadow-xl sm:p-8">
            {sent && (
              <div className="mb-4">
                <AlertBanner variant="success" title="Message sent">
                  Thanks for reaching out. We'll reply soon.
                </AlertBanner>
              </div>
            )}
            <form onSubmit={onSubmit} noValidate className="space-y-4">
              <Input
                name="name"
                label="Name"
                value={form.name}
                onChange={set('name')}
                error={errors.name}
                autoComplete="name"
              />
              <Input
                name="email"
                label="Email"
                type="email"
                value={form.email}
                onChange={set('email')}
                error={errors.email}
                autoComplete="email"
              />
              <Select
                name="role"
                label="I am a..."
                options={roleOptions}
                placeholder="Choose one (optional)"
                value={form.role}
                onChange={set('role')}
              />
              <Textarea
                name="message"
                label="Message"
                value={form.message}
                onChange={set('message')}
                error={errors.message}
              />
              <Button type="submit" className="w-full" loading={loading}>
                Send
              </Button>
            </form>
          </div>
        </div>
      </section>

      {/* Details */}
      <section className="py-14 sm:py-20">
        <div className="mx-auto grid max-w-6xl gap-8 px-4 text-center sm:grid-cols-3 sm:text-left">
          {[
            { label: 'Email', value: siteInfo.email, href: `mailto:${siteInfo.email}` },
            { label: 'Phone', value: siteInfo.phone },
            { label: 'Socials', value: siteInfo.social },
          ].map((d) => (
            <div key={d.label}>
              <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">{d.label}</p>
              {d.href ? (
                <a href={d.href} className="mt-2 block text-lg font-medium text-navy hover:underline">
                  {d.value}
                </a>
              ) : (
                <p className="mt-2 text-lg font-medium text-navy">{d.value}</p>
              )}
            </div>
          ))}
        </div>
      </section>
    </>
  )
}