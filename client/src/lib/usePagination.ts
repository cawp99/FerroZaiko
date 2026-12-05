import { useEffect, useState } from 'react'

export function usePagination<T>(items: T[], pageSize: number, resetKey: string) {
  const [page, setPage] = useState(1)

  // Vuelve a la primera página cuando cambian los filtros.
  useEffect(() => {
    // oxlint-disable-next-line react/set-state-in-effect
    setPage(1)
  }, [resetKey])

  const totalPages = Math.max(1, Math.ceil(items.length / pageSize))
  const safePage = Math.min(page, totalPages)
  const start = (safePage - 1) * pageSize
  const pageItems = items.slice(start, start + pageSize)

  return {
    page: safePage,
    setPage,
    pageItems,
    totalPages,
    pageSize,
    total: items.length,
  }
}
