import { cn } from '@/lib/utils'
import React from 'react'

interface SkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  variant?: 'text' | 'circular' | 'rectangular'
  width?: string | number
  height?: string | number
}

export function Skeleton({ className, variant = 'text', width, height, ...props }: SkeletonProps) {
  const baseStyles = 'animate-pulse bg-muted rounded'
  const variantStyles = {
    text: 'h-4',
    circular: 'rounded-full',
    rectangular: 'rounded-lg',
  }

  return (
    <div
      className={cn(baseStyles, variantStyles[variant], className)}
      style={{ width, height, ...props.style } as React.CSSProperties}
      {...props}
    />
  )
}

interface CardSkeletonProps extends React.HTMLAttributes<HTMLDivElement> {
  titleLines?: number
  contentLines?: number
}

export function CardSkeleton({ className, contentLines = 3, ...props }: CardSkeletonProps) {
  return (
    <div className={cn('space-y-4 p-6', className)} {...props}>
      <div className="space-y-2">
        <Skeleton className="h-6 w-3/4" />
        <Skeleton className="h-4 w-1/2" />
      </div>
      <div className="space-y-3">
        {Array.from({ length: contentLines }).map((_, i) => (
          <Skeleton key={i} className="h-4 w-full" />
        ))}
      </div>
    </div>
  )
}

interface StatCardSkeletonProps extends React.HTMLAttributes<HTMLDivElement> {}

export function StatCardSkeleton({ className, ...props }: StatCardSkeletonProps) {
  return (
    <div className={cn('p-6 space-y-3', className)} {...props}>
      <div className="flex items-center justify-between">
        <Skeleton className="h-4 w-1/3" />
        <Skeleton variant="circular" className="h-8 w-8" />
      </div>
      <Skeleton className="h-10 w-1/2" />
      <Skeleton className="h-3 w-1/4" />
    </div>
  )
}

interface TableSkeletonProps {
  rows?: number
  columns?: number
  className?: string
}

export function TableSkeleton({ rows = 5, columns = 4, className, ...props }: TableSkeletonProps) {
  return (
    <div className={cn('overflow-x-auto', className)} {...props}>
      <table className="w-full">
        <thead>
          <tr>
            {Array.from({ length: columns }).map((_, i) => (
              <th key={i} className="px-4 py-3 text-left">
                <Skeleton className="h-4 w-3/4" />
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {Array.from({ length: rows }).map((_, rowIndex) => (
            <tr key={rowIndex}>
              {Array.from({ length: columns }).map((_, colIndex) => (
                <td key={colIndex} className="px-4 py-3">
                  <Skeleton className="h-4 w-full" />
                </td>
              ))}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}

interface ListSkeletonProps {
  items?: number
  showAvatar?: boolean
  showIcon?: boolean
  className?: string
}

export function ListSkeleton({ items = 5, showAvatar = true, showIcon = false, className, ...props }: ListSkeletonProps) {
  return (
    <div className={cn('space-y-4', className)} {...props}>
      {Array.from({ length: items }).map((_, i) => (
        <div key={i} className="flex items-center gap-4">
          {showAvatar && <Skeleton variant="circular" className="h-10 w-10 flex-shrink-0" />}
          {showIcon && <Skeleton variant="circular" className="h-8 w-8 flex-shrink-0" />}
          <div className="flex-1 space-y-2 min-w-0">
            <Skeleton className="h-5 w-3/4" />
            <Skeleton className="h-3 w-1/2" />
          </div>
          <Skeleton className="h-6 w-20 flex-shrink-0" />
        </div>
      ))}
    </div>
  )
}

interface ChartSkeletonProps {
  height?: number
  className?: string
}

export function ChartSkeleton({ height = 300, className, ...props }: ChartSkeletonProps) {
  return (
    <div className={cn('animate-pulse', className)} style={{ height }} {...props}>
      <div className="h-full w-full bg-gradient-to-b from-muted/50 to-transparent rounded-lg" />
    </div>
  )
}

interface PageSkeletonProps {
  title?: boolean
  stats?: number
  charts?: number
  tables?: number
  className?: string
}

export function PageSkeleton({ title = true, stats = 3, charts = 2, tables = 1, className, ...props }: PageSkeletonProps) {
  return (
    <div className={cn('space-y-6 animate-fade-in', className)} {...props}>
      {title && (
        <div className="space-y-2">
          <Skeleton className="h-8 w-1/4" />
          <Skeleton className="h-5 w-1/2" />
        </div>
      )}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
        {Array.from({ length: stats }).map((_, i) => (
          <StatCardSkeleton key={i} />
        ))}
      </div>
      {Array.from({ length: charts }).map((_, i) => (
        <div key={i} className="space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-8 w-24" />
          </div>
          <ChartSkeleton height={300} />
        </div>
      ))}
      {Array.from({ length: tables }).map((_, i) => (
        <div key={i} className="space-y-4">
          <div className="flex items-center justify-between">
            <Skeleton className="h-6 w-1/3" />
            <Skeleton className="h-8 w-24" />
          </div>
          <TableSkeleton rows={5} columns={4} />
        </div>
      ))}
    </div>
  )
}