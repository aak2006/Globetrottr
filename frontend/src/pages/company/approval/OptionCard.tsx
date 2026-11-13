import { Badge, Button } from '../../../components/ui'
import type { ItineraryOptionSummary, ItineraryStyle, ApprovalStatus } from '../../../types/approval'

interface OptionCardProps {
  option: ItineraryOptionSummary
  isSelected: boolean
  onSelect: () => void
}

const STYLE_CONFIG: Record<
  ItineraryStyle,
  {
    title: string
    tagline: string
    badgeClass: string
    borderActive: string
    headerBg: string
    icon: string
  }
> = {
  relaxed: {
    title: 'Relaxed',
    tagline: 'Slower-paced, more breaks & free time',
    badgeClass: 'bg-teal-50 text-teal-800 border-teal-200',
    borderActive: 'border-teal-500 ring-2 ring-teal-200',
    headerBg: 'bg-gradient-to-r from-teal-50/80 to-emerald-50/50',
    icon: '☕',
  },
  balanced: {
    title: 'Balanced',
    tagline: 'Sightseeing, adventure & relaxation',
    badgeClass: 'bg-brand-50 text-brand-800 border-brand-200',
    borderActive: 'border-brand-500 ring-2 ring-brand-200',
    headerBg: 'bg-gradient-to-r from-brand-50/80 to-sky-50/50',
    icon: '⚖️',
  },
  adventure: {
    title: 'Adventure',
    tagline: 'Activity-intensive & exploration-focused',
    badgeClass: 'bg-amber-50 text-amber-900 border-amber-200',
    borderActive: 'border-amber-500 ring-2 ring-amber-200',
    headerBg: 'bg-gradient-to-r from-amber-50/80 to-orange-50/50',
    icon: '🧗',
  },
}

function renderStatusBadge(status: ApprovalStatus) {
  switch (status) {
    case 'approved':
      return <Badge variant="success">Approved</Badge>
    case 'rejected':
      return <Badge variant="danger">Rejected</Badge>
    case 'pending_approval':
    default:
      return <Badge variant="warning">Pending Approval</Badge>
  }
}

export default function OptionCard({ option, isSelected, onSelect }: OptionCardProps) {
  const config = STYLE_CONFIG[option.style] || {
    title: option.style,
    tagline: 'Generated itinerary',
    badgeClass: 'bg-slate-100 text-slate-800',
    borderActive: 'border-brand-500 ring-2 ring-brand-200',
    headerBg: 'bg-slate-50',
    icon: '🗺️',
  }

  return (
    <div
      onClick={onSelect}
      className={`group relative flex flex-col justify-between cursor-pointer rounded-2xl border bg-white p-5 transition-all duration-200 shadow-sm hover:shadow-md ${
        isSelected
          ? `${config.borderActive} shadow-md bg-white`
          : 'border-slate-200 hover:border-slate-300'
      }`}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-xl bg-white text-xl shadow-xs border border-slate-100">
              {config.icon}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-lg font-bold text-slate-900">{config.title}</h3>
                {isSelected && (
                  <span className="rounded-full bg-brand-500 px-2 py-0.5 text-[10px] font-semibold text-white">
                    Selected
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-500">{config.tagline}</p>
            </div>
          </div>

          <div>{renderStatusBadge(option.status)}</div>
        </div>

        {/* Option ID & Summary */}
        <div className="mt-3">
          <span className="font-mono text-[11px] text-slate-400 block mb-1">
            {option.option_id}
          </span>
          <p className="text-sm text-slate-600 line-clamp-2 leading-relaxed">
            {option.summary}
          </p>
        </div>

        {/* Quick Stats */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-xl bg-slate-50 p-2.5 text-center text-xs">
          <div>
            <span className="block text-slate-400 text-[10px] uppercase font-semibold">Duration</span>
            <span className="font-bold text-slate-800">{option.total_days} Days</span>
          </div>
          <div>
            <span className="block text-slate-400 text-[10px] uppercase font-semibold">Activities</span>
            <span className="font-bold text-slate-800">{option.total_activities} Total</span>
          </div>
        </div>
      </div>

      {/* Button footer */}
      <div className="mt-5 pt-3 border-t border-slate-100">
        <Button
          size="sm"
          variant={isSelected ? 'primary' : 'outline'}
          className="w-full text-xs font-semibold"
          onClick={(e) => {
            e.stopPropagation()
            onSelect()
          }}
        >
          {isSelected ? 'Viewing Details' : 'View Details & Edit'}
        </Button>
      </div>
    </div>
  )
}
