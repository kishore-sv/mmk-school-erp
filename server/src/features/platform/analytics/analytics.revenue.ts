export type PlatformRevenueCommercial = {
  schoolId: string
  perStudentRate: string
  billingFrequency: "monthly" | "quarterly" | "annual" | "custom"
  subscriptionStart: string
  subscriptionEnd: string
  status: string
}

export type PlatformRevenueStudent = {
  schoolId: string
  createdAt: Date
}

export type PlatformRevenuePoint = {
  period: string
  billableStudents: number
  monthlyRevenue: number
  avgPerStudentRate: number
}

export function monthlyBillFactor(
  frequency: PlatformRevenueCommercial["billingFrequency"],
): number {
  switch (frequency) {
    case "quarterly":
      return 1 / 3
    case "annual":
      return 1 / 12
    case "monthly":
    case "custom":
    default:
      return 1
  }
}

export function monthKeysBetween(fromDate: string, toDate: string, maxMonths = 120): string[] {
  const keys: string[] = []
  let cursor = fromDate.slice(0, 7)
  const endKey = toDate.slice(0, 7)
  while (cursor <= endKey) {
    keys.push(cursor)
    const [y, m] = cursor.split("-").map(Number)
    const next = m === 12 ? `${y! + 1}-01` : `${y}-${String(m! + 1).padStart(2, "0")}`
    cursor = next
    if (keys.length >= maxMonths) {
      break
    }
  }
  return keys
}

function monthEndIso(period: string): string {
  const [y, m] = period.split("-").map(Number)
  const lastDay = new Date(Date.UTC(y!, m!, 0)).getUTCDate()
  return `${period}-${String(lastDay).padStart(2, "0")}`
}

function isSubscriptionActive(commercial: PlatformRevenueCommercial, period: string): boolean {
  if (commercial.status !== "active") {
    return false
  }
  const monthStart = `${period}-01`
  const monthEnd = monthEndIso(period)
  return commercial.subscriptionStart <= monthEnd && commercial.subscriptionEnd >= monthStart
}

function endOfMonthUtc(period: string): Date {
  const endIso = monthEndIso(period)
  const [y, m, d] = endIso.split("-").map(Number)
  return new Date(Date.UTC(y!, (m ?? 1) - 1, d, 23, 59, 59, 999))
}

export function buildPlatformRevenueSeries(
  commercial: PlatformRevenueCommercial[],
  students: PlatformRevenueStudent[],
  options?: { throughDate?: string },
): PlatformRevenuePoint[] {
  if (commercial.length === 0) {
    return []
  }

  const todayIso = new Date().toISOString().slice(0, 10)
  const throughDate = options?.throughDate ?? todayIso

  const commercialBySchool = new Map(commercial.map((row) => [row.schoolId, row]))

  const startCandidates = [
    ...commercial.map((row) => row.subscriptionStart),
    ...students.map((row) => row.createdAt.toISOString().slice(0, 10)),
  ].filter(Boolean)

  const fromDate = startCandidates.reduce((min, value) => (value < min ? value : min), throughDate)
  const periods = monthKeysBetween(fromDate, throughDate)
  if (periods.length === 0) {
    return []
  }

  const studentsBySchool = new Map<string, PlatformRevenueStudent[]>()
  for (const student of students) {
    const bucket = studentsBySchool.get(student.schoolId) ?? []
    bucket.push(student)
    studentsBySchool.set(student.schoolId, bucket)
  }
  for (const bucket of studentsBySchool.values()) {
    bucket.sort((a, b) => a.createdAt.getTime() - b.createdAt.getTime())
  }

  return periods.map((period) => {
    const monthEnd = endOfMonthUtc(period)
    let billableStudents = 0
    let monthlyRevenue = 0
    let rateTimesStudents = 0

    for (const [schoolId, terms] of commercialBySchool) {
      if (!isSubscriptionActive(terms, period)) {
        continue
      }
      const schoolStudents = studentsBySchool.get(schoolId) ?? []
      let count = 0
      for (const student of schoolStudents) {
        if (student.createdAt <= monthEnd) {
          count += 1
        } else {
          break
        }
      }
      if (count === 0) {
        continue
      }
      const rate = Number.parseFloat(terms.perStudentRate)
      if (!Number.isFinite(rate)) {
        continue
      }
      const monthlyRate = rate * monthlyBillFactor(terms.billingFrequency)
      billableStudents += count
      monthlyRevenue += count * monthlyRate
      rateTimesStudents += count * monthlyRate
    }

    const avgPerStudentRate =
      billableStudents > 0 ? Math.round((rateTimesStudents / billableStudents) * 100) / 100 : 0

    return {
      period,
      billableStudents,
      monthlyRevenue: Math.round(monthlyRevenue * 100) / 100,
      avgPerStudentRate,
    }
  })
}