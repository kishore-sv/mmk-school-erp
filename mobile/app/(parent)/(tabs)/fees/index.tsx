import { Text, View } from "react-native"
import { router } from "expo-router"
import { useScrollBottomPadding } from "../../../../lib/use-scroll-bottom-padding"

import { ScreenHeader } from "../../../../components/navigation/screen-header"
import { PrimaryButton } from "../../../../components/ui/primary-button"
import { ScreenState } from "../../../../components/states/screen-state"

export default function ParentFeesScreen() {
  const scrollBottomPadding = useScrollBottomPadding(16)
  return (
    <View className="bg-background" style={{ flex: 1 }}>
      <ScreenHeader title="Fees" />
      <View className="flex-1 px-4" style={{ paddingBottom: scrollBottomPadding }}>
        <ScreenState
          illustration={require("../../../../assets/illustrations/no-content.png")}
          title="Fee overview"
          description="The Portal fee obligations API (GET /portal/fees/obligations) is not implemented yet. Outstanding balances will load here when available."
        />
        <Text className="mb-3 text-sm text-muted-foreground">
          Payments open the existing web fee experience inside this app. Card and UPI details are never entered in native fields.
        </Text>
        <PrimaryButton label="Pay fees" onPress={() => router.push("/modals/fee-payment")} />
      </View>
    </View>
  )
}