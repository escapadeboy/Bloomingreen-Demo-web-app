import { Placeholder } from '../components/Placeholder'
import { ScreenHeader } from '../components/ScreenHeader'

export function Roadmap() {
  return (
    <>
      <ScreenHeader title="Coming next" />
      <Placeholder phase={5} title="The roadmap">
        Friends, stay and travel, workshop booking, safety and a festival recap, then food, cashless and eco-points for the
        next edition.
      </Placeholder>
    </>
  )
}
