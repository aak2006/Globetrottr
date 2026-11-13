import { Link, Route, Routes } from 'react-router-dom'
import Layout from '../src/layout/Layout'
import { routes } from './routes'

function DevIndex() {
  return (
    <div>
      <h1 className="mb-4 text-2xl font-semibold">All pages (dev only)</h1>
      <ul className="space-y-2">
        {routes.map((r) => (
          <li key={r.path}>
            <Link to={r.path.replace(':tripId', 'TRIP001')} className="text-brand-600 hover:underline">
              {r.label}
            </Link>
            <span className="ml-2 text-xs text-slate-400">{r.path}</span>
          </li>
        ))}
      </ul>
    </div>
  )
}

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {routes.map((r) => (
          <Route key={r.path} path={r.path} element={<r.element />} />
        ))}
        <Route path="/dev" element={<DevIndex />} />
      </Route>
    </Routes>
  )
}