import { useState } from 'react'
import { Badge, Button } from '../../../components/ui'
import type {
  DivergenceSubgroup,
  DivergenceTraveller,
} from '../../../types/divergence'

interface SubgroupCardsProps {
  subgroups: DivergenceSubgroup[]
  travellers: DivergenceTraveller[]
  onOpenReassignModal: (traveller: DivergenceTraveller) => void
  onInspectSubgroup: (subgroupId: string) => void
}

export default function SubgroupCards({
  subgroups,
  travellers,
  onOpenReassignModal,
  onInspectSubgroup,
}: SubgroupCardsProps) {
  const [openRosters, setOpenRosters] = useState<Set<string>>(new Set())
  const toggleRoster = (id: string) =>
    setOpenRosters((prev) => {
      const next = new Set(prev)
      if (next.has(id)) next.delete(id)
      else next.add(id)
      return next
    })

  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold tracking-tight text-navy">
            Subgroups
          </h3>
        </div>
      </div>

      {subgroups.length === 0 ? (
        <div className="rounded-xl border border-navy/10 bg-white p-6 text-center text-sm text-ink/70">
          No subgroups have been configured for this trip yet.
        </div>
      ) : (
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {subgroups.map((group) => {
          const groupTravellers = travellers.filter((t) =>
            group.traveller_ids.includes(t.traveller_id)
          )
          const isRosterOpen = openRosters.has(group.subgroup_id)

          return (
            <div
              key={group.subgroup_id}
              className="flex flex-col justify-between rounded-xl border border-navy/10 bg-white p-6 shadow-xs hover:shadow-sm transition-all"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2 border-b border-navy/10 pb-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-xl text-2xl shadow-xs text-white"
                      style={{ backgroundColor: group.color }}
                    >
                      {group.icon}
                    </span>
                    <div>
                      <h4 className="text-base font-bold text-navy">
                        {group.name}
                      </h4>
                      <span className="text-xs text-ink/60">
                        {group.activity.intensity} Intensity
                      </span>
                    </div>
                  </div>

                  <Badge
                    variant={
                      group.status === 'Reunited'
                        ? 'success'
                        : group.status === 'Delayed'
                        ? 'danger'
                        : group.status === 'Returning'
                        ? 'warning'
                        : 'navy'
                    }
                  >
                    {group.status}
                  </Badge>
                </div>

                {/* Leader Contact Card */}
                <div className="mt-4 rounded-lg bg-cream p-3.5 border border-navy/10 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-ink/50 block">
                    Designated Subgroup Leader
                  </span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-navy">{group.leader.name}</span>
                    <span className="text-ink/60 font-mono">{group.leader.phone}</span>
                  </div>
                </div>

                {/* Activity & Timings */}
                <div className="mt-4 space-y-2 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-ink/50 block">
                      Current Activity
                    </span>
                    <span className="font-bold text-navy text-sm block">
                      {group.activity.name}
                    </span>
                  </div>

                  <div className="pt-2 border-t border-navy/10 grid grid-cols-2 gap-2 text-ink/70">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-ink/50 block">Location</span>
                      <span className="truncate block font-medium" title={group.location.address}>
                        {group.location.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-ink/50 block">Schedule Window</span>
                      <span className="font-medium text-navy">
                        {group.start_time} – {group.expected_completion_time}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Assigned Travellers Roster */}
                <div className="mt-5 pt-4 border-t border-navy/10">
                  <div className="flex items-center justify-between mb-2.5">
                    <button
                      type="button"
                      onClick={() => toggleRoster(group.subgroup_id)}
                      aria-expanded={isRosterOpen}
                      className="text-xs font-bold text-navy hover:underline"
                    >
                      {isRosterOpen ? '▾' : '▸'} Members ({groupTravellers.length})
                    </button>
                    <button
                      type="button"
                      onClick={() => onInspectSubgroup(group.subgroup_id)}
                      className="text-[11px] font-semibold text-sage hover:text-sage-dark hover:underline"
                    >
                      Show on map
                    </button>
                  </div>

                  {isRosterOpen && (
                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {groupTravellers.length === 0 ? (
                      <p className="text-xs text-ink/60 py-1">No travellers assigned.</p>
                    ) : (
                      groupTravellers.map((traveller) => (
                      <div
                        key={traveller.traveller_id}
                        className="flex items-center justify-between rounded-lg bg-cream/50 px-3 py-2 text-xs border border-navy/10 hover:bg-cream transition-colors"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-cream text-[10px] font-bold text-navy border border-navy/10">
                            {traveller.name[0]}
                          </span>
                          <span className="font-medium text-navy truncate">
                            {traveller.name}
                          </span>
                        </div>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onOpenReassignModal(traveller)}
                          className="text-[10px] px-2 py-0.5 h-auto text-sage hover:text-sage-dark"
                        >
                          Move ⇄
                        </Button>
                      </div>
                      ))
                    )}
                  </div>
                  )}
                </div>
              </div>
            </div>
          )
        })}
      </div>
      )}
    </div>
  )
}
