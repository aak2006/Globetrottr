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
  return (
    <div className="space-y-4">
      <div className="flex items-center justify-between">
        <div>
          <h3 className="text-xl font-bold tracking-tight text-slate-900">
            Active Subgroups & Member Rosters
          </h3>
          <p className="mt-0.5 text-xs text-slate-500">
            Each subgroup follows its own specialized schedule. Travellers belong to strictly one subgroup at a time.
          </p>
        </div>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        {subgroups.map((group) => {
          const groupTravellers = travellers.filter((t) =>
            group.traveller_ids.includes(t.traveller_id)
          )

          return (
            <div
              key={group.subgroup_id}
              className="flex flex-col justify-between rounded-3xl border border-slate-200 bg-white p-6 shadow-2xs hover:shadow-sm transition-all"
            >
              <div>
                {/* Header */}
                <div className="flex items-start justify-between gap-2 border-b border-slate-100 pb-4">
                  <div className="flex items-center gap-3">
                    <span
                      className="flex h-11 w-11 items-center justify-center rounded-2xl text-2xl shadow-2xs text-white"
                      style={{ backgroundColor: group.color }}
                    >
                      {group.icon}
                    </span>
                    <div>
                      <h4 className="text-lg font-bold text-slate-900">
                        {group.name}
                      </h4>
                      <span className="text-xs text-slate-500">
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
                        : 'info'
                    }
                  >
                    {group.status}
                  </Badge>
                </div>

                {/* Leader Contact Card */}
                <div className="mt-4 rounded-2xl bg-slate-50 p-3.5 border border-slate-100 text-xs">
                  <span className="text-[10px] font-bold uppercase tracking-wider text-slate-400 block">
                    Designated Subgroup Leader
                  </span>
                  <div className="flex items-center justify-between mt-1">
                    <span className="font-bold text-slate-900">{group.leader.name}</span>
                    <span className="text-slate-500 font-mono">{group.leader.phone}</span>
                  </div>
                  <span className="text-[11px] text-slate-500 block">{group.leader.role}</span>
                </div>

                {/* Activity & Timings */}
                <div className="mt-4 space-y-2 text-xs">
                  <div>
                    <span className="text-[10px] uppercase font-bold text-slate-400 block">
                      Current Activity
                    </span>
                    <span className="font-bold text-slate-900 text-sm block">
                      {group.activity.name}
                    </span>
                    <p className="text-slate-600 text-xs mt-0.5 leading-relaxed">
                      {group.activity.description}
                    </p>
                  </div>

                  <div className="pt-2 border-t border-slate-100 grid grid-cols-2 gap-2 text-slate-600">
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Location</span>
                      <span className="truncate block font-medium" title={group.location.address}>
                        📍 {group.location.name}
                      </span>
                    </div>
                    <div>
                      <span className="text-[10px] uppercase font-bold text-slate-400 block">Schedule Window</span>
                      <span className="font-medium">
                        ⏰ {group.start_time} – {group.expected_completion_time}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Assigned Travellers Roster */}
                <div className="mt-5 pt-4 border-t border-slate-100">
                  <div className="flex items-center justify-between mb-2.5">
                    <span className="text-xs font-bold text-slate-800">
                      Assigned Travellers ({groupTravellers.length})
                    </span>
                    <button
                      type="button"
                      onClick={() => onInspectSubgroup(group.subgroup_id)}
                      className="text-[11px] font-semibold text-brand-600 hover:underline"
                    >
                      Focus Group Map
                    </button>
                  </div>

                  <div className="space-y-1.5 max-h-48 overflow-y-auto pr-1">
                    {groupTravellers.map((traveller) => (
                      <div
                        key={traveller.traveller_id}
                        className="flex items-center justify-between rounded-xl bg-slate-50/80 px-3 py-2 text-xs border border-slate-100 hover:bg-slate-100/70 transition-colors"
                      >
                        <div className="flex items-center gap-2 truncate">
                          <span className="flex h-5 w-5 items-center justify-center rounded-full bg-slate-200 text-[10px] font-bold text-slate-700">
                            {traveller.name[0]}
                          </span>
                          <span className="font-medium text-slate-800 truncate">
                            {traveller.name}
                          </span>
                        </div>

                        <Button
                          size="sm"
                          variant="ghost"
                          onClick={() => onOpenReassignModal(traveller)}
                          className="text-[10px] px-2 py-0.5 h-auto text-brand-600 hover:bg-brand-50"
                        >
                          Move ⇄
                        </Button>
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            </div>
          )
        })}
      </div>
    </div>
  )
}
