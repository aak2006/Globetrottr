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
  sightseeing: 'bg-sky-100 text-sky-800 border-sky-200',
  nature: 'bg-emerald-100 text-emerald-800 border-emerald-200',
  culture: 'bg-purple-100 text-purple-800 border-purple-200',
  adventure: 'bg-amber-100 text-amber-800 border-amber-200',
  culinary: 'bg-rose-100 text-rose-800 border-rose-200',
  relaxation: 'bg-teal-100 text-teal-800 border-teal-200',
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
        <div className="relative overflow-hidden rounded-2xl bg-gradient-to-br from-brand-600 via-brand-700 to-brand-800 p-6 text-white shadow-md">
          <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <span className="inline-block rounded-full bg-white/20 px-3 py-1 text-xs font-semibold tracking-wide uppercase text-accent backdrop-blur-sm">
                Traveller View
              </span>
              <h2 className="mt-2 text-2xl font-bold tracking-tight text-white md:text-3xl">
                {trip?.title || 'Group Expedition'}
              </h2>
              <p className="mt-1 flex items-center gap-2 text-sm text-brand-100">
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
              <span className="text-xs uppercase tracking-wider text-brand-100 block">Itinerary Style</span>
              <span className="text-lg font-bold text-accent">
                {styleLabels[option.style] || option.style}
              </span>
            </div>
          </div>

          <p className="mt-4 rounded-lg bg-black/20 p-3 text-sm text-slate-100 border border-white/10">
            {option.summary}
          </p>
        </div>

        {/* Day by Day Traveller Timeline */}
        <div className="space-y-6">
          {option.days.map((day) => (
            <div
              key={day.day_number}
              className="rounded-xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div className="mb-4 flex items-center justify-between border-b border-slate-100 pb-3">
                <div className="flex items-center gap-2.5">
                  <span className="flex h-8 w-8 items-center justify-center rounded-lg bg-brand-500 font-bold text-sm text-white">
                    {day.day_number}
                  </span>
                  <h3 className="text-lg font-bold text-slate-800">
                    Day {day.day_number} Schedule
                  </h3>
                </div>
                <span className="text-xs font-medium text-slate-500">
                  {day.activities.length} {day.activities.length === 1 ? 'Activity' : 'Activities'}
                </span>
              </div>

              {day.activities.length === 0 ? (
                <p className="py-4 text-center text-sm italic text-slate-400">
                  No scheduled activities for this day. Free time for travellers.
                </p>
              ) : (
                <div className="relative pl-6 before:absolute before:left-2.5 before:top-3 before:bottom-3 before:w-0.5 before:bg-brand-100 space-y-4">
                  {day.activities.map((act) => {
                    const locName = getLocationName(act.location)
                    const categoryClass =
                      CATEGORY_COLORS[act.category.toLowerCase()] ||
                      'bg-slate-100 text-slate-700 border-slate-200'

                    return (
                      <div key={act.activity_id} className="relative group">
                        {/* Dot indicator on timeline */}
                        <div
                          className={`absolute -left-6 top-1.5 h-3.5 w-3.5 rounded-full border-2 border-white shadow-sm ${
                            act.is_fixed ? 'bg-brand-600 ring-2 ring-brand-200' : 'bg-emerald-500'
                          }`}
                        />

                        <div className="rounded-xl border border-slate-100 bg-slate-50/70 p-4 transition-all hover:border-slate-200 hover:bg-slate-50 hover:shadow-xs">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="flex items-center gap-2">
                              <span className="font-mono text-xs font-semibold text-brand-700 bg-brand-50 px-2 py-0.5 rounded border border-brand-100">
                                {act.start_time} – {act.end_time}
                              </span>
                              <span className="text-xs text-slate-500">({act.duration} mins)</span>
                            </div>

                            <div className="flex items-center gap-2">
                              <span
                                className={`rounded-full border px-2.5 py-0.5 text-xs font-medium capitalize ${categoryClass}`}
                              >
                                {act.category}
                              </span>
                              {act.is_fixed ? (
                                <Badge variant="info" className="text-[10px]">
                                  Group Milestone
                                </Badge>
                              ) : (
                                <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[10px] text-slate-600 font-medium">
                                  Flexible
                                </span>
                              )}
                            </div>
                          </div>

                          <h4 className="mt-2 text-base font-bold text-slate-900">{act.name}</h4>

                          {act.description && (
                            <p className="mt-1 text-sm text-slate-600 leading-relaxed">
                              {act.description}
                            </p>
                          )}

                          {locName && (
                            <div className="mt-2.5 flex items-center gap-1.5 text-xs text-slate-500">
                              <span className="text-brand-600">📍</span>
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
        <div className="flex items-center justify-between border-t border-slate-200 pt-4">
          <p className="text-xs text-slate-400">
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
