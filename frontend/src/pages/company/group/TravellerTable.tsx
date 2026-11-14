import { useMemo, useState } from 'react'
import { Badge, Button, Card, EmptyState, Input, Select } from '../../../components/ui'
import type { BadgeVariant } from '../../../components/ui/Badge'
import type {
  GroupId,
  GroupTraveller,
  RegistrationStatus,
  TripGroup,
} from '../../../types/groupManagement'

interface TravellerTableProps {
  travellers: GroupTraveller[]
  groups: TripGroup[]
  onView: (traveller: GroupTraveller) => void
  onEdit: (traveller: GroupTraveller) => void
  onRemove: (traveller: GroupTraveller) => void
  onAddTraveller: () => void
}

type SortField = 'name' | 'traveller_id' | 'status' | 'activity_level'
type SortDir = 'asc' | 'desc'

const PAGE_SIZE = 8

const STATUS_VARIANT: Record<RegistrationStatus, BadgeVariant> = {
  Confirmed: 'success',
  Pending: 'warning',
  Cancelled: 'danger',
}

const PACE_VARIANT: Record<GroupTraveller['preferred_pace'], BadgeVariant> = {
  Relaxed: 'success',
  Balanced: 'info',
  Adventure: 'navy',
}

const ACTIVITY_RANK: Record<GroupTraveller['activity_level'], number> = {
  Low: 1,
  Medium: 2,
  High: 3,
}

function initials(name: string) {
  return name
    .split(' ')
    .filter(Boolean)
    .slice(0, 2)
    .map((p) => p[0]?.toUpperCase() ?? '')
    .join('')
}

