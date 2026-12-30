function range(start: number, end: number) {
  return Array.from({ length: end - start + 1 }, (_, index) => start + index)
}

/** Page numbers and ellipsis slots for shadcn-style pagination. */
export function getPaginationRange(
  currentPage: number,
  totalPages: number,
  siblings = 1,
): Array<number | "ellipsis"> {
  if (totalPages <= 0) {
    return []
  }
  if (totalPages === 1) {
    return [1]
  }

  const totalPageNumbers = siblings * 2 + 5

  if (totalPageNumbers >= totalPages) {
    return range(1, totalPages)
  }

  const leftSiblingIndex = Math.max(currentPage - siblings, 1)
  const rightSiblingIndex = Math.min(currentPage + siblings, totalPages)

  const showLeftEllipsis = leftSiblingIndex > 2
  const showRightEllipsis = rightSiblingIndex < totalPages - 1

  if (!showLeftEllipsis && showRightEllipsis) {
    const leftRange = range(1, 3 + siblings * 2)
    return [...leftRange, "ellipsis", totalPages]
  }

  if (showLeftEllipsis && !showRightEllipsis) {
    const rightRange = range(totalPages - (3 + siblings * 2) + 1, totalPages)
    return [1, "ellipsis", ...rightRange]
  }

  if (showLeftEllipsis && showRightEllipsis) {
    return [1, "ellipsis", ...range(leftSiblingIndex, rightSiblingIndex), "ellipsis", totalPages]
  }

  return range(1, totalPages)
}