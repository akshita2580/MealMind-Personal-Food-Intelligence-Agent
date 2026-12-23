import { useRef, useEffect, useState, useCallback, useMemo } from 'react'

// Simple virtualized grid for card layouts
type ResponsiveColumns = number | { base?: number; sm?: number; md?: number; lg?: number; xl?: number }

interface VirtualizedGridProps<T> {
  items: T[]
  columns: ResponsiveColumns
  itemHeight: number
  containerHeight: number
  renderItem: (item: T, index: number) => React.ReactNode
  gap?: number
  className?: string
  itemKey?: (item: T, index: number) => string
}

function getColumns(columns: ResponsiveColumns, width: number): number {
  if (typeof columns === 'number') return columns
  // Default breakpoints
  if (width >= 1280 && columns.xl) return columns.xl
  if (width >= 1024 && columns.lg) return columns.lg
  if (width >= 768 && columns.md) return columns.md
  if (width >= 640 && columns.sm) return columns.sm
  return columns.base || 1
}

interface HasId {
  id: string | number
}

function getKey<T>(item: T, index: number, itemKey?: (item: T, index: number) => string): string {
  if (itemKey) return itemKey(item, index)
  if (typeof item === 'object' && item !== null && 'id' in item) {
    return String((item as HasId).id)
  }
  return String(index)
}

export function VirtualizedGrid<T>({
  items,
  columns,
  itemHeight,
  containerHeight,
  renderItem,
  gap = 16,
  className,
  itemKey,
}: VirtualizedGridProps<T>) {
  const [scrollTop, setScrollTop] = useState(0)
  const [containerWidth, setContainerWidth] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  // Update container width on resize
  useEffect(() => {
    const updateWidth = () => {
      if (containerRef.current) {
        setContainerWidth(containerRef.current.clientWidth)
      }
    }
    updateWidth()
    window.addEventListener('resize', updateWidth)
    return () => window.removeEventListener('resize', updateWidth)
  }, [])

  const numColumns = getColumns(columns, containerWidth || 1024)

  const rows = Math.ceil(items.length / numColumns)
  const visibleRange = useMemo(() => {
    const startRow = Math.max(0, Math.floor(scrollTop / itemHeight) - 1)
    const endRow = Math.min(
      rows - 1,
      Math.ceil((scrollTop + containerHeight) / itemHeight) + 1
    )
    return { startRow, endRow }
  }, [scrollTop, itemHeight, containerHeight, rows])

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop)
  }, [])

  const totalHeight = rows * (itemHeight + gap)
  const startIndex = visibleRange.startRow * numColumns
  const endIndex = Math.min(items.length, (visibleRange.endRow + 1) * numColumns)

  return (
    <div
      ref={containerRef}
      className={'relative overflow-auto ' + (className || '')}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        <div
          style={{
            transform: `translateY(${visibleRange.startRow * (itemHeight + gap)}px)`,
            willChange: 'transform',
            display: 'grid',
            gridTemplateColumns: `repeat(${numColumns}, 1fr)`,
            gap,
            padding: gap,
          }}
        >
          {items.slice(startIndex, endIndex).map((item, idx) => (
            <div
              key={getKey(item, startIndex + idx, itemKey)}
              style={{ height: itemHeight }}
            >
              {renderItem(item, startIndex + idx)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}