import { Modal, Button, Badge } from '../../../components/ui'
import type { GeneratedItineraryOption, ApprovalTrip } from '../../../types/approval'
import { getLocationName } from '../../../types/approval'

interface TravellerPreviewModalProps {
  isOpen: boolean
  onClose: () => void
  option: GeneratedItineraryOption | null
  trip: ApprovalTrip | null
}

const CATEGORY_COLORS: Record<string, string> = {
  sightseeing: 'bg-cream text-navy border-navy/20',
  nature: 'bg-mint/50 text-sage-dark border-sage/30',
  culture: 'bg-sun/40 text-navy border-sun-dark/40',
  adventure: 'bg-cream text-navy border-navy/30',
  culinary: 'bg-mint/30 text-navy border-sage/20',
  relaxation: 'bg-mint/60 text-navy border-sage/30',
}

export default function TravellerPreviewModal({
  isOpen,
  onClose,
  option,
  trip,
}: TravellerPreviewModalProps) {
  if (!option) return null

  const styleLabels: Record<string, string> = {
    relaxed: 'Relaxed Pace',
    balanced: 'Balanced Exploration',
    adventure: 'Active Adventure',
  }

  return (
    <Modal
      isOpen={isOpen}
      onClose={onClose}
      title="Traveller Itinerary Preview"
      className="max-w-4xl max-h-[90vh] overflow-y-auto"
    >
      <div className="space-y-6 pt-1 pb-2">
        {/* Traveller Hero Banner */}
        <div className="relative overflow-hidden rounded-xl bg-gradient-to-br from-navy via-navy to-navy-dark p-6 text-cream shadow-md">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold tracking-wide uppercase text-sun backdrop-blur-sm">
                Traveller View
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white md:text-3xl">
                {trip?.title || 'Group Expedition'}
              </h2>
              <p className="mt-1 flex items-center gap-2 text-sm text-cream/80">
                <span>📍 {trip?.destination || 'Destination'}</span>
                <span>•</span>
                <span>📅 {option.days.length} Days</span>
                {trip?.start_date && (
                  <>
                    <span>•</span>
                    <span>{trip.start_date} to {trip.end_date}</span>
                  </>
                )}
              </p>
            </div>

            <div className="rounded-xl bg-white/10 p-3.5 backdrop-blur-md border border-white/15 text-right">
              <span className="text-xs uppercase tracking-wider text-cream/70 block">Itinerary Style</span>
              <span className="text-lg font-bold text-sun">
                {styleLabels[option.style] || option.style}
              </span>
            </div>
          </div>

          <p className="mt-4 rounded-lg bg-black/20 p-3 text-sm text-cream/90 border border-white/10">
            {option.summary}
          </p>
        </div>

        {/* Day by Day Traveller Timeline */}
        <div className="space-y-6">
          {option.days.map((day) => (
            <div
              key={day.day_number}
              className="rounded-xl border border-navy/10 bg-white p-5 shadow-xs"
            >
              <div className="mb-4 flex items-center justify-between border-b border-navy/10 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-navy font-bold text-sm text-cream">
                    {day.day_number}
                  </span>
                  <h3 className="text-base font-bold text-navy">
                    Day {day.day_number} Schedule
                  </h3>
                </div>
                <span className="text-xs font-medium text-ink/60">
                  {day.activities.length} {day.activities.length === 1 ? 'Activity' : 'Activities'}
                </span>
              </div>

              {day.activities.length === 0 ? (
                <p className="py-4 text-center text-sm italic text-ink/50">
                  No scheduled activities for this day. Free time for travellers.
                </p>
              ) : (
                <div className="relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-navy/15 space-y-4">
                  {day.activities.map((act) => {
                    const locName = getLocationName(act.location)
                    const categoryClass =
                      CATEGORY_COLORS[act.category.toLowerCase()] ||
                      'bg-cream text-navy border-navy/20'

                    return (
                      <div key={act.activity_id} className="relative group">
                        {/* Dot indicator on timeline */}
                        <div
                          className={`absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow-xs ${
                            act.is_fixed ? 'bg-navy ring-2 ring-navy/20' : 'bg-sage ring-2 ring-sage/20'
                          }`}
                        />

                        <div className="rounded-xl border border-navy/10 bg-cream/40 p-4 transition-all hover:border-navy/20 hover:bg-cream/70 hover:shadow-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-navy bg-cream px-2 py-0.5 rounded border border-navy/10">
                                {act.start_time} – {act.end_time}
                              </span>
                              <span className="text-xs text-ink/50">({act.duration} mins)</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-md border px-2.5 py-0.5 text-xs font-medium capitalize ${categoryClass}`}
                              >
                                {act.category}
                              </span>
                              {act.is_fixed ? (
                                <Badge variant="navy" className="text-[10px]">
                                  Group Milestone
                                </Badge>
                              ) : (
                                <span className="rounded-md bg-cream border border-navy/10 px-2 py-0.5 text-[10px] text-ink/70 font-medium">
                                  Flexible
                                </span>
                              )}
                            </div>
                          </div>

                          <h4 className="mt-2 text-base font-bold text-navy">{act.name}</h4>

                          {act.description && (
                            <p className="mt-1 text-xs text-ink/70 leading-relaxed">
                              {act.description}
                            </p>
                          )}

                          {locName && (
                            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-ink/60">
                              <span className="text-sage">📍</span>
                              <span>{locName}</span>
                            </div>
                          )}
                        </div>
                      </div>
                    )
                  })}
                </div>
              )}
            </div>
          ))}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between border-t border-navy/10 pt-4">
          <p className="text-xs text-ink/50">
            👁️ Traveller Preview Mode • Admin editing controls hidden
          </p>
          <Button variant="primary" onClick={onClose}>
            Back to Approval Dashboard
          </Button>
        </div>
      </div>
    </Modal>
  )
}
