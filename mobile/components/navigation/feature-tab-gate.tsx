import { Image } from "expo-image"
import { Text, View } from "react-native"

import { useSchoolFeatures } from "../../hooks/use-school-features"
import type { PortalRole } from "../../types/portal"
import { LoadingState } from "../states/screen-state"
import { ScreenHeader } from "./screen-header"

const ILLUSTRATION = require("../../assets/illustrations/no_match_illustration_v3_darkmode.svg")

type FeatureTabGateProps = {
  role: PortalRole
  href: string
  title: string
  children: React.ReactNode
}

/** Keeps a bottom tab in place and explains when the school does not have its feature. */
export function FeatureTabGate({ role, href, title, children }: FeatureTabGateProps) {
  const { ready, isLinkEnabled } = useSchoolFeatures(role)

  if (ready && isLinkEnabled(href)) {
    return children
  }

  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title={title} right={role === "parent" ? undefined : null} />
      {ready ? (
        <View className="flex-1 items-center justify-center px-8">
          <Image
            source={ILLUSTRATION}
            style={{ width: 220, height: 220 }}
            contentFit="contain"
            accessibilityIgnoresInvertColors
          />
          <Text className="mt-4 text-center text-xl font-semibold text-foreground">Feature not available</Text>
          <Text className="mt-2 text-center text-base text-muted-foreground">
            {title} isn&apos;t enabled for your school. Contact your school office for details.
          </Text>
        </View>
      ) : (
        <LoadingState />
      )}
    </View>
  )
}
