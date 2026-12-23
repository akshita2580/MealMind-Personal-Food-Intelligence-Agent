import { useRef, useState, useCallback, useMemo } from 'react'
import { cn } from '@/lib/utils'

interface HasId {
  id: string | number
}

interface VirtualizedListProps<T> {
  items: T[]
  itemHeight: number
  containerHeight: number
  renderItem: (item: T, index: number) => React.ReactNode
  overscan?: number
  className?: string
  itemKey?: (item: T, index: number) => string
}

export function VirtualizedList<T>({
  items,
  itemHeight,
  containerHeight,
  renderItem,
  overscan = 5,
  className,
  itemKey,
}: VirtualizedListProps<T>) {
  const [scrollTop, setScrollTop] = useState(0)
  const containerRef = useRef<HTMLDivElement>(null)

  const getKey = useCallback((item: T, index: number) => {
    if (itemKey) return itemKey(item, index)
    if (typeof item === 'object' && item !== null && 'id' in item) {
      return String((item as HasId).id)
    }
    return String(index)
  }, [itemKey])

  const visibleRange = useMemo(() => {
    const start = Math.max(0, Math.floor(scrollTop / itemHeight) - overscan)
    const end = Math.min(
      items.length - 1,
      Math.ceil((scrollTop + containerHeight) / itemHeight) + overscan
    )
    return { start, end }
  }, [scrollTop, itemHeight, containerHeight, items.length, overscan])

  const handleScroll = useCallback((e: React.UIEvent<HTMLDivElement>) => {
    setScrollTop(e.currentTarget.scrollTop)
  }, [])

  const totalHeight = items.length * itemHeight
  const offsetY = visibleRange.start * itemHeight

  return (
    <div
      ref={containerRef}
      className={cn('relative overflow-auto', className)}
      style={{ height: containerHeight }}
      onScroll={handleScroll}
    >
      <div style={{ height: totalHeight, position: 'relative' }}>
        <div
          style={{
            transform: `translateY(${offsetY}px)`,
            willChange: 'transform',
          }}
        >
          {items.slice(visibleRange.start, visibleRange.end + 1).map((item, idx) => (
            <div
              key={getKey(item, visibleRange.start + idx)}
              style={{
                height: itemHeight,
                width: '100%',
              }}
            >
              {renderItem(item, visibleRange.start + idx)}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}