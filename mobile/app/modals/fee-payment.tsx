import { useCallback, useEffect, useState } from "react"
import { ActivityIndicator, Pressable, Text, View } from "react-native"
import { WebView } from "react-native-webview"
import { router } from "expo-router"
import { useSafeAreaInsets } from "react-native-safe-area-context"
import { Ionicons } from "@expo/vector-icons"

import { ScreenHeader } from "../../components/navigation/screen-header"
import { requestPaymentHandoff } from "../../services/auth/auth-api"
import { useAuth } from "../../hooks/use-auth"
import { assertHandoffUrlMatchesSchool, isAllowedPaymentUrl } from "../../utils/payment-url"

export default function FeePaymentModal() {
  const insets = useSafeAreaInsets()
  const { user, getAccessToken, restore } = useAuth()
  const [url, setUrl] = useState<string | null>(null)
  const [error, setError] = useState("")

  const load = useCallback(async () => {
    if (!user) {
      router.back()
      return
    }
    const token = getAccessToken()
    if (!token) {
      setError("Your session expired. Sign in again.")
      return
    }
    try {
      const handoff = await requestPaymentHandoff(user.schoolCode, token)
      assertHandoffUrlMatchesSchool(handoff.url, user.schoolCode)
      if (!isAllowedPaymentUrl(handoff.url)) {
        setError("This payment link is not allowed.")
        return
      }
      setUrl(handoff.url)
    } catch (caught) {
      setError(caught instanceof Error ? caught.message : "Could not open payments.")
    }
  }, [getAccessToken, user])

  useEffect(() => {
    void load()
  }, [load])

  function onClose() {
    void restore()
    router.back()
  }

  return (
    <View className="flex-1 bg-background" style={{ paddingBottom: insets.bottom }}>
      <ScreenHeader
        title="Pay Fees"
        showBack
        right={
          <Pressable accessibilityLabel="Close" onPress={onClose}>
            <Ionicons name="close" size={22} color="#0A0A0A" />
          </Pressable>
        }
      />
      {error ? (
        <View className="flex-1 items-center justify-center px-6">
          <Text className="text-center text-base text-destructive">{error}</Text>
          <Pressable onPress={() => void load()} className="mt-4">
            <Text className="text-primary">Try again</Text>
          </Pressable>
        </View>
      ) : !url ? (
        <View className="flex-1 items-center justify-center">
          <ActivityIndicator color="#625DF2" />
        </View>
      ) : (
        <WebView
          source={{ uri: url }}
          onShouldStartLoadWithRequest={(request) => isAllowedPaymentUrl(request.url)}
          startInLoadingState
          renderLoading={() => (
            <View className="flex-1 items-center justify-center">
              <ActivityIndicator color="#625DF2" />
            </View>
          )}
        />
      )}
    </View>
  )
}