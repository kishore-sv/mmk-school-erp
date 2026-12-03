import { useEffect, useRef, useState } from "react"

import { lookupSchool } from "../../services/auth/auth-api"
import {
  loadSchoolBrand,
  prefetchSchoolLogo,
  saveSchoolBrand,
  schoolBrandFromUser,
} from "../../services/auth/school-brand-cache"
import { loadLastSchoolCode, loadStoredSession } from "../../services/auth/session-store"
import type { PublicSchool } from "../../types/portal"

const MMK_MIN_MS = 280
const SCHOOL_MIN_MS = 320
const SCHOOL_LOOKUP_MAX_MS = 650

function sleep(ms: number): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, ms))
}

export type SplashPhase = "mmk" | "school"

export function useSplashSequence(ready: boolean) {
  const mountTime = useRef(Date.now())
  const [phase, setPhase] = useState<SplashPhase>("mmk")
  const [schoolBrand, setSchoolBrand] = useState<PublicSchool | null>(null)
  const [brandResolved, setBrandResolved] = useState(false)
  const [sequenceComplete, setSequenceComplete] = useState(false)

  useEffect(() => {
    let cancelled = false

    void (async () => {
      const storedCode = (await loadLastSchoolCode()).trim().toLowerCase()
      const storedSession = await loadStoredSession()
      const code = storedCode || storedSession?.user.schoolCode.trim().toLowerCase() || ""

      let brand = await loadSchoolBrand()
      if (brand && code && brand.schoolCode !== code) {
        brand = null
      }

      if (!brand && storedSession?.user && (!code || storedSession.user.schoolCode.toLowerCase() === code)) {
        brand = schoolBrandFromUser(storedSession.user)
        await saveSchoolBrand(brand)
      }

      if (code && !brand) {
        try {
          const lookedUp = await Promise.race([
            lookupSchool(code),
            sleep(SCHOOL_LOOKUP_MAX_MS).then(() => null as PublicSchool | null),
          ])
          if (lookedUp) {
            brand = lookedUp
          }
        } catch {
          /* MMK-only fallback */
        }
      }

      if (cancelled) {
        return
      }

      if (brand) {
        prefetchSchoolLogo(brand.logoUrl)
        setSchoolBrand(brand)
      }

      setBrandResolved(true)

      if (code) {
        void lookupSchool(code)
          .then((fresh) => {
            if (!cancelled) {
              prefetchSchoolLogo(fresh.logoUrl)
              setSchoolBrand(fresh)
            }
          })
          .catch(() => undefined)
      }
    })()

    return () => {
      cancelled = true
    }
  }, [])

  useEffect(() => {
    if (!brandResolved || sequenceComplete) {
      return
    }

    let cancelled = false
    void (async () => {
      const mmkElapsed = Date.now() - mountTime.current
      await sleep(Math.max(0, MMK_MIN_MS - mmkElapsed))
      if (cancelled) {
        return
      }

      if (schoolBrand) {
        setPhase("school")
        await sleep(SCHOOL_MIN_MS)
        if (cancelled) {
          return
        }
      }

      setSequenceComplete(true)
    })()

    return () => {
      cancelled = true
    }
  }, [brandResolved, schoolBrand, sequenceComplete])

  return { phase, schoolBrand, showApp: ready && sequenceComplete }
}