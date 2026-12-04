"use client"

import { useCallback, useEffect, useMemo, useState } from "react"

import { api } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"

import type { AcademicYear, Grade, Section, Subject } from "./examination-types"

export function useAcademicScope() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [academicYearId, setAcademicYearIdState] = useState("")
  const [gradeId, setGradeIdState] = useState("")
  const [sectionId, setSectionIdState] = useState("")

  const setAcademicYearId = useCallback((value: string) => {
    setAcademicYearIdState(value)
    setSectionIdState("")
  }, [])

  const setGradeId = useCallback((value: string) => {
    setGradeIdState(value)
    setSectionIdState("")
  }, [])

  const setSectionId = useCallback((value: string) => {
    setSectionIdState(value)
  }, [])

  const filteredSections = useMemo(
    () =>
      sections.filter(
        (section) =>
          section.status === "active" &&
          section.academicYearId === academicYearId &&
          (!gradeId || section.gradeId === gradeId),
      ),
    [sections, academicYearId, gradeId],
  )

  const scopeReady = useMemo(
    () =>
      Boolean(
        academicYearId &&
          gradeId &&
          sectionId &&
          filteredSections.some((section) => section.id === sectionId),
      ),
    [academicYearId, gradeId, sectionId, filteredSections],
  )

  const loadBase = useCallback(async () => {
    try {
      const [yearsRes, gradesRes, subjectsRes] = await Promise.all([
        api<{ academicYears: AcademicYear[] }>("/academic-years"),
        api<{ grades: Grade[] }>("/grades"),
        api<{ subjects: Subject[] }>("/subjects"),
      ])
      setYears(yearsRes.academicYears)
      setGrades(gradesRes.grades)
      setSubjects(subjectsRes.subjects.filter((subject) => subject.status === "active"))
      const active = yearsRes.academicYears.find((year) => year.status === "active")
      if (active) {
        setAcademicYearIdState((current) => current || active.id)
      }
    } catch (error) {
      notifyApiFailure(error, "Could not load academic data.")
    }
  }, [])

  const loadSections = useCallback(async (yearId: string) => {
    if (!yearId) {
      setSections([])
      return
    }
    try {
      const res = await api<{ sections: Section[] }>(`/sections?academicYearId=${encodeURIComponent(yearId)}`)
      setSections(res.sections)
    } catch (error) {
      notifyApiFailure(error, "Could not load sections.")
    }
  }, [])

  useEffect(() => {
    void loadBase()
  }, [loadBase])

  useEffect(() => {
    void loadSections(academicYearId)
  }, [academicYearId, loadSections])

  useEffect(() => {
    if (!sectionId) {
      return
    }
    const stillValid = filteredSections.some((section) => section.id === sectionId)
    if (!stillValid) {
      setSectionIdState("")
    }
  }, [filteredSections, sectionId])

  return {
    years,
    grades,
    sections,
    filteredSections,
    subjects,
    academicYearId,
    gradeId,
    sectionId,
    scopeReady,
    setAcademicYearId,
    setGradeId,
    setSectionId,
  }
}