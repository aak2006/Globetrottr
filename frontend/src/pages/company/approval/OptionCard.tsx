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
    borderActive: string
    icon: string
  }
> = {
  relaxed: {
    title: 'Relaxed',
    tagline: 'Slower-paced, more breaks & free time',
    borderActive: 'border-sage ring-2 ring-sage/30',
    icon: '☕',
  },
  balanced: {
    title: 'Balanced',
    tagline: 'Sightseeing, adventure & relaxation',
    borderActive: 'border-navy ring-2 ring-navy/20',
    icon: '⚖️',
  },
  adventure: {
    title: 'Adventure',
    tagline: 'Activity-intensive & exploration-focused',
    borderActive: 'border-sun-dark ring-2 ring-sun/40',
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
    borderActive: 'border-navy ring-2 ring-navy/20',
    icon: '🗺️',
  }

  return (
    <div
      onClick={onSelect}
      className={`group relative flex flex-col justify-between cursor-pointer rounded-xl border bg-white p-5 transition-all duration-200 shadow-xs hover:shadow-sm ${
        isSelected
          ? `${config.borderActive} shadow-sm bg-white`
          : 'border-navy/10 hover:border-navy/30'
      }`}
    >
      <div>
        {/* Card Header */}
        <div className="flex items-start justify-between gap-2">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 items-center justify-center rounded-lg bg-cream text-xl border border-navy/10">
              {config.icon}
            </span>
            <div>
              <div className="flex items-center gap-2">
                <h3 className="text-base font-bold text-navy">{config.title}</h3>
                {isSelected && (
                  <Badge variant="navy" className="px-1.5 py-0.2 text-[10px]">
                    Selected
                  </Badge>
                )}
              </div>
              <p className="text-xs text-ink/60">{config.tagline}</p>
            </div>
          </div>

          <div>{renderStatusBadge(option.status)}</div>
        </div>

        {/* Option ID & Summary */}
        <div className="mt-3">
          <span className="font-mono text-[11px] text-ink/50 block mb-1">
            {option.option_id}
          </span>
          <p className="text-xs text-ink/70 line-clamp-2 leading-relaxed">
            {option.summary}
          </p>
        </div>

        {/* Quick Stats */}
        <div className="mt-4 grid grid-cols-2 gap-2 rounded-lg bg-cream p-2.5 text-center text-xs border border-navy/10">
          <div>
            <span className="block text-ink/50 text-[10px] uppercase font-semibold">Duration</span>
            <span className="font-bold text-navy">{option.total_days} Days</span>
          </div>
          <div>
            <span className="block text-ink/50 text-[10px] uppercase font-semibold">Activities</span>
            <span className="font-bold text-navy">{option.total_activities} Total</span>
          </div>
        </div>
      </div>

      {/* Button footer */}
      <div className="mt-5 pt-3 border-t border-navy/10">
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