export default function TravellerTable({
  travellers,
  groups,
  onView,
  onEdit,
  onRemove,
  onAddTraveller,
}: TravellerTableProps) {
  const [search, setSearch] = useState('')
  const [statusFilter, setStatusFilter] = useState<'all' | RegistrationStatus>('all')
  const [groupFilter, setGroupFilter] = useState<'all' | 'unassigned' | GroupId>('all')
  const [sortField, setSortField] = useState<SortField>('traveller_id')
  const [sortDir, setSortDir] = useState<SortDir>('asc')
  const [page, setPage] = useState(1)

  const groupNameMap = useMemo(() => {
    const map = new Map<GroupId, string>()
    groups.forEach((g) => map.set(g.group_id, g.name))
    return map
  }, [groups])

  const filteredAndSorted = useMemo(() => {
    const q = search.trim().toLowerCase()
    const filtered = travellers.filter((t) => {
      if (statusFilter !== 'all' && t.status !== statusFilter) return false
      if (groupFilter === 'unassigned' && t.group_id !== null) return false
      if (groupFilter !== 'all' && groupFilter !== 'unassigned' && t.group_id !== groupFilter) {
        return false
      }
      if (!q) return true
      return (
        t.name.toLowerCase().includes(q) ||
        t.email.toLowerCase().includes(q) ||
        t.traveller_id.toLowerCase().includes(q)
      )
    })

    return [...filtered].sort((a, b) => {
      let cmp = 0
      if (sortField === 'name') cmp = a.name.localeCompare(b.name)
      else if (sortField === 'traveller_id') cmp = a.traveller_id.localeCompare(b.traveller_id)
      else if (sortField === 'status') cmp = a.status.localeCompare(b.status)
      else if (sortField === 'activity_level') {
        cmp = ACTIVITY_RANK[a.activity_level] - ACTIVITY_RANK[b.activity_level]
      }
      return sortDir === 'asc' ? cmp : -cmp
    })
  }, [travellers, search, statusFilter, groupFilter, sortField, sortDir])

  const totalPages = Math.max(1, Math.ceil(filteredAndSorted.length / PAGE_SIZE))
  const safePage = Math.min(page, totalPages)
  const paginated = filteredAndSorted.slice((safePage - 1) * PAGE_SIZE, safePage * PAGE_SIZE)

  const toggleSort = (field: SortField) => {
    if (sortField === field) {
      setSortDir((prev) => (prev === 'asc' ? 'desc' : 'asc'))
    } else {
      setSortField(field)
      setSortDir('asc')
    }
    setPage(1)
  }

  const clearFilters = () => {
    setSearch('')
    setStatusFilter('all')
    setGroupFilter('all')
    setPage(1)
  }

  const sortIndicator = (field: SortField) => {
    if (sortField !== field) return '↕'
    return sortDir === 'asc' ? '↑' : '↓'
  }

  const hasActiveFilters = search.trim() !== '' || statusFilter !== 'all' || groupFilter !== 'all'

  return (
    <section className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.15em] text-sage">Traveller directory</p>
          <h2 className="font-display text-2xl font-bold text-navy">Traveller Management</h2>
        </div>
        <p className="text-xs text-ink/60">
          Showing {filteredAndSorted.length} of {travellers.length} travellers
        </p>
      </div>

      <Card padding="none" className="overflow-hidden">
        <div className="grid grid-cols-1 gap-3 border-b border-navy/10 bg-cream/40 p-4 md:grid-cols-12 md:items-end">
          <div className="md:col-span-5">
            <Input
              label="Search travellers"
              placeholder="Search by name, email, or Traveller ID..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value)
                setPage(1)
              }}
            />
          </div>

          <div className="md:col-span-3">
            <Select
              label="Status"
              value={statusFilter}
              onChange={(e) => {
                setStatusFilter((e.target.value || 'all') as 'all' | RegistrationStatus)
                setPage(1)
              }}
              placeholder="All statuses"
              options={[
                { label: 'Confirmed', value: 'Confirmed' },
                { label: 'Pending', value: 'Pending' },
                { label: 'Cancelled', value: 'Cancelled' },
              ]}
            />
          </div>

          <div className="md:col-span-3">
            <Select
              label="Assigned group"
              value={groupFilter}
              onChange={(e) => {
                setGroupFilter((e.target.value || 'all') as 'all' | 'unassigned' | GroupId)
                setPage(1)
              }}
              placeholder="All groups"
              options={[
                ...groups.map((g) => ({ label: g.name, value: g.group_id })),
                { label: 'Unassigned', value: 'unassigned' },
              ]}
            />
          </div>

          <div className="flex md:col-span-1 md:justify-end">
            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={clearFilters}>
                Reset
              </Button>
            )}
          </div>
        </div>

        {travellers.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No travellers registered yet"
              description="Add your first traveller to start organising groups for this trip."
              action={<Button onClick={onAddTraveller}>Add Traveller</Button>}
            />
          </div>
        ) : filteredAndSorted.length === 0 ? (
          <div className="p-6">
            <EmptyState
              title="No matching travellers"
              description="Try adjusting your search query, status filter, or group filter."
              action={
                <Button variant="outline" onClick={clearFilters}>
                  Clear filters
                </Button>
              }
            />
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="w-full min-w-[960px] border-collapse text-left text-sm">
                <thead>
                  <tr className="border-b border-navy/10 bg-cream/60 text-xs font-semibold uppercase tracking-wider text-sage">
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('name')}
                        className="inline-flex items-center gap-1 hover:text-navy"
                      >
                        Traveller <span aria-hidden="true">{sortIndicator('name')}</span>
                      </button>
                    </th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('traveller_id')}
                        className="inline-flex items-center gap-1 hover:text-navy"
                      >
                        Traveller ID <span aria-hidden="true">{sortIndicator('traveller_id')}</span>
                      </button>
                    </th>
                    <th className="px-4 py-3">Email</th>
                    <th className="px-4 py-3">Interests</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('activity_level')}
                        className="inline-flex items-center gap-1 hover:text-navy"
                      >
                        Activity Level <span aria-hidden="true">{sortIndicator('activity_level')}</span>
                      </button>
                    </th>
                    <th className="px-4 py-3">Preferred Pace</th>
                    <th className="px-4 py-3">Group</th>
                    <th className="px-4 py-3">
                      <button
                        type="button"
                        onClick={() => toggleSort('status')}
                        className="inline-flex items-center gap-1 hover:text-navy"
                      >
                        Status <span aria-hidden="true">{sortIndicator('status')}</span>
                      </button>
                    </th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-navy/10">
                  {paginated.map((traveller) => (
                    <tr
                      key={traveller.traveller_id}
                      className="transition-colors hover:bg-cream/50"
                    >
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => onView(traveller)}
                          className="flex items-center gap-3 text-left group"
                        >
                          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-navy/10 text-xs font-bold text-navy">
                            {initials(traveller.name)}
                          </span>
                          <span className="font-semibold text-navy group-hover:underline">
                            {traveller.name}
                          </span>
                        </button>
                      </td>
                      <td className="px-4 py-3 font-mono text-xs text-ink/75">
                        {traveller.traveller_id}
                      </td>
                      <td className="px-4 py-3 text-ink/80">{traveller.email}</td>
                      <td className="px-4 py-3">
                        <div className="flex max-w-[210px] flex-wrap gap-1">
                          {traveller.interests.slice(0, 2).map((interest) => (
                            <Badge key={interest} variant="outline">
                              {interest}
                            </Badge>
                          ))}
                          {traveller.interests.length > 2 && (
                            <Badge variant="plain">
                              +{traveller.interests.length - 2}
                            </Badge>
                          )}
                        </div>
                      </td>
                      <td className="px-4 py-3 text-ink/80">{traveller.activity_level}</td>
                      <td className="px-4 py-3">
                        <Badge variant={PACE_VARIANT[traveller.preferred_pace]}>
                          {traveller.preferred_pace}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        {traveller.group_id ? (
                          <Badge variant="navy">
                            {groupNameMap.get(traveller.group_id) ?? traveller.group_id}
                          </Badge>
                        ) : (
                          <Badge variant="outline">
                            Unassigned
                          </Badge>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <Badge variant={STATUS_VARIANT[traveller.status]}>
                          {traveller.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center justify-end gap-1">
                          <Button size="sm" variant="ghost" onClick={() => onView(traveller)}>
                            View
                          </Button>
                          <Button size="sm" variant="outline" onClick={() => onEdit(traveller)}>
                            Edit
                          </Button>
                          <Button size="sm" variant="danger" onClick={() => onRemove(traveller)}>
                            Remove
                          </Button>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>

            {totalPages > 1 && (
              <div className="flex items-center justify-between border-t border-navy/10 bg-cream/30 px-4 py-3 text-xs text-ink/70">
                <span>
                  Page {safePage} of {totalPages}
                </span>
                <div className="flex items-center gap-2">
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage <= 1}
                    onClick={() => setPage((p) => Math.max(1, p - 1))}
                  >
                    Previous
                  </Button>
                  <Button
                    size="sm"
                    variant="outline"
                    disabled={safePage >= totalPages}
                    onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
                  >
                    Next
                  </Button>
                </div>
              </div>
            )}
          </>
        )}
      </Card>
    </section>
  )
}
