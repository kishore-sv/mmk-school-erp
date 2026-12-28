import type { ReactNode } from "react"
import { Platform } from "react-native"

import { useNetworkOffline } from "../../hooks/use-network-offline"
import { NoInternetScreen } from "../states/no-internet-screen"

export function NetworkOfflineGate({ children }: { children: ReactNode }) {
  const { offline, message, retry } = useNetworkOffline()

  if (Platform.OS === "web") {
    return children
  }

  if (offline) {
    return <NoInternetScreen message={message} onRetry={retry} />
  }

  return children
}