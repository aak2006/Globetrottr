import { mkdirSync, writeFileSync } from 'node:fs'

const pages = {
  '': ['Landing', 'Auth'],
  company: ['CompanyDashboard', 'CreateTrip', 'ItineraryReview', 'ItineraryApproval', 'DivergenceDashboard', 'GroupManagement'],
  traveller: ['PreferenceQuiz', 'ItineraryOptions', 'RecommendedItinerary', 'JourneyTimeline', 'MotionSicknessMode', 'RouteMap', 'OfflineTravel', 'GroupUpdates'],
}

for (const [folder, names] of Object.entries(pages)) {
  const dir = `src/pages/${folder}`
  mkdirSync(dir, { recursive: true })
  for (const name of names) {
    const title = name.replace(/([a-z])([A-Z])/g, '$1 $2')
    writeFileSync(`${dir}/${name}.tsx`,
`export default function ${name}() {
  return (
    <div>
      <h1 className="text-2xl font-semibold">${title}</h1>
      <p className="mt-2 text-slate-500">Placeholder: not built yet.</p>
    </div>
  )
}
`)
  }
}
console.log('Done')