"use client"

import { useCallback, useEffect, useState } from "react"

import { api } from "@/lib/api"
import { notifyApiFailure } from "@/lib/notify"

import type { AcademicYear, Grade, Section, Subject } from "./examination-types"

export function useAcademicScope() {
  const [years, setYears] = useState<AcademicYear[]>([])
  const [grades, setGrades] = useState<Grade[]>([])
  const [sections, setSections] = useState<Section[]>([])
  const [subjects, setSubjects] = useState<Subject[]>([])
  const [academicYearId, setAcademicYearId] = useState("")
  const [gradeId, setGradeId] = useState("")
  const [sectionId, setSectionId] = useState("")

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
        setAcademicYearId((current) => current || active.id)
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
    setSectionId("")
  }, [academicYearId, loadSections])

  useEffect(() => {
    setSectionId("")
  }, [gradeId])

  return {
    years,
    grades,
    sections,
    subjects,
    academicYearId,
    gradeId,
    sectionId,
    setAcademicYearId,
    setGradeId,
    setSectionId,
  }
}