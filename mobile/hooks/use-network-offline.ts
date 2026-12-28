import NetInfo, { type NetInfoState } from "@react-native-community/netinfo"
import { useCallback, useEffect, useState } from "react"

import { OFFLINE_USER_MESSAGE } from "../lib/network-errors"

function deviceLooksOffline(state: NetInfoState): boolean {
  if (state.isConnected === false) {
    return true
  }
  if (state.isInternetReachable === false) {
    return true
  }
  return false
}

export function useNetworkOffline() {
  const [offline, setOffline] = useState(false)

  const applyState = useCallback((state: NetInfoState) => {
    setOffline(deviceLooksOffline(state))
  }, [])

  const retry = useCallback(() => {
    void NetInfo.fetch().then(applyState)
  }, [applyState])

  useEffect(() => {
    const unsubscribe = NetInfo.addEventListener(applyState)
    void NetInfo.fetch().then(applyState)
    return unsubscribe
  }, [applyState])

  return {
    offline,
    message: OFFLINE_USER_MESSAGE,
    retry,
  }
}