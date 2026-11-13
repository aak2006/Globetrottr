import { Link } from 'react-router-dom'
import { Card, Button, Badge } from '../../components/ui'

export default function CompanyDashboard() {
  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-3xl font-bold tracking-tight text-slate-900">Company Dashboard</h1>
        <p className="mt-1 text-sm text-slate-500">
          Manage your travel operations, group bookings, and generated itineraries.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
        {/* Active Trip Card */}
        <Card className="flex flex-col justify-between border-brand-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-brand-600 bg-brand-50 px-2 py-0.5 rounded border border-brand-100">
                TRIP001
              </span>
              <Badge variant="warning">Approval Pending</Badge>
            </div>

            <h3 className="mt-3 text-lg font-bold text-slate-900">Munnar Group Trip</h3>
            <p className="mt-1 text-xs text-slate-500">
              Munnar, Kerala • 18 Travellers • Dec 4 - Dec 6, 2026
            </p>

            <p className="mt-3 text-sm text-slate-600">
              3 AI itinerary styles (Relaxed, Balanced, Adventure) have been generated and are awaiting company review and approval.
            </p>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100">
            <Link to="/company/trips/TRIP001/approval">
              <Button variant="primary" size="sm" className="w-full">
                Review & Approve Itinerary →
              </Button>
            </Link>
          </div>
        </Card>

        {/* Live Controlled Divergence Card */}
        <Card className="flex flex-col justify-between border-rose-200 bg-white p-5 shadow-sm">
          <div>
            <div className="flex items-center justify-between">
              <span className="font-mono text-xs font-semibold text-rose-600 bg-rose-50 px-2 py-0.5 rounded border border-rose-100">
                LIVE DIVERGENCE
              </span>
              <Badge variant="danger">Reunion at 12:30 PM</Badge>
            </div>

            <h3 className="mt-3 text-lg font-bold text-slate-900">Controlled Divergence Hub</h3>
            <p className="mt-1 text-xs text-slate-500">
              Day 2 • 3 Subgroups Active • 18 Travellers
            </p>

            <p className="mt-3 text-sm text-slate-600">
              Live coordinator operations for temporary subgroup branching (Adventure, Sightseeing, Relaxation) and mandatory reunion tracking.
            </p>
          </div>

          <div className="mt-5 pt-3 border-t border-slate-100">
            <Link to="/company/trips/TRIP001/divergence">
              <Button variant="secondary" size="sm" className="w-full bg-rose-600 hover:bg-rose-700 text-white font-bold">
                Live Divergence Dashboard →
              </Button>
            </Link>
          </div>
        </Card>
      </div>
    </div>
  )
}
