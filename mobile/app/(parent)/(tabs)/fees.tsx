import { Text, View } from "react-native"
import { router } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"

import { ChildSwitcher } from "../../../components/parent/child-switcher"
import { ScreenHeader } from "../../../components/navigation/screen-header"
import { PrimaryButton } from "../../../components/ui/primary-button"
import { ScreenState } from "../../../components/states/screen-state"

export default function ParentFeesScreen() {
  const insets = useSafeAreaInsets()
  return (
    <View className="flex-1 bg-background">
      <ScreenHeader title="Fees" />
      <ChildSwitcher />
      <View className="flex-1 px-4" style={{ paddingBottom: insets.bottom + 16 }}>
        <ScreenState
          illustration={require("../../../assets/illustrations/no-content.png")}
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