import { NotFoundScreen } from "../components/states/not-found-screen"
import { stackFade } from "../lib/stack-screen-options"

export const options = {
  headerShown: false,
  ...stackFade,
}

export default function NotFound() {
  return <NotFoundScreen />
}