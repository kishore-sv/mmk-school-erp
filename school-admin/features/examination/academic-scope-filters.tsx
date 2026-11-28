"use client"

import { useMemo } from "react"

import { Label } from "@/components/ui/label"
import { academicYearSelectLabel } from "@/lib/academic-year-select-label"
import { sectionSelectLabel } from "@/lib/section-select-label"

import type { AcademicYear, Grade, Section } from "./examination-types"

type Props = {
  years: AcademicYear[]
  grades: Grade[]
  sections: Section[]
  academicYearId: string
  gradeId: string
  sectionId: string
  onAcademicYearChange: (value: string) => void
  onGradeChange: (value: string) => void
  onSectionChange: (value: string) => void
}

export function AcademicScopeFilters({
  years,
  grades,
  sections,
  academicYearId,
  gradeId,
  sectionId,
  onAcademicYearChange,
  onGradeChange,
  onSectionChange,
}: Props) {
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

  return (
    <div className="grid gap-4 sm:grid-cols-3">
      <div className="space-y-2">
        <Label htmlFor="exam-year">Academic year</Label>
        <select
          id="exam-year"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
          value={academicYearId}
          onChange={(event) => onAcademicYearChange(event.target.value)}
        >
          <option value="">Choose academic year</option>
          {years.map((year) => (
            <option key={year.id} value={year.id}>
              {academicYearSelectLabel(year)}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="exam-grade">Class</Label>
        <select
          id="exam-grade"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
          value={gradeId}
          onChange={(event) => onGradeChange(event.target.value)}
          disabled={!academicYearId}
        >
          <option value="">Choose class</option>
          {grades.map((grade) => (
            <option key={grade.id} value={grade.id}>
              {grade.name}
            </option>
          ))}
        </select>
      </div>
      <div className="space-y-2">
        <Label htmlFor="exam-section">Section</Label>
        <select
          id="exam-section"
          className="border-input bg-background h-9 w-full rounded-md border px-3 text-sm"
          value={sectionId}
          onChange={(event) => onSectionChange(event.target.value)}
          disabled={!academicYearId || !gradeId}
        >
          <option value="">Choose section</option>
          {filteredSections.map((section) => (
            <option key={section.id} value={section.id}>
              {sectionSelectLabel(section, grades)}
            </option>
          ))}
        </select>
      </div>
    </div>
  )
}