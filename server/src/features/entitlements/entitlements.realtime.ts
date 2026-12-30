import { getIo } from "../../realtime/socket-server"

export async function emitSchoolFeaturesUpdated(schoolId: string, revision: number): Promise<void> {
  try {
    const io = getIo()
    if (!io) {
      return
    }
    io.to(`school:${schoolId}`).emit("school.features.updated", { revision })
  } catch {
    // optional
  }
}