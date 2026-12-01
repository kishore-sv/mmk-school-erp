import { RefreshControl, type RefreshControlProps } from "react-native"

import { PRIMARY_COLOR } from "../../lib/theme-colors"

/** Pull-to-refresh spinner tinted with app primary (iOS + Android). */
export function PortalRefreshControl(props: RefreshControlProps) {
  return (
    <RefreshControl
      {...props}
      tintColor={PRIMARY_COLOR}
      colors={[PRIMARY_COLOR]}
      progressBackgroundColor="#ffffff"
    />
  )
}