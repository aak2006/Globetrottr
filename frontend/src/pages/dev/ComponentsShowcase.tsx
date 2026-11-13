
import { useState } from 'react'
import {
  Button,
  Card,
  Input,
  Textarea,
  Select,
  Checkbox,
  AlertBanner,
  Badge,
  Spinner,
  EmptyState,
  Modal,
} from '../../components/ui'

export default function ComponentsShowcase() {
  const [modalOpen, setModalOpen] = useState(false)
  const [travelPreference, setTravelPreference] = useState('')
  const [newsletter, setNewsletter] = useState(false)

  return (
    <main className="min-h-screen bg-brand-500 px-6 py-10 text-brand-50">
      <div className="mx-auto max-w-5xl space-y-10">
        {/* Page heading */}
        <header>
  <p className="text-sm font-semibold uppercase tracking-wider text-accent">
    Globetrottr · Design system
  </p>

  <h1 className="mt-2 text-4xl font-normal text-cream">
    Component Showcase
  </h1>

  <p className="mt-2 text-brand-100">
    A preview of our reusable frontend components.
  </p>
</header>

        {/* Buttons */}
        <section className="space-y-4">
          <h2 className="text-2xl font-normal text-cream">Buttons</h2>
          <Card>
            <div className="flex flex-wrap gap-3">
              <Button>Primary</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="danger">Danger</Button>
              <Button disabled>Disabled</Button>
              <Button loading>Loading</Button>
            </div>
            <div className="mt-5 flex flex-wrap items-center gap-3">
              <Button size="sm">Small</Button>
              <Button size="md">Medium</Button>
              <Button size="lg">Large</Button>
            </div>
          </Card>
        </section>

        {/* Cards */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-brand-700">Cards</h2>
          <div className="grid gap-4 md:grid-cols-3">
            <Card>
              <h3 className="font-semibold text-brand-700">Default card</h3>
              <p className="mt-2 text-sm text-gray-600">
                A standard content container.
              </p>
            </Card>

            <Card variant="outlined">
              <h3 className="font-semibold text-brand-700">Outlined card</h3>
              <p className="mt-2 text-sm text-gray-600">
                A simple bordered container.
              </p>
            </Card>

            <Card variant="highlighted">
              <h3 className="font-semibold text-brand-700">Highlighted card</h3>
              <p className="mt-2 text-sm text-gray-600">
                A subtle blue background for emphasis.
              </p>
            </Card>
          </div>
        </section>

        {/* Form controls */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-brand-700">Form controls</h2>
          <Card>
            <div className="grid gap-5 md:grid-cols-2">
              <Input
                label="Your name"
                placeholder="Enter your name"
                helperText="This is how other travellers will see you."
              />

              <Input
                label="Email address"
                type="email"
                placeholder="you@example.com"
              />

              <Input
                label="Example validation error"
                placeholder="Enter a value"
                error="This field is required."
              />

              <Select
                label="Preferred travel pace"
                value={travelPreference}
                onChange={(event) => setTravelPreference(event.target.value)}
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
                  checked={newsletter}
                  onChange={(event) => setNewsletter(event.target.checked)}
                />
              </div>
            </div>
          </Card>
        </section>

        {/* Alerts */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-brand-700">Alert banners</h2>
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
        </section>

        {/* Badges */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-brand-700">Badges</h2>
          <Card>
            <div className="flex flex-wrap gap-3">
              <Badge>Optional</Badge>
              <Badge variant="success">Confirmed</Badge>
              <Badge variant="warning">Pending</Badge>
              <Badge variant="danger">Cancelled</Badge>
              <Badge variant="info">Sightseeing</Badge>
            </div>
          </Card>
        </section>

        {/* Spinner */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-brand-700">Loading</h2>
          <Card>
            <div className="flex flex-wrap items-center gap-8">
              <Spinner size="sm" label="Loading small example" />
              <Spinner size="md" label="Loading medium example" />
              <Spinner size="lg" label="Loading large example" />
              <p className="text-sm text-gray-600">Loading your next adventure...</p>
            </div>
          </Card>
        </section>

        {/* Empty state */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-brand-700">Empty state</h2>
          <EmptyState
            title="No trips yet"
            description="Start planning your next adventure with your group."
            action={
              <Button onClick={() => setModalOpen(true)}>
                Create a trip
              </Button>
            }
          />
        </section>

        {/* Modal */}
        <section className="space-y-4">
          <h2 className="text-xl font-semibold text-brand-700">Modal</h2>
          <Card>
            <p className="mb-4 text-sm text-gray-600">
              Click below to preview the modal.
            </p>
            <Button onClick={() => setModalOpen(true)}>
              Open modal
            </Button>
          </Card>
        </section>

        <Modal
          isOpen={modalOpen}
          onClose={() => setModalOpen(false)}
          title="Ready to plan your trip?"
        >
          <p className="text-sm text-gray-600">
            Start creating an itinerary and invite your travel group.
          </p>
          <div className="mt-6 flex justify-end gap-3">
            <Button variant="outline" onClick={() => setModalOpen(false)}>
              Cancel
            </Button>
            <Button onClick={() => setModalOpen(false)}>
              Let's go
            </Button>
          </div>
        </Modal>

        <footer className="border-t border-brand-100 pt-5 text-center text-sm text-gray-500">
          Globetrottr UI Library
        </footer>
      </div>
    </main>
  )
}
