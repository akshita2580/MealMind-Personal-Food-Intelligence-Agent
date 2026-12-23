import { Link, useNavigate, useLocation } from 'react-router-dom'
import { Home, UtensilsCrossed, ShoppingCart, Calendar, LineChart, Lightbulb, Package, LogOut, Menu, X, Shield, LucideIcon } from 'lucide-react'
import { logout } from '@/services/api'
import { useAuth } from '@/hooks/useAuth'
import { DarkModeToggle } from '@/components/ui/dark-mode-toggle'
import { useState, useEffect } from 'react'

export default function Navbar() {
  const navigate = useNavigate()
  const location = useLocation()
  const { loading: authLoading } = useAuth()
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false)
  const [scrolled, setScrolled] = useState(false)

  useEffect(() => {
    const handleScroll = () => setScrolled(window.scrollY > 8)
    window.addEventListener('scroll', handleScroll)
    return () => window.removeEventListener('scroll', handleScroll)
  }, [])

  const handleLogout = () => {
    logout()
      .catch((err) => console.error('Logout error:', err))
      .finally(() => {
        navigate('/login')
        setMobileMenuOpen(false)
      })
  }

  const navItems = [
    { path: '/dashboard', icon: Home, label: 'Dashboard' },
    { path: '/orders', icon: Package, label: 'Orders' },
    { path: '/food', icon: UtensilsCrossed, label: 'Food' },
    { path: '/instamart', icon: ShoppingCart, label: 'Instamart' },
    { path: '/dineout', icon: Calendar, label: 'Dineout' },
    { path: '/insights', icon: Lightbulb, label: 'Insights' },
    { path: '/analytics', icon: LineChart, label: 'Analytics' },
    { path: '/swiggy-integration', icon: Shield, label: 'Integration' },
  ] as const

  const NavLink = ({ path, icon: Icon, label }: { path: string; icon: LucideIcon; label: string }) => (
    <Link
      to={path}
      className={`flex items-center space-x-2 text-sm font-medium transition-colors ${
        location.pathname === path
          ? 'text-primary bg-primary/10'
          : 'text-muted-foreground hover:text-foreground hover:bg-accent/10'
      } px-3 py-2 rounded-lg`}
      onClick={() => setMobileMenuOpen(false)}
    >
      <Icon className="h-5 w-5 flex-shrink-0" aria-hidden="true" />
      <span>{label}</span>
    </Link>
  )

  if (authLoading) {
    return (
      <nav className="border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60" aria-label="Loading">
        <div className="container flex h-16 items-center px-4">
          <div className="flex items-center space-x-2 font-bold text-xl">
            <UtensilsCrossed className="h-6 w-6 text-primary animate-pulse" />
            <span>MealMind</span>
          </div>
          <div className="ml-auto flex items-center space-x-4">
            <div className="h-8 w-24 animate-pulse bg-muted rounded" />
            <div className="h-8 w-24 animate-pulse bg-muted rounded" />
          </div>
        </div>
      </nav>
    )
  }

  return (
    <header className={`sticky top-0 z-40 transition-all duration-200 ${
      scrolled ? 'shadow-md bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/80' : 'border-b bg-background/95 backdrop-blur supports-[backdrop-filter]:bg-background/60'
    }`}>
      <nav className="container" aria-label="Main navigation">
        <div className="flex h-16 items-center px-4">
          {/* Logo */}
          <Link to="/dashboard" className="flex items-center space-x-2 font-bold text-xl focus-visible-ring rounded-lg px-2 py-1 -ml-2" aria-label="MealMind Home">
            <UtensilsCrossed className="h-6 w-6 text-primary" aria-hidden="true" />
            <span>MealMind</span>
          </Link>

          {/* Desktop Navigation */}
          <div className="hidden md:ml-auto md:flex md:items-center md:space-x-1">
            {navItems.map((item) => (
              <NavLink key={item.path} {...item} />
            ))}
            <div className="hidden md:flex md:items-center md:ml-4">
              <DarkModeToggle />
            </div>
            <button
              onClick={handleLogout}
              className="hidden md:flex md:items-center md:space-x-2 md:text-sm md:font-medium md:text-destructive md:hover:text-destructive/80 md:transition-colors md:ml-2 md:px-3 md:py-2 md:rounded-lg md:hover:bg-destructive/10 md:focus-visible-ring"
              aria-label="Log out"
            >
              <LogOut className="h-4 w-4" aria-hidden="true" />
              <span>Logout</span>
            </button>
          </div>

          {/* Mobile Menu Button */}
          <div className="ml-auto flex md:hidden items-center space-x-2">
            <DarkModeToggle />
            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-accent/10 transition-colors focus-visible-ring"
              aria-expanded={mobileMenuOpen}
              aria-controls="mobile-menu"
              aria-label={mobileMenuOpen ? 'Close menu' : 'Open menu'}
            >
              {mobileMenuOpen ? <X className="h-6 w-6" /> : <Menu className="h-6 w-6" />}
            </button>
          </div>
        </div>

        {/* Mobile Menu */}
        <div
          id="mobile-menu"
          className={`md:hidden overflow-hidden transition-all duration-200 ease-in-out ${
            mobileMenuOpen ? 'max-h-96 opacity-100 pb-4' : 'max-h-0 opacity-0'
          }`}
          role="navigation"
          aria-label="Mobile navigation"
        >
          <div className="px-4 space-y-1">
            {navItems.map((item) => (
              <NavLink key={item.path} {...item} />
            ))}
            <div className="pt-2 border-t">
              <button
                onClick={handleLogout}
                className="flex w-full items-center space-x-2 px-3 py-2 text-sm font-medium text-destructive hover:text-destructive/80 hover:bg-destructive/10 rounded-lg transition-colors focus-visible-ring"
                aria-label="Log out"
              >
                <LogOut className="h-5 w-5" aria-hidden="true" />
                <span>Logout</span>
              </button>
            </div>
          </div>
        </div>
      </nav>
    </header>
  )
}