import { useState } from 'react'
import {
  Button,
  Card,
  Input,
  Textarea,
  Select,
  Checkbox,
  AlertBanner,
  OfflineBanner,
  Badge,
  ItineraryBadge,
  ActivityBadge,
  TripStatusBadge,
  Spinner,
  EmptyState,
  Modal,
  FileUpload,
} from '../../components/ui'

function Section({
  title,
  note,
  children,
}: {
  title: string
  note?: string
  children: React.ReactNode
}) {
  return (
    <section className="space-y-4">
      <div>
        <h2 className="text-3xl">{title}</h2>
        {note && <p className="mt-1 max-w-2xl text-sm text-ink/70">{note}</p>}
      </div>
      {children}
    </section>
  )
}

export default function ComponentsShowcase() {
  const [modalOpen, setModalOpen] = useState(false)
  const [travelPace, setTravelPace] = useState('')
  const [updates, setUpdates] = useState(false)
  const [saving, setSaving] = useState(false)

  function fakeSave() {
    setSaving(true)
    setTimeout(() => setSaving(false), 2000)
  }

  return (
    <div className="mx-auto max-w-5xl space-y-12">
      {/* Hero strip: navy is used here, on the navbar and on headings only */}
      <header className="rounded-2xl bg-navy px-8 py-10">
        <p className="text-sm font-medium text-sun">Globetrottr design system</p>
        <h1 className="mt-2 text-5xl text-cream">Component showcase</h1>
        <p className="mt-3 max-w-xl text-mint">
          Every reusable piece, shown on the real cream page background.
        </p>
      </header>

      <Section
        title="Colour roles"
        note="Each colour has one job. Orange is reserved for danger and the offline alert, so nothing else on screen competes with them."
      >
        <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
          {[
            ['Navy', 'bg-navy text-cream', 'Navbar, hero, headings'],
            ['Sage', 'bg-sage text-cream', 'Primary actions, Approved'],
            ['Sun', 'bg-sun text-navy', 'Secondary, Balanced'],
            ['Flame', 'bg-flame text-white', 'Danger and offline only'],
            ['Mint', 'bg-mint text-sage-dark', 'Highlights, Relaxed'],
            ['Sky', 'bg-sky text-white', 'Links, focus, info'],
            ['Cream', 'bg-cream text-ink ring-1 ring-navy/20', 'Page background'],
            ['White', 'bg-white text-ink ring-1 ring-navy/20', 'Cards'],
          ].map(([name, cls, use]) => (
            <div key={name} className={`rounded-xl p-4 ${cls}`}>
              <p className="font-display text-2xl leading-none">{name}</p>
              <p className="mt-2 text-xs">{use}</p>
            </div>
          ))}
        </div>
      </Section>

      <Section
        title="Buttons"
        note="Disabled is flat grey. Loading keeps its colour, shows a spinner and ignores clicks."
      >
        <Card>
          <div className="flex flex-wrap items-center gap-3">
            <Button>Primary</Button>
            <Button variant="secondary">Secondary</Button>
            <Button variant="outline">Outline</Button>
            <Button variant="ghost">Ghost</Button>
            <Button variant="danger">Remove day</Button>
            <Button variant="dangerSolid">Delete trip</Button>
            <Button disabled>Disabled</Button>
            <Button loading={saving} onClick={fakeSave}>
              {saving ? 'Saving' : 'Click to save'}
            </Button>
          </div>
          <div className="mt-5 flex flex-wrap items-center gap-3">
            <Button size="sm">Small</Button>
            <Button size="md">Medium</Button>
            <Button size="lg">Large</Button>
          </div>
          <p className="mt-4 text-sm text-ink/70">
            Use Remove day (outlined) for everyday destructive actions, and Delete trip (solid) only inside a confirmation modal.
          </p>
        </Card>
      </Section>

      <Section title="Cards" note="Cards sit directly on the page so the three variants are easy to tell apart.">
        <div className="grid gap-5 md:grid-cols-3">
          <Card title="Default card">
            <p className="text-sm text-ink/80">White surface with a soft border and shadow.</p>
          </Card>
          <Card variant="outlined" title="Outlined card">
            <p className="text-sm text-ink/80">Sage border for grouping without weight.</p>
          </Card>
          <Card variant="highlighted" title="Highlighted card">
            <p className="text-sm text-ink/80">Mint surface for the recommended option.</p>
          </Card>
        </div>
        <Card>
          <p className="text-sm text-ink/80">A card with no title keeps normal spacing too.</p>
        </Card>
      </Section>

      <Section title="Form controls">
        <Card>
          <div className="grid gap-5 md:grid-cols-2">
            <Input
              label="Your name"
              placeholder="Enter your name"
              helperText="This is how other travellers will see you."
            />
            <Input label="Email address" type="email" placeholder="you@example.com" />
            <Input
              label="Example validation error"
              placeholder="Enter a value"
              error="This field is required."
            />
            <Select
              label="Preferred travel pace"
              value={travelPace}
              onChange={(e) => setTravelPace(e.target.value)}
              options={[
                { label: 'Relaxed', value: 'relaxed' },
                { label: 'Moderate', value: 'moderate' },
                { label: 'Fast-paced', value: 'fast' },
              ]}
            />
            <div className="md:col-span-2">
              <Textarea
                label="Tell us about your ideal trip"
                placeholder="Describe the kind of experience you're looking for..."
                rows={4}
              />
            </div>
            <div className="md:col-span-2">
              <Checkbox
                label="Receive trip updates"
                description="Get notified when your group itinerary changes."
                checked={updates}
                onChange={(e) => setUpdates(e.target.checked)}
              />
            </div>
          </div>
        </Card>
      </Section>

      <Section title="Offline alert" note="The loudest element in the app, on purpose. Mount it once in Layout; it appears by itself when the browser goes offline.">
        <div className="overflow-hidden rounded-xl">
          <OfflineBanner
            forceVisible
            sticky={false}
            action={<Button variant="secondary">Open offline itinerary</Button>}
          />
        </div>
        <p className="text-sm text-ink/70">
          To test the real one: Chrome DevTools, Network tab, set throttling to Offline.
        </p>
      </Section>

      <Section title="Inline alerts">
        <div className="space-y-3">
          <AlertBanner variant="success" title="Trip saved">
            Your itinerary has been saved successfully.
          </AlertBanner>
          <AlertBanner variant="info" title="New recommendation">
            Your group has a new itinerary option to review.
          </AlertBanner>
          <AlertBanner variant="warning" title="Pending approval">
            Your trip is waiting for company approval.
          </AlertBanner>
          <AlertBanner variant="error" title="Something went wrong">
            We couldn't load your itinerary. Please try again.
          </AlertBanner>
        </div>
      </Section>

      <Section title="Badges">
        <Card className="space-y-5">
          <div>
            <p className="mb-2 text-sm font-medium text-navy">Itinerary type</p>
            <div className="flex flex-wrap gap-2">
              <ItineraryBadge type="relaxed" />
              <ItineraryBadge type="balanced" />
              <ItineraryBadge type="adventure" />
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-navy">Activity type</p>
            <div className="flex flex-wrap gap-2">
              <ActivityBadge type="fixed" />
              <ActivityBadge type="flexible" />
              <ActivityBadge type="optional" />
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-navy">Trip status</p>
            <div className="flex flex-wrap gap-2">
              <TripStatusBadge status="draft" />
              <TripStatusBadge status="generated" />
              <TripStatusBadge status="approved" />
              <TripStatusBadge status="published" />
            </div>
          </div>
          <div>
            <p className="mb-2 text-sm font-medium text-navy">General</p>
            <div className="flex flex-wrap gap-2">
              <Badge>Default</Badge>
              <Badge variant="success">Confirmed</Badge>
              <Badge variant="warning">Pending</Badge>
              <Badge variant="danger">Cancelled</Badge>
              <Badge variant="info">Sightseeing</Badge>
            </div>
          </div>
        </Card>
      </Section>

      <Section title="Loading">
        <Card className="flex flex-wrap items-center gap-8">
          <Spinner size="sm" />
          <Spinner size="md" color1="#1689F8" />
          <Spinner size="lg" color1="#52745B" />
          <p className="text-sm text-sage">Loading your next adventure...</p>
        </Card>
      </Section>

      <Section title="Empty state">
        <EmptyState
          title="No trips yet"
          description="Start planning your next adventure with your group."
          action={<Button onClick={() => setModalOpen(true)}>Create a trip</Button>}
        />
      </Section>

      <Section title="File upload">
        <FileUpload
          accept=".pdf,.json,.csv"
          multiple
          onFilesSelected={(files) => console.log('Selected files:', files)}
        />
      </Section>

      <Section title="Modal">
        <Card>
          <p className="mb-4 text-sm text-ink/80">Click below to preview the modal.</p>
          <Button onClick={() => setModalOpen(true)}>Open modal</Button>
        </Card>
      </Section>

      <Modal
        isOpen={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Ready to plan your trip?"
      >
        <p className="text-sm text-ink/80">
          Start creating an itinerary and invite your travel group.
        </p>
        <div className="mt-6 flex justify-end gap-3">
          <Button variant="outline" onClick={() => setModalOpen(false)}>
            Cancel
          </Button>
          <Button onClick={() => setModalOpen(false)}>Let's go</Button>
        </div>
      </Modal>

      <footer className="border-t border-navy/15 pt-5 text-center text-sm text-ink/60">
        Globetrottr UI library
      </footer>
    </div>
  )
}
