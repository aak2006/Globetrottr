import { Route, Routes } from 'react-router-dom'
import Layout from '../src/layout/Layout'
import RequireRole from './components/RequireRole'
import { routes } from './routes'
import NotFound from './pages/NotFound'

export default function App() {
  return (
    <Routes>
      <Route element={<Layout />}>
        {routes.map((r) => (
          <Route
            key={r.path}
            path={r.path}
            element={
              r.path.startsWith('/company') ? (
                <RequireRole role="company">
                  <r.element />
                </RequireRole>
              ) : (
                <r.element />
              )
            }
          />
        ))}
        <Route path="*" element={<NotFound />} />
      </Route>
    </Routes>
  )
}