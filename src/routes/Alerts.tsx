import { Link } from 'react-router'
import { Placeholder } from '../components/Placeholder'
import { ScreenHeader } from '../components/ScreenHeader'

export function Alerts() {
  return (
    <>
      <ScreenHeader title="Alerts" />
      <Placeholder phase={4} title="News from the organisers">
        Set changes, rain and shuttle updates arrive here and as a banner on every screen, the moment the organisers send
        them.
      </Placeholder>
      <Link to="/roadmap" className="mx-5 mt-4 inline-flex min-h-11 items-center text-[15px] font-semibold text-olive underline underline-offset-4">
        What's coming next →
      </Link>
    </>
  )
}
