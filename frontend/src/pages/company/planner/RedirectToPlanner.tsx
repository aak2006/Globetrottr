import { Navigate, useParams } from 'react-router-dom'
import type { PlannerStage } from './StageStepper'

/** Old /review and /approval URLs now open the matching planner stage. */
export default function RedirectToPlanner({ stage }: { stage?: PlannerStage }) {
  const { tripId = '' } = useParams()
  const to = `/company/trips/${encodeURIComponent(tripId)}/planner${stage ? `?stage=${stage}` : ''}`
  return <Navigate to={to} replace />
}
