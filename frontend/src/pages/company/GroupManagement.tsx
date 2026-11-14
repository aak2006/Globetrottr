import { useState } from 'react'
import { Link, useParams } from 'react-router-dom'
import { Card, Input, Select, buttonStyles } from '../../components/ui'
import { initialTravellers, initialSubgroups } from '../../mocks/divergenceMockData'
import type { DivergenceTraveller } from '../../types/divergence'

export default function GroupManagement() {
  const { tripId = 'TRIP001' } = useParams()
  const [travellers] = useState<DivergenceTraveller[]>(initialTravellers)
  const [searchTerm, setSearchTerm] = useState('')
  const [filterSubgroup, setFilterSubgroup] = useState('all')

  const filtered = travellers.filter((t) => {
    const matchesSearch =
      t.name.toLowerCase().includes(searchTerm.toLowerCase()) ||
      t.phone.includes(searchTerm) ||
      t.traveller_id.toLowerCase().includes(searchTerm.toLowerCase())
    const matchesGroup = filterSubgroup === 'all' || t.subgroup_id === filterSubgroup
    return matchesSearch && matchesGroup
  })

  return (
    <div className="space-y-8">
      {/* Breadcrumb */}
      <nav className="flex items-center gap-2 text-xs font-medium text-ink/60">
        <Link to="/company/dashboard" className="hover:text-sage transition-colors">
          Company Dashboard
        </Link>
        <span>/</span>
        <span>Trips</span>
        <span>/</span>
        <span className="font-mono text-navy font-semibold">{tripId}</span>
        <span>/</span>
        <span className="text-sage font-semibold">Group Management</span>
      </nav>

      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <p className="text-xs font-semibold uppercase tracking-[0.2em] text-sage">
            Trip Operations • {tripId}
          </p>
          <h1 className="mt-1 text-4xl font-bold tracking-tight text-navy">Group Management</h1>
          <p className="mt-1 text-sm text-ink/70">
            View traveller rosters, emergency contacts, and active subgroup distributions for Munnar.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to={`/company/trips/${tripId}/divergence`}
            className={buttonStyles('secondary', 'md')}
          >
            Live Divergence Hub →
          </Link>
        </div>
      </header>

      {/* Stats Summary */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        <Card padding="md">
          <p className="text-xs font-semibold uppercase tracking-wider text-sage">Total Travellers</p>
          <p className="mt-1 text-3xl font-bold text-navy">{travellers.length}</p>
          <p className="mt-0.5 text-xs text-ink/60">100% checked in</p>
        </Card>

        {initialSubgroups.map((group) => {
          const count = travellers.filter((t) => t.subgroup_id === group.subgroup_id).length
          return (
            <Card key={group.subgroup_id} padding="md">
              <div className="flex items-center justify-between">
                <p className="text-xs font-semibold uppercase tracking-wider text-ink/60 truncate">
                  {group.name}
                </p>
                <span>{group.icon}</span>
              </div>
              <p className="mt-1 text-3xl font-bold text-navy">{count}</p>
              <p className="mt-0.5 text-xs text-ink/60">Leader: {group.leader.name.split(' ')[0]}</p>
            </Card>
          )
        })}
      </div>

      {/* Search and Filters */}
      <Card padding="md" className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="w-full sm:w-80">
            <Input
              placeholder="Search by traveller name, phone or ID..."
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
            />
          </div>

          <div className="w-full sm:w-60">
            <Select
              options={[
                { value: 'all', label: 'All Subgroups (18)' },
                ...initialSubgroups.map((g) => ({
                  value: g.subgroup_id,
                  label: `${g.name} (${g.traveller_ids.length})`,
                })),
              ]}
              value={filterSubgroup}
              onChange={(e) => setFilterSubgroup(e.target.value)}
            />
          </div>
        </div>

        {/* Travellers Table */}
        <div className="overflow-x-auto rounded-lg border border-navy/10">
          <table className="w-full text-left text-sm">
            <thead className="bg-mint/60 text-xs font-bold uppercase tracking-wider text-sage-dark">
              <tr>
                <th className="p-3">ID</th>
                <th className="p-3">Traveller Name</th>
                <th className="p-3">Assigned Subgroup</th>
                <th className="p-3">Mobile Contact</th>
                <th className="p-3">Emergency Contact</th>
                <th className="p-3 text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-navy/10">
              {filtered.map((traveller) => {
                const group = initialSubgroups.find((g) => g.subgroup_id === traveller.subgroup_id)

                return (
                  <tr key={traveller.traveller_id} className="hover:bg-cream/50 transition-colors">
                    <td className="p-3 font-mono text-xs text-ink/60">{traveller.traveller_id}</td>
                    <td className="p-3 font-medium text-navy">{traveller.name}</td>
                    <td className="p-3">
                      <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-0.5 text-xs font-medium border border-navy/10 bg-white">
                        <span>{group?.icon}</span>
                        <span>{group?.name || 'Unassigned'}</span>
                      </span>
                    </td>
                    <td className="p-3 text-xs font-mono text-ink/80">{traveller.phone}</td>
                    <td className="p-3 text-xs font-mono text-ink/60">{traveller.emergency_contact}</td>
                    <td className="p-3 text-right">
                      <Link
                        to={`/company/trips/${tripId}/divergence`}
                        className="text-xs font-semibold text-sky hover:underline"
                      >
                        Manage in Divergence →
                      </Link>
                    </td>
                  </tr>
                )
              })}
            </tbody>
          </table>
        </div>
      </Card>
    </div>
  )
}
