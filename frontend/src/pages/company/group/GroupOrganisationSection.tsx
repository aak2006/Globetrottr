import { Badge, Button, Card } from '../../../components/ui'
import type { GroupId, GroupTraveller, TripGroup } from '../../../types/groupManagement'

interface GroupOrganisationSectionProps {
  groups: TripGroup[]
  travellers: GroupTraveller[]
  busyTravellerId: string | null
  onMoveTraveller: (travellerId: string, targetGroupId: GroupId | null) => void
  onSelectTraveller: (traveller: GroupTraveller) => void
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0]?.toUpperCase() ?? '')
    .join('')
}

export default function GroupOrganisationSection({
  groups,
  travellers,
  busyTravellerId,
  onMoveTraveller,
  onSelectTraveller,
}: GroupOrganisationSectionProps) {
  const unassignedTravellers = travellers.filter((t) => t.group_id === null && t.status !== 'Cancelled')

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">Cohort allocation</p>
          <h2 className="font-display text-2xl font-bold text-navy">Group Organisation</h2>
        </div>
        <p className="text-xs text-ink/60">
          Assign or move travellers across Group A, Group B, and Group C within configured capacities.
        </p>
      </div>

      {unassignedTravellers.length > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sun-dark/40 bg-sun/35 px-4 py-3">
          <div className="text-sm text-navy">
            <span className="font-semibold">{unassignedTravellers.length} unassigned active traveller</span>
            {unassignedTravellers.length > 1 ? 's' : ''} ready for group placement:{' '}
            <span className="text-ink/80">
              {unassignedTravellers.map((t) => t.name).join(', ')}
            </span>
          </div>
          <div className="flex flex-wrap gap-2">
            {unassignedTravellers.map((traveller) => {
              const firstAvailable = groups.find(
                (g) => travellers.filter((m) => m.group_id === g.group_id).length < g.capacity,
              )
              return (
                <Button
                  key={traveller.traveller_id}
                  size="sm"
                  variant="outline"
                  disabled={!firstAvailable || busyTravellerId === traveller.traveller_id}
                  onClick={() => firstAvailable && onMoveTraveller(traveller.traveller_id, firstAvailable.group_id)}
                >
                  {firstAvailable
                    ? `Assign ${traveller.name.split(' ')[0]} → ${firstAvailable.name}`
                    : 'All groups full'}
                </Button>
              )
            })}
          </div>
        </div>
      )}

      <div className="grid grid-cols-1 gap-4 lg:grid-cols-3">
        {groups.map((group) => {
          const members = travellers.filter((t) => t.group_id === group.group_id)
          const remaining = Math.max(0, group.capacity - members.length)
          const isFull = remaining === 0
          const fillPct = group.capacity > 0 ? Math.min(100, Math.round((members.length / group.capacity) * 100)) : 0

          return (
            <Card key={group.group_id} padding="md" className="flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div>
                    <h3 className="font-display text-lg font-bold text-navy">{group.name}</h3>
                    <p className="mt-0.5 text-xs text-ink/65">{group.description}</p>
                  </div>
                  <Badge variant={isFull ? 'danger' : remaining <= 2 ? 'warning' : 'success'}>
                    {isFull ? 'Full' : `${remaining} left`}
                  </Badge>
                </div>

                <div>
                  <div className="mb-1 flex items-center justify-between text-xs font-medium text-ink/70">
                    <span>
                      {members.length} / {group.capacity} assigned
                    </span>
                    <span>{fillPct}% capacity</span>
                  </div>
                  <div className="h-2 w-full overflow-hidden rounded-full bg-navy/10">
                    <div
                      className={`h-full rounded-full transition-all ${isFull ? 'bg-flame' : 'bg-sage'}`}
                      style={{ width: `${fillPct}%` }}
                    />
                  </div>
                </div>

                <div className="space-y-2 pt-1">
                  {members.length === 0 ? (
                    <div className="rounded-lg border border-dashed border-navy/15 bg-cream/60 px-3 py-5 text-center text-xs text-ink/55">
                      No travellers assigned to {group.name} yet.
                    </div>
                  ) : (
                    members.map((member) => {
                      const isBusy = busyTravellerId === member.traveller_id
                      return (
                        <div
                          key={member.traveller_id}
                          className="flex items-center justify-between gap-2 rounded-lg border border-navy/10 bg-cream/40 px-2.5 py-2"
                        >
                          <button
                            type="button"
                            onClick={() => onSelectTraveller(member)}
                            className="flex min-w-0 items-center gap-2 text-left hover:underline"
                          >
                            <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy">
                              {initials(member.name)}
                            </span>
                            <span className="min-w-0">
                              <span className="block truncate text-xs font-semibold text-navy">{member.name}</span>
                              <span className="block truncate text-[11px] text-ink/60">
                                {member.traveller_id} · {member.status}
                              </span>
                            </span>
                          </button>

                          <div className="flex shrink-0 items-center gap-1">
                            <select
                              aria-label={`Move ${member.name} to another group`}
                              value={member.group_id ?? ''}
                              disabled={isBusy}
                              onChange={(e) => {
                                const next = e.target.value as GroupId | ''
                                onMoveTraveller(member.traveller_id, next === '' ? null : next)
                              }}
                              className="rounded-md border border-navy/15 bg-white px-1.5 py-1 text-[11px] font-medium text-navy focus:border-navy focus:outline-none disabled:opacity-50"
                            >
                              {groups.map((optionGroup) => {
                                const count = travellers.filter((t) => t.group_id === optionGroup.group_id).length
                                const optionFull =
                                  optionGroup.group_id !== member.group_id && count >= optionGroup.capacity
                                return (
                                  <option
                                    key={optionGroup.group_id}
                                    value={optionGroup.group_id}
                                    disabled={optionFull}
                                  >
                                    {optionGroup.name} ({count}/{optionGroup.capacity})
                                  </option>
                                )
                              })}
                              <option value="">Unassign</option>
                            </select>
                          </div>
                        </div>
                      )
                    })
                  )}
                </div>
              </div>
            </Card>
          )
        })}
      </div>
    </section>
  )
}
