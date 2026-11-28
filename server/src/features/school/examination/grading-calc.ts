import { asc, eq } from "drizzle-orm"

import { getDb } from "../../../db"
import { gradingScaleBands, schoolGradingSettings } from "../../../db/schema"
import { ApiError } from "../../platform/errors"

export type GradingBandSnapshot = {
  label: string
  minPercentage: string
  maxPercentage: string
  displayOrder: number
}

export async function loadGradingForSchool(schoolId: string) {
  const db = getDb()
  const [settings] = await db
    .select()
    .from(schoolGradingSettings)
    .where(eq(schoolGradingSettings.schoolId, schoolId))
    .limit(1)
  const bands = await db
    .select()
    .from(gradingScaleBands)
    .where(eq(gradingScaleBands.schoolId, schoolId))
    .orderBy(asc(gradingScaleBands.displayOrder), asc(gradingScaleBands.label))
  if (!settings || bands.length === 0) {
    throw new ApiError(
      400,
      "GRADING_NOT_CONFIGURED",
      "Grading is not configured. Set pass percentage and grade bands under Academic Management → Grading.",
    )
  }
  return {
    passPercentage: settings.passPercentage,
    bands: bands.map((band) => ({
      label: band.label,
      minPercentage: band.minPercentage,
      maxPercentage: band.maxPercentage,
      displayOrder: band.displayOrder,
    })),
  }
}

export function gradeLabelForPercentage(
  percentage: number,
  bands: GradingBandSnapshot[],
): string | null {
  const match = bands.find(
    (band) => percentage >= parseFloat(band.minPercentage) && percentage <= parseFloat(band.maxPercentage),
  )
  return match?.label ?? null
}

export function resultStatusFromPercentage(percentage: number, passPercentage: string): "pass" | "fail" {
  return percentage >= parseFloat(passPercentage) ? "pass" : "fail"
}