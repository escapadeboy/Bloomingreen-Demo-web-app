import { useParams } from 'react-router'
import { Placeholder } from '../components/Placeholder'
import { ScreenHeader } from '../components/ScreenHeader'

export function SharedPlan() {
  const { code } = useParams()
  return (
    <>
      <ScreenHeader title="A friend's plan" />
      <Placeholder phase={2} title="Copy to my plan">
        Plan <code className="rounded bg-surface-2 px-1">{code}</code> will open here read-only, with one button to copy it.
      </Placeholder>
    </>
  )
}
