import { Image, Text, View } from "react-native"

import { formatNetworkErrorMessage, isNetworkErrorMessage } from "../../lib/network-errors"
import { PrimaryButton } from "../ui/primary-button"
import { NoInternetScreen } from "./no-internet-screen"

type ScreenStateProps = {
  illustration?: number
  title: string
  description: string
  actionLabel?: string
  onAction?: () => void
}

export function ScreenState({ illustration, title, description, actionLabel, onAction }: ScreenStateProps) {
  return (
    <View className="flex-1 items-center justify-center gap-4 bg-background px-8">
      {illustration ? (
        <Image source={illustration} accessibilityIgnoresInvertColors className="h-40 w-56" resizeMode="contain" />
      ) : null}
      <Text className="text-center text-xl font-semibold text-foreground">{title}</Text>
      <Text className="text-center text-base text-muted-foreground">{description}</Text>
      {actionLabel && onAction ? <PrimaryButton label={actionLabel} onPress={onAction} /> : null}
    </View>
  )
}

export function LoadingState({ message = "Loading…" }: { message?: string }) {
  return (
    <View className="flex-1 items-center justify-center bg-background px-6">
      <Text className="text-base text-muted-foreground">{message}</Text>
    </View>
  )
}

export function ErrorState({ message, onRetry }: { message: string; onRetry?: () => void }) {
  if (isNetworkErrorMessage(message)) {
    return <NoInternetScreen message={formatNetworkErrorMessage(message)} onRetry={onRetry} />
  }

  return (
    <ScreenState
      illustration={require("../../assets/illustrations/no-content.png")}
      title="Something went wrong"
      description={message}
      actionLabel={onRetry ? "Try again" : undefined}
      onAction={onRetry}
    />
  )
}