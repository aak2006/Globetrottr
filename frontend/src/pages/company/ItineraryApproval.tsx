import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { AlertBanner, ApprovalBadge, Button, Card, EmptyState, ItineraryBadge, Modal, Spinner, buttonStyles } from '../../components/ui'
import { fetchTrip, fetchTripOptions, setOptionStatus } from '../../mocks'
import type { ApprovalStatus, ItineraryOption, ItineraryStyle } from '../../types'

const ORDER: ItineraryStyle[] = ['relaxed', 'balanced', 'adventure']

export default function ItineraryApproval() {
  const { tripId = '' } = useParams()
  const qc = useQueryClient()
  const trip = useQuery({ queryKey: ['trip', tripId], queryFn: () => fetchTrip(tripId) })
  const opts = useQuery({ queryKey: ['options', tripId], queryFn: () => fetchTripOptions(tripId) })
  const [rejecting, setRejecting] = useState<ItineraryOption | null>(null)

  const done = () => {
    qc.invalidateQueries({ queryKey: ['options', tripId] })
    qc.invalidateQueries({ queryKey: ['trip-summaries'] })
  }
  const setStatus = useMutation({
    mutationFn: ({ id, status }: { id: string; status: ApprovalStatus }) => setOptionStatus(id, status),
    onSuccess: () => { done(); setRejecting(null) },
  })
  // One PUT per option, as there is no bulk endpoint
  const approveAll = useMutation({
    mutationFn: (list: ItineraryOption[]) => Promise.all(list.filter((o) => o.status !== 'approved').map((o) => setOptionStatus(o.option_id, 'approved'))),
    onSuccess: done,
  })

  if (trip.isPending || opts.isPending) return <div className="flex justify-center py-16"><Spinner label="Loading" /></div>
  if (!trip.data) return <AlertBanner variant="error" title="Trip not found"><Link to="/company/dashboard" className="underline">Back to dashboard</Link></AlertBanner>

  const options = [...(opts.data ?? [])].sort((a, b) => ORDER.indexOf(a.style) - ORDER.indexOf(b.style))
  if (options.length === 0) {
    return <EmptyState title="Nothing to approve yet" description="Generate the AI options first." action={<Link to={`/company/trips/${tripId}/review`} className={buttonStyles('primary')}>Go to review</Link>} />
  }

  const approved = options.filter((o) => o.status === 'approved').length
  const pending = options.filter((o) => o.status === 'pending_approval').length
  const busy = setStatus.isPending || approveAll.isPending

  return (
    <div className="space-y-6">
      <header className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm font-medium text-sage">Itinerary approval</p>
          <h1 className="text-4xl">{trip.data.title}</h1>
        </div>
        <div className="flex gap-2">
          <Link to={`/company/trips/${tripId}/review`} className={buttonStyles('outline')}>Back to review</Link>
          <Button loading={approveAll.isPending} disabled={approved === options.length || busy} onClick={() => approveAll.mutate(options)}>Approve all</Button>
        </div>
      </header>

      {approved > 0 ? (
        <AlertBanner variant="success" title={`${approved} of ${options.length} options approved`}>Travellers get the best-fitting approved option.{pending > 0 && ` ${pending} still waiting for your decision.`}</AlertBanner>
      ) : (
        <AlertBanner variant="info" title="Nothing approved yet">Travellers won't see any itinerary until you approve at least one option.</AlertBanner>
      )}
      {(setStatus.isError || approveAll.isError) && <AlertBanner variant="error" title="Something went wrong">Please try again.</AlertBanner>}

      <div className="grid gap-4 md:grid-cols-3">
        {options.map((o) => {
          const acts = o.days.flatMap((d) => d.activities)
          return (
            <Card key={o.option_id} className="flex flex-col gap-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <ItineraryBadge type={o.style} />
                <ApprovalBadge status={o.status} />
              </div>
              <p className="flex-1 text-sm text-ink/80">{o.summary}</p>
              <p className="text-xs text-ink/60">
                {o.days.length} {o.days.length === 1 ? 'day' : 'days'} · {acts.length} activities · {acts.filter((a) => a.is_fixed).length} fixed · {acts.filter((a) => a.is_optional).length} optional
              </p>
              <Link to={`/company/trips/${tripId}/review`} className="text-sm font-medium text-sky hover:underline">View details</Link>
              <div className="flex gap-2">
                <Button size="sm" className="flex-1" disabled={o.status === 'approved' || busy} onClick={() => setStatus.mutate({ id: o.option_id, status: 'approved' })}>Approve</Button>
                <Button size="sm" variant="danger" className="flex-1" disabled={o.status === 'rejected' || busy} onClick={() => setRejecting(o)}>Reject</Button>
              </div>
            </Card>
          )
        })}
      </div>

      <Modal isOpen={!!rejecting} onClose={() => setRejecting(null)} title={`Reject the ${rejecting?.style ?? ''} option?`}>
        <p className="text-sm text-ink/80">Travellers won't be offered this itinerary. You can still approve it later.</p>
        <div className="mt-5 flex justify-end gap-2">
          <Button variant="outline" onClick={() => setRejecting(null)}>Cancel</Button>
          <Button variant="dangerSolid" loading={setStatus.isPending} onClick={() => rejecting && setStatus.mutate({ id: rejecting.option_id, status: 'rejected' })}>Reject option</Button>
        </div>
      </Modal>
    </div>
  )
}