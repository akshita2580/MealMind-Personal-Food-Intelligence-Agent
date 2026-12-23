import { useState, useEffect, useMemo } from 'react'
import { TrendingUp, DollarSign, Package, RefreshCw, Download, AlertCircle, BarChart3, UtensilsCrossed, Calendar, Clock, Tag } from 'lucide-react'
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from '@/components/ui/card'
import { Button } from '@/components/ui/button'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select'
import { getAnalytics } from '@/services/api'
import {
  AreaChart,
  Area,
  BarChart,
  Bar,
  PieChart,
  Pie,
  Cell,
  XAxis,
  YAxis,
  CartesianGrid,
  Tooltip,
  ResponsiveContainer,
  Legend,
} from 'recharts'
import { PageSkeleton } from '@/components/ui/skeleton'
import { EmptyState } from '@/components/ui/empty-state'
import { formatCurrency, formatCurrencyCompact } from '@/lib/utils'

const COLORS = {
  primary: 'hsl(var(--primary))',
  secondary: 'hsl(var(--secondary))',
  accent: 'hsl(var(--accent))',
  muted: 'hsl(var(--muted))',
  destructive: 'hsl(var(--destructive))',
  veg: '#16a34a',
  nonveg: '#dc2626',
  chartColors: [
    'hsl(var(--primary))',
    'hsl(var(--accent))',
    'hsl(var(--destructive))',
    '#8b5cf6',
    '#06b6d4',
    '#f97316',
    '#ec4899',
    '#6366f1',
  ],
}

const TOOLTIP_STYLE = {
  backgroundColor: 'hsl(var(--card))',
  border: '1px solid hsl(var(--border))',
  borderRadius: '8px',
  boxShadow: '0 4px 12px rgba(0, 0, 0, 0.1)',
}

type TimeRange = '7d' | '30d' | '90d' | '1y' | 'all'

// Properly typed interfaces for analytics data
interface AnalyticsSummary {
  total_spent?: number
  total_orders?: number
  order_count?: number
  average_order_value?: number
  avg_order_value?: number
  total_savings?: number
  savings?: number
  first_order?: string
  last_order?: string
}

interface VegNonVegData {
  veg_orders?: number
  nonveg_orders?: number
}

interface RestaurantData {
  name: string
  order_count?: number
  count?: number
  total_spent?: number
  avg_order_value?: number
}

interface CuisineData {
  cuisine?: string
  name?: string
  order_count?: number
  orders?: number
  count?: number
  total_spent?: number
}

interface MonthlyTrendData {
  month?: string
  total_spent?: number
  total?: number
  order_count?: number
  orders?: number
  avg_order_value?: number
  avg_order?: number
}

interface PeakHourData {
  hour?: string
  order_count?: number
  orders?: number
}

interface DayDistributionData {
  day?: string
  order_count?: number
  orders?: number
}

interface CategoryData {
  category?: string
  name?: string
  order_count?: number
  orders?: number
  count?: number
  total_spent?: number
}

interface AnalyticsPeriod {
  start_date?: string
  end_date?: string
}

interface AnalyticsDateRange {
  start?: string
  end?: string
}

// Extended analytics type with optional properties
type ExtendedAnalytics = {
  summary?: AnalyticsSummary
  veg_vs_nonveg?: VegNonVegData
  top_restaurants?: RestaurantData[]
  cuisine_breakdown?: CuisineData[]
  top_cuisines?: CuisineData[]
  monthly_trends?: MonthlyTrendData[]
  monthly_spending?: MonthlyTrendData[]
  peak_hours?: PeakHourData[]
  day_distribution?: DayDistributionData[]
  category_breakdown?: CategoryData[]
  total_spent?: number
  order_count?: number
  avg_order_value?: number
  period?: AnalyticsPeriod
  date_range?: AnalyticsDateRange
}

// Chart data types
interface MonthlyChartItem {
  name: string
  spending: number
  orders: number
  avgOrder: number
}

interface CuisineChartItem {
  name: string
  value: number
  spending: number
  color: string
}

interface DayChartItem {
  day: string
  orders: number
}

interface HourChartItem {
  hour: string
  orders: number
}

interface CategoryChartItem {
  category: string
  orders: number
  spending: number
  color: string
}

export default function AnalyticsPage() {
  const [analytics, setAnalytics] = useState<ExtendedAnalytics | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [timeRange, setTimeRange] = useState<TimeRange>('30d')

  // Load analytics on mount
  useEffect(() => {
    void loadAnalytics()
  }, [])

  const loadAnalytics = async () => {
    try {
      setLoading(true)
      setError(null)
      const data = await getAnalytics()
      setAnalytics(data as ExtendedAnalytics)
    } catch (err) {
      console.error('Analytics error:', err)
      setError(err instanceof Error ? err.message : 'Failed to load analytics')
    } finally {
      setLoading(false)
    }
  }

  // Extract data with fallbacks (must be before early returns for hooks)
  const totalSpent = analytics?.summary?.total_spent ?? analytics?.total_spent ?? 0
  const orderCount = analytics?.summary?.total_orders ?? analytics?.summary?.order_count ?? analytics?.order_count ?? 0
  const avgOrderValue = analytics?.summary?.average_order_value ?? analytics?.summary?.avg_order_value ?? analytics?.avg_order_value ?? 0
  const savings = analytics?.summary?.total_savings ?? analytics?.summary?.savings ?? 0

  const dateRangeText = (() => {
    if (analytics?.period?.start_date && analytics?.period?.end_date) {
      return `${analytics.period.start_date} to ${analytics.period.end_date}`
    }
    if (analytics?.date_range?.start && analytics?.date_range?.end) {
      return `${analytics.date_range.start} to ${analytics.date_range.end}`
    }
    if (analytics?.summary?.first_order && analytics?.summary?.last_order) {
      return `${analytics.summary.first_order} to ${analytics.summary.last_order}`
    }
    return 'All time'
  })()

  const vegOrders = analytics?.veg_vs_nonveg?.veg_orders ?? 0
  const nonvegOrders = analytics?.veg_vs_nonveg?.nonveg_orders ?? 0
  const totalVegNonVeg = vegOrders + nonvegOrders
  const vegPercentage = totalVegNonVeg > 0 ? Math.round((vegOrders / totalVegNonVeg) * 100) : 0

  const topRestaurants = analytics?.top_restaurants || []

  // Transform monthly trends for chart
  const monthlyChartData = useMemo((): MonthlyChartItem[] => {
    const monthlyTrends = analytics?.monthly_trends || analytics?.monthly_spending || []
    if (!monthlyTrends.length) return []
    return monthlyTrends.map((month, idx) => ({
      name: month.month || `Month ${idx + 1}`,
      spending: month.total_spent ?? month.total ?? 0,
      orders: month.order_count ?? month.orders ?? 0,
      avgOrder: month.avg_order_value ?? month.avg_order ?? 0,
    }))
  }, [analytics?.monthly_trends, analytics?.monthly_spending])

  // Transform cuisine data for pie chart
  const cuisineChartData = useMemo((): CuisineChartItem[] => {
    const cuisines = analytics?.cuisine_breakdown || analytics?.top_cuisines || []
    if (!cuisines.length) return []
    return cuisines.slice(0, 6).map((cuisine, idx) => ({
      name: cuisine.cuisine || cuisine.name || 'Unknown',
      value: cuisine.order_count ?? cuisine.orders ?? cuisine.count ?? 0,
      spending: cuisine.total_spent ?? 0,
      color: COLORS.chartColors[idx % COLORS.chartColors.length],
    }))
  }, [analytics?.cuisine_breakdown, analytics?.top_cuisines])

  // Transform day distribution
  const dayChartData = useMemo((): DayChartItem[] => {
    const dayDistribution = analytics?.day_distribution || []
    const dayOrder = ['Monday', 'Tuesday', 'Wednesday', 'Thursday', 'Friday', 'Saturday', 'Sunday']
    if (!dayDistribution.length) return []
    return dayOrder.map(day => {
      const found = dayDistribution.find(d => d.day === day)
      return {
        day,
        orders: found?.order_count ?? found?.orders ?? 0,
      }
    })
  }, [analytics?.day_distribution])

  // Transform peak hours
  const hourChartData = useMemo((): HourChartItem[] => {
    const peakHours = analytics?.peak_hours || []
    if (!peakHours.length) return []
    return peakHours.slice(0, 12).map((item, idx) => ({
      hour: item.hour || `${idx}:00`,
      orders: item.order_count ?? item.orders ?? 0,
    }))
  }, [analytics?.peak_hours])

  // Transform category breakdown
  const categoryChartData = useMemo((): CategoryChartItem[] => {
    const categoryBreakdown = analytics?.category_breakdown || []
    if (!categoryBreakdown.length) return []
    return categoryBreakdown.slice(0, 8).map((cat, idx) => ({
      category: cat.category || cat.name || 'Unknown',
      orders: cat.order_count ?? cat.orders ?? cat.count ?? 0,
      spending: cat.total_spent ?? 0,
      color: COLORS.chartColors[idx % COLORS.chartColors.length],
    }))
  }, [analytics?.category_breakdown])

  // Tooltip formatters - using any to avoid complex Recharts type issues
  const tooltipFormatter = (value: any, name: any) => {
    if (value === undefined) return [0, name]
    if (name === 'spending') return [formatCurrency(Number(value)), 'Spending']
    if (name === 'orders') return [value, 'Orders']
    return [value, name]
  }

  const pieTooltipFormatter = (value: any) => [value ?? 0, 'Orders']

  // Early returns AFTER all hooks
  if (loading) {
    return <PageSkeleton stats={3} charts={3} tables={1} />
  }

  if (error) {
    return (
      <div className="flex items-center justify-center min-h-[400px]">
        <EmptyState
          icon={undefined}
          title="Failed to load analytics"
          description={error}
          action={{ label: 'Try Again', onClick: () => void loadAnalytics() }}
          illustration={<AlertCircle className="h-16 w-16 mx-auto text-destructive/50" />}
        />
      </div>
    )
  }

  if (!analytics) return null

  return (
    <div className="space-y-6 animate-fade-in">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end sm:justify-between gap-4">
        <div>
          <h1 className="text-3xl font-bold">Analytics</h1>
          <p className="text-muted-foreground mt-1">
            Track your spending patterns and order trends
          </p>
          <p className="text-sm text-muted-foreground mt-1">{dateRangeText}</p>
        </div>
        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Select value={timeRange} onValueChange={(value) => setTimeRange(value as TimeRange)}>
            <SelectTrigger className="w-[180px]">
              <SelectValue placeholder="Time range" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="7d">Last 7 days</SelectItem>
              <SelectItem value="30d">Last 30 days</SelectItem>
              <SelectItem value="90d">Last 90 days</SelectItem>
              <SelectItem value="1y">Last year</SelectItem>
              <SelectItem value="all">All time</SelectItem>
            </SelectContent>
          </Select>
          <Button variant="outline" onClick={() => void loadAnalytics()} disabled={loading} className="gap-2">
            <RefreshCw className={`h-4 w-4 ${loading ? 'animate-spin' : ''}`} />
            Refresh
          </Button>
          <Button variant="outline" className="gap-2" onClick={() => {}}>
            <Download className="h-4 w-4" />
            Export
          </Button>
        </div>
      </div>

      {/* Key Metrics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Spent</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{formatCurrency(totalSpent)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Across {orderCount} orders
            </p>
            {savings > 0 && (
              <p className="text-xs text-green-600 mt-1 flex items-center gap-1">
                <TrendingUp className="h-3 w-3" />
                ₹{savings.toLocaleString()} saved
              </p>
            )}
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Orders</CardTitle>
            <Package className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{orderCount}</div>
            <p className="text-xs text-muted-foreground mt-1">
              {orderCount > 0 ? `${(totalSpent / orderCount).toFixed(0)} avg/order` : 'No orders yet'}
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Avg Order Value</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">{formatCurrency(avgOrderValue)}</div>
            <p className="text-xs text-muted-foreground mt-1">
              Per order
            </p>
          </CardContent>
        </Card>

        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Diet Split</CardTitle>
            <TrendingUp className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-3xl font-bold">
              {vegPercentage}% Veg
            </div>
            <div className="flex items-center gap-4 mt-2 text-xs">
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS.veg }} />
                Veg: {vegOrders}
              </span>
              <span className="flex items-center gap-1">
                <span className="w-2 h-2 rounded-full" style={{ backgroundColor: COLORS.nonveg }} />
                Non-Veg: {nonvegOrders}
              </span>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 1: Monthly Spending & Cuisine Distribution */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Monthly Spending Trend */}
        <Card>
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>Monthly Spending Trend</CardTitle>
                <CardDescription>Your spending over time</CardDescription>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            {monthlyChartData.length === 0 ? (
              <EmptyState
                icon={undefined}
                title="No spending data"
                description="Sync your orders to see monthly trends"
                illustration={<BarChart3 className="h-16 w-16 mx-auto text-muted-foreground/30" />}
              />
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={monthlyChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <defs>
                      <linearGradient id="spendingGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={COLORS.primary} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={COLORS.primary} stopOpacity={0} />
                      </linearGradient>
                      <linearGradient id="ordersGradient" x1="0" y1="0" x2="0" y2="1">
                        <stop offset="5%" stopColor={COLORS.accent} stopOpacity={0.3} />
                        <stop offset="95%" stopColor={COLORS.accent} stopOpacity={0} />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="name"
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={{ stroke: 'hsl(var(--border))' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                      tickFormatter={(value) => formatCurrencyCompact(value as number)}
                    />
                    <Tooltip
                      contentStyle={TOOLTIP_STYLE}
                      formatter={tooltipFormatter}
                      labelFormatter={(name) => name}
                    />
                    <Legend />
                    <Area
                      type="monotone"
                      dataKey="spending"
                      name="Spending"
                      stroke={COLORS.primary}
                      fillOpacity={1}
                      fill="url(#spendingGradient)"
                      strokeWidth={2}
                    />
                    <Area
                      type="monotone"
                      dataKey="orders"
                      name="Orders"
                      stroke={COLORS.accent}
                      fillOpacity={1}
                      fill="url(#ordersGradient)"
                      strokeWidth={2}
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Cuisine Distribution */}
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              <span className="relative">
                <span className="absolute -top-1 -left-1 h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.veg }} />
                <span className="absolute -top-1 right-2 h-2 w-2 rounded-full" style={{ backgroundColor: COLORS.nonveg }} />
              </span>
              Top Cuisines
            </CardTitle>
            <CardDescription>Your favorite cuisines by order count</CardDescription>
          </CardHeader>
          <CardContent>
            {cuisineChartData.length === 0 ? (
              <EmptyState
                icon={undefined}
                title="No cuisine data"
                description="Order from different restaurants to see cuisine preferences"
                illustration={<Package className="h-16 w-16 mx-auto text-muted-foreground/30" />}
              />
            ) : (
              <div className="h-[300px] flex flex-col">
                <div className="flex-1">
                  <ResponsiveContainer width="100%" height="100%">
                    <PieChart>
                      <Pie
                        data={cuisineChartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={60}
                        outerRadius={100}
                        paddingAngle={2}
                        dataKey="value"
                        nameKey="name"
                        label={({ name, percent }) => `${name} ${(percent ? percent * 100 : 0).toFixed(0)}%`}
                        labelLine={false}
                      >
                        {cuisineChartData.map((entry, index) => (
                          <Cell key={`cell-${index}`} fill={entry.color} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={TOOLTIP_STYLE}
                        formatter={pieTooltipFormatter}
                      />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                {/* Legend */}
                <div className="mt-4 flex flex-wrap gap-2 justify-center">
                  {cuisineChartData.map((entry, index) => (
                    <span
                      key={index}
                      className="flex items-center gap-1 text-xs text-muted-foreground"
                    >
                      <span className="w-3 h-3 rounded" style={{ backgroundColor: entry.color }} />
                      {entry.name} ({entry.value})
                    </span>
                  ))}
                </div>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 2: Day Distribution & Peak Hours */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Day Distribution */}
        <Card>
          <CardHeader>
            <CardTitle>Orders by Day</CardTitle>
            <CardDescription>Which days you order the most</CardDescription>
          </CardHeader>
          <CardContent>
            {dayChartData.length === 0 ? (
              <EmptyState
                icon={undefined}
                title="No day distribution data"
                description="Order more to see your weekly patterns"
                illustration={<Calendar className="h-16 w-16 mx-auto text-muted-foreground/30" />}
              />
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={dayChartData} margin={{ top: 10, right: 20, left: 0, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" vertical={false} />
                    <XAxis
                      dataKey="day"
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={{ stroke: 'hsl(var(--border))' }}
                      tickLine={false}
                    />
                    <YAxis
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar
                      dataKey="orders"
                      fill={COLORS.primary}
                      radius={[4, 4, 0, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>

        {/* Peak Hours */}
        <Card>
          <CardHeader>
            <CardTitle>Peak Ordering Hours</CardTitle>
            <CardDescription>When you order the most</CardDescription>
          </CardHeader>
          <CardContent>
            {hourChartData.length === 0 ? (
              <EmptyState
                icon={undefined}
                title="No peak hours data"
                description="Order more to see your ordering patterns"
                illustration={<Clock className="h-16 w-16 mx-auto text-muted-foreground/30" />}
              />
            ) : (
              <div className="h-[300px]">
                <ResponsiveContainer width="100%" height="100%">
                  <BarChart data={hourChartData} layout="vertical" margin={{ top: 10, right: 0, left: 20, bottom: 0 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border))" horizontal={false} />
                    <XAxis
                      type="number"
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={false}
                      tickLine={false}
                    />
                    <YAxis
                      dataKey="hour"
                      type="category"
                      tick={{ fontSize: 12, fill: 'hsl(var(--muted-foreground))' }}
                      axisLine={{ stroke: 'hsl(var(--border))' }}
                      tickLine={false}
                      width={60}
                    />
                    <Tooltip contentStyle={TOOLTIP_STYLE} />
                    <Bar
                      dataKey="orders"
                      fill={COLORS.accent}
                      radius={[0, 4, 4, 0]}
                    />
                  </BarChart>
                </ResponsiveContainer>
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Charts Row 3: Top Restaurants & Category Breakdown */}
      <div className="grid gap-4 lg:grid-cols-2">
        {/* Top Restaurants */}
        <Card>
          <CardHeader>
            <CardTitle>Top Restaurants</CardTitle>
            <CardDescription>Your most frequently ordered restaurants</CardDescription>
          </CardHeader>
          <CardContent>
            {topRestaurants.length === 0 ? (
              <EmptyState
                icon={undefined}
                title="No restaurant data"
                description="Sync your orders to see favorite restaurants"
                illustration={<UtensilsCrossed className="h-16 w-16 mx-auto text-muted-foreground/30" />}
              />
            ) : (
              <div className="space-y-3">
                {topRestaurants.slice(0, 8).map((restaurant, idx) => {
                  const count = restaurant.order_count ?? restaurant.count ?? 0
                  const total = restaurant.total_spent ?? 0
                  return (
                    <div
                      key={idx}
                      className="flex items-center justify-between py-2 border-b last:border-0 hover:bg-accent/50 rounded-lg px-2 transition-colors"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="w-8 h-8 rounded-full bg-primary/10 flex items-center justify-center font-semibold text-sm text-primary flex-shrink-0">
                          {idx + 1}
                        </div>
                        <div className="min-w-0">
                          <p className="font-medium truncate">{restaurant.name}</p>
                          <p className="text-sm text-muted-foreground">
                            {count} order{count !== 1 ? 's' : ''}
                          </p>
                        </div>
                      </div>
                      <div className="text-right flex-shrink-0 ml-4">
                        <p className="font-semibold">{formatCurrency(total)}</p>
                        {restaurant.avg_order_value && (
                          <p className="text-xs text-muted-foreground">
                            Avg: {formatCurrency(restaurant.avg_order_value)}
                          </p>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Category Breakdown */}
        <Card>
          <CardHeader>
            <CardTitle>Category Breakdown</CardTitle>
            <CardDescription>Spending by food category</CardDescription>
          </CardHeader>
          <CardContent>
            {categoryChartData.length === 0 ? (
              <EmptyState
                icon={undefined}
                title="No category data"
                description="Order more to see category preferences"
                illustration={<Tag className="h-16 w-16 mx-auto text-muted-foreground/30" />}
              />
            ) : (
              <div className="space-y-3">
                {categoryChartData.map((cat, idx) => {
                  const maxOrders = categoryChartData[0]?.orders || 1
                  const percentage = (cat.orders / maxOrders) * 100
                  return (
                    <div key={idx} className="space-y-1">
                      <div className="flex items-center justify-between text-sm">
                        <span className="font-medium truncate pr-2">{cat.category}</span>
                        <span className="text-muted-foreground flex-shrink-0">
                          {cat.orders} orders · {formatCurrency(cat.spending)}
                        </span>
                      </div>
                      <div className="h-2 bg-secondary rounded-full overflow-hidden">
                        <div
                          className="h-full rounded-full transition-all duration-500"
                          style={{ width: `${percentage}%`, backgroundColor: cat.color }}
                        ></div>
                      </div>
                    </div>
                  )
                })}
              </div>
            )}
          </CardContent>
        </Card>
      </div>

      {/* Veg vs Non-Veg Visual */}
      {totalVegNonVeg > 0 && (
        <Card>
          <CardHeader>
            <CardTitle className="flex items-center gap-2">
              Dietary Preference
            </CardTitle>
            <CardDescription>Veg vs Non-Veg order split</CardDescription>
          </CardHeader>
          <CardContent>
            <div className="grid gap-4 md:grid-cols-3">
              <div className="md:col-span-2">
                <div className="h-24 relative">
                  <div className="absolute inset-0 flex items-center">
                    <div className="h-2 rounded-full overflow-hidden w-full" style={{ backgroundColor: COLORS.muted }}>
                      <div
                        className="h-full rounded-full transition-all duration-500"
                        style={{
                          width: `${vegPercentage}%`,
                          backgroundColor: COLORS.veg,
                        }}
                      />
                    </div>
                  </div>
                  <div className="absolute top-1/2 left-0 right-0 flex justify-between px-4 -translate-y-1/2 pointer-events-none">
                    <div className="text-center">
                      <p className="text-2xl font-bold text-green-600">{vegPercentage}%</p>
                      <p className="text-xs text-muted-foreground">Vegetarian</p>
                    </div>
                    <div className="text-center">
                      <p className="text-2xl font-bold text-red-600">{100 - vegPercentage}%</p>
                      <p className="text-xs text-muted-foreground">Non-Vegetarian</p>
                    </div>
                  </div>
                </div>
              </div>
              <div className="space-y-4">
                <div className="flex items-center justify-between p-4 bg-green-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-green-100 flex items-center justify-center">
                      <span className="text-green-600 font-bold">V</span>
                    </div>
                    <div>
                      <p className="font-medium">Vegetarian</p>
                      <p className="text-sm text-muted-foreground">{vegOrders} orders</p>
                    </div>
                  </div>
                  <p className="text-xl font-bold text-green-600">{vegPercentage}%</p>
                </div>
                <div className="flex items-center justify-between p-4 bg-red-50 rounded-lg">
                  <div className="flex items-center gap-3">
                    <div className="w-10 h-10 rounded-full bg-red-100 flex items-center justify-center">
                      <span className="text-red-600 font-bold">NV</span>
                    </div>
                    <div>
                      <p className="font-medium">Non-Vegetarian</p>
                      <p className="text-sm text-muted-foreground">{nonvegOrders} orders</p>
                    </div>
                  </div>
                  <p className="text-xl font-bold text-red-600">{100 - vegPercentage}%</p>
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  )
}