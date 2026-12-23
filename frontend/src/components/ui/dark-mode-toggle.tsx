"use client"

import { Moon, Sun, Monitor } from 'lucide-react'
import { Button } from '@/components/ui/button'
import { useTheme } from '@/hooks/useTheme'

export function DarkModeToggle() {
  const { theme, resolvedTheme, cycleTheme, mounted } = useTheme()

  if (!mounted) return null

  return (
    <Button
      variant="outline"
      size="icon"
      onClick={cycleTheme}
      aria-label={`Current theme: ${theme}. Click to cycle.`}
      title={`Theme: ${theme} (${resolvedTheme}). Click to change.`}
      className="relative"
    >
      <span className="sr-only">Toggle theme</span>
      {theme === 'light' && <Sun className="h-4 w-4" />}
      {theme === 'dark' && <Moon className="h-4 w-4" />}
      {theme === 'system' && <Monitor className="h-4 w-4" />}
      <span className="absolute bottom-0 right-0 h-1.5 w-1.5 rounded-full border-2 border-background bg-primary" />
    </Button>
  )
}