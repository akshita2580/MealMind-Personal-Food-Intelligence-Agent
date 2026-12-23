import { cn } from '@/lib/utils'
import { Button, ButtonProps } from '@/components/ui/button'
import { LucideIcon } from 'lucide-react'

interface EmptyStateProps {
  icon?: LucideIcon
  title: string
  description?: string
  action?: {
    label: string
    onClick: () => void
    variant?: ButtonProps['variant']
  } | null
  secondaryAction?: {
    label: string
    onClick: () => void
  } | null
  className?: string
  illustration?: React.ReactNode
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
  secondaryAction,
  className,
  illustration
}: EmptyStateProps) {
  return (
    <div className={cn('flex flex-col items-center justify-center text-center py-12 px-4', className)}>
      {illustration ? (
        <div className="mb-6 text-muted-foreground/50">{illustration}</div>
      ) : Icon ? (
        <div className="mb-6 text-muted-foreground/30">
          <Icon className="h-16 w-16 mx-auto" aria-hidden="true" />
        </div>
      ) : null}
      <h3 className="text-lg font-semibold mb-2">{title}</h3>
      {description && (
        <p className="text-muted-foreground text-sm max-w-sm mb-6">{description}</p>
      )}
      {(action || secondaryAction) && (
        <div className="flex flex-col sm:flex-row gap-3 w-full max-w-sm">
          {action && (
            <Button
              onClick={action.onClick}
              variant={action.variant || 'default'}
              className="flex-1"
            >
              {action.label}
            </Button>
          )}
          {secondaryAction && (
            <Button
              onClick={secondaryAction.onClick}
              variant="outline"
              className="flex-1"
            >
              {secondaryAction.label}
            </Button>
          )}
        </div>
      )}
    </div>
  )
}

// Icon components for predefined empty states
import { Package, UtensilsCrossed, Lightbulb, BarChart3, ShoppingCart, Search, Shield, AlertCircle, Tag, Calendar, Clock } from 'lucide-react'

export const EmptyStates = {
  orders: {
    icon: Package,
    title: 'No orders yet',
    description: 'Connect your Swiggy account and sync your order history to see your past deliveries here.',
    action: { label: 'Sync Orders', onClick: () => {}, variant: 'default' as const },
  },
  restaurants: {
    icon: UtensilsCrossed,
    title: 'No restaurants found',
    description: 'Try adjusting your search or check if you have a delivery address set.',
  },
  menu: {
    icon: UtensilsCrossed,
    title: 'No menu available',
    description: 'This restaurant doesn\'t have a menu available through Swiggy right now.',
  },
  insights: {
    icon: Lightbulb,
    title: 'No insights available',
    description: 'Order more food to get personalized recommendations based on your preferences.',
  },
  analytics: {
    icon: BarChart3,
    title: 'No analytics data',
    description: 'Sync your Swiggy orders to see spending patterns and trends.',
    action: { label: 'Sync Now', onClick: () => {}, variant: 'default' as const },
  },
  cart: {
    icon: ShoppingCart,
    title: 'Your cart is empty',
    description: 'Add items from a restaurant menu to start your order.',
    action: { label: 'Browse Restaurants', onClick: () => {}, variant: 'default' as const },
  },
  search: {
    icon: Search,
    title: 'No results found',
    description: 'Try a different search term or check your spelling.',
  },
  auth: {
    icon: Shield,
    title: 'Please log in',
    description: 'Connect your Swiggy account to access this feature.',
    action: { label: 'Log In', onClick: () => {}, variant: 'default' as const },
  },
  error: {
    icon: AlertCircle,
    title: 'Something went wrong',
    description: 'We couldn\'t load this content. Please try again.',
    action: { label: 'Retry', onClick: () => {}, variant: 'default' as const },
    secondaryAction: { label: 'Go Home', onClick: () => {} },
  },
  category: {
    icon: Tag,
    title: 'No category data',
    description: 'Order more to see category preferences.',
  },
  time: {
    icon: Calendar,
    title: 'No time data',
    description: 'Order more to see your weekly patterns.',
  },
  schedule: {
    icon: Clock,
    title: 'No peak hours data',
    description: 'Order more to see your ordering patterns.',
  },
} as const