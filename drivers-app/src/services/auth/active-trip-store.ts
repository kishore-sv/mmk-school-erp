import * as SecureStore from "expo-secure-store"

const ACTIVE_TRIP_KEY = "mmk_driver_active_trip_id"

export async function saveActiveTripId(tripId: string | null) {
  if (!tripId) {
    await SecureStore.deleteItemAsync(ACTIVE_TRIP_KEY)
    return
  }
  await SecureStore.setItemAsync(ACTIVE_TRIP_KEY, tripId)
}

export async function readActiveTripId() {
  return SecureStore.getItemAsync(ACTIVE_TRIP_KEY)
}