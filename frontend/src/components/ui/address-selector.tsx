import { useState, useRef, useEffect } from 'react'
import { MapPin, ChevronDown, ChevronUp, Home, Building2, MapPin as MapPinIcon, X } from 'lucide-react'
import { cn } from '@/lib/utils'
import { Button } from '@/components/ui/button'
import { Card, CardContent } from '@/components/ui/card'

interface Address {
  id: string
  addressLine: string
  addressCategory?: string
  addressTag?: string
  phoneNumber?: string
}

interface AddressSelectorProps {
  addresses: Address[]
  selectedAddress: Address | null
  onSelect: (address: Address) => void
  placeholder?: string
  className?: string
  disabled?: boolean
  showClear?: boolean
}

export function AddressSelector({
  addresses,
  selectedAddress,
  onSelect,
  placeholder = 'Select delivery address',
  className,
  disabled = false,
  showClear = true,
}: AddressSelectorProps) {
  const [isOpen, setIsOpen] = useState(false)
  const [searchQuery, setSearchQuery] = useState('')
  const dropdownRef = useRef<HTMLDivElement>(null)
  const triggerRef = useRef<HTMLButtonElement>(null)

  // Close dropdown when clicking outside
  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node) &&
          triggerRef.current && !triggerRef.current.contains(event.target as Node)) {
        setIsOpen(false)
        setSearchQuery('')
      }
    }

    if (isOpen) {
      document.addEventListener('mousedown', handleClickOutside)
    }
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isOpen])

  // Handle keyboard navigation
  useEffect(() => {
    function handleKeyDown(event: KeyboardEvent) {
      if (!isOpen) return

      if (event.key === 'Escape') {
        setIsOpen(false)
        setSearchQuery('')
      }
    }

    document.addEventListener('keydown', handleKeyDown)
    return () => document.removeEventListener('keydown', handleKeyDown)
  }, [isOpen])

  const filteredAddresses = addresses.filter(addr =>
    addr.addressLine.toLowerCase().includes(searchQuery.toLowerCase()) ||
    addr.addressTag?.toLowerCase().includes(searchQuery.toLowerCase()) ||
    addr.addressCategory?.toLowerCase().includes(searchQuery.toLowerCase())
  )

  const getAddressIcon = (category?: string) => {
    switch (category?.toLowerCase()) {
      case 'home':
        return <Home className="h-4 w-4" />
      case 'work':
        return <Building2 className="h-4 w-4" />
      default:
        return <MapPinIcon className="h-4 w-4" />
    }
  }

  const formatAddress = (address: Address) => {
    const parts = [address.addressLine]
    if (address.addressTag) parts.push(address.addressTag)
    if (address.addressCategory) parts.push(address.addressCategory)
    return parts.join(' • ')
  }

  if (addresses.length === 0) {
    return (
      <Card className={cn('border-destructive/50', className)}>
        <CardContent className="p-4">
          <div className="flex items-center gap-3 text-destructive">
            <MapPin className="h-5 w-5" />
            <div>
              <p className="font-medium">No delivery addresses found</p>
              <p className="text-sm text-muted-foreground">
                Please add an address in your Swiggy account
              </p>
            </div>
          </div>
        </CardContent>
      </Card>
    )
  }

  return (
    <div className={cn('relative w-full', className)} ref={dropdownRef}>
      {/* Trigger Button */}
      <Button
        ref={triggerRef}
        type="button"
        variant={selectedAddress ? 'default' : 'outline'}
        className={cn(
          'w-full justify-between text-left gap-3',
          'h-11 px-4',
          disabled && 'opacity-50 cursor-not-allowed'
        )}
        onClick={() => !disabled && setIsOpen(!isOpen)}
        disabled={disabled}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
        aria-label={selectedAddress ? `Change address: ${formatAddress(selectedAddress)}` : 'Select delivery address'}
      >
        <div className="flex items-center gap-3 flex-1 min-w-0">
          <MapPin className={cn('h-5 w-5 flex-shrink-0', selectedAddress ? 'text-primary' : 'text-muted-foreground')} />
          <div className="flex-1 min-w-0 text-left">
            {selectedAddress ? (
              <>
                <p className="font-medium truncate">{selectedAddress.addressLine}</p>
                {(selectedAddress.addressTag || selectedAddress.addressCategory) && (
                  <p className="text-xs text-muted-foreground truncate">
                    {selectedAddress.addressTag || ''} {selectedAddress.addressTag && selectedAddress.addressCategory ? '•' : ''} {selectedAddress.addressCategory || ''}
                  </p>
                )}
              </>
            ) : (
              <p className="text-muted-foreground">{placeholder}</p>
            )}
          </div>
        </div>
        {showClear && selectedAddress && (
          <Button
            type="button"
            variant="ghost"
            size="icon"
            className="h-6 w-6 p-0 text-muted-foreground hover:text-destructive"
            onClick={(e) => {
              e.stopPropagation()
              onSelect({ id: '', addressLine: '', addressTag: '', addressCategory: '' } as Address)
              setIsOpen(false)
            }}
            aria-label="Clear address selection"
          >
            <X className="h-4 w-4" />
          </Button>
        )}
        <div className="flex items-center gap-1">
          {isOpen ? (
            <ChevronUp className="h-4 w-4 text-muted-foreground" />
          ) : (
            <ChevronDown className="h-4 w-4 text-muted-foreground" />
          )}
        </div>
      </Button>

      {/* Dropdown */}
      {isOpen && (
        <div className="absolute z-50 top-full left-0 right-0 mt-1.5 bg-popover border border-border rounded-lg shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150">
          {/* Search Input */}
          {addresses.length > 3 && (
            <div className="p-3 border-b">
              <div className="relative">
                <MapPin className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search addresses..."
                  className="w-full pl-10 pr-4 py-2 text-sm border border-input bg-background rounded-md outline-none focus:ring-2 focus:ring-ring"
                  autoFocus
                />
              </div>
            </div>
          )}

          {/* Address List */}
          <div className="max-h-60 overflow-y-auto">
            {filteredAddresses.length === 0 ? (
              <div className="p-4 text-center text-muted-foreground text-sm">
                No addresses found
              </div>
            ) : (
              <ul role="listbox" aria-label="Delivery addresses">
                {filteredAddresses.map((addr, idx) => (
                  <li
                    key={addr.id || idx}
                    role="option"
                    aria-selected={selectedAddress?.id === addr.id}
                    onClick={() => {
                      onSelect(addr)
                      setIsOpen(false)
                      setSearchQuery('')
                    }}
                    className={cn(
                      'px-4 py-3 cursor-pointer transition-colors flex items-center gap-3',
                      'first:rounded-t-lg last:rounded-b-lg',
                      'hover:bg-accent/50',
                      selectedAddress?.id === addr.id && 'bg-primary/5'
                    )}
                  >
                    <div className={cn(
                      'p-2 rounded-lg flex-shrink-0',
                      selectedAddress?.id === addr.id ? 'bg-primary/20 text-primary' : 'bg-secondary text-muted-foreground'
                    )}>
                      {getAddressIcon(addr.addressCategory)}
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                      <p className="font-medium truncate">{addr.addressLine}</p>
                      {(addr.addressTag || addr.addressCategory) && (
                        <p className="text-xs text-muted-foreground truncate">
                          {addr.addressTag || ''} {addr.addressTag && addr.addressCategory ? '•' : ''} {addr.addressCategory || ''}
                        </p>
                      )}
                    </div>
                    {selectedAddress?.id === addr.id && (
                      <div className="flex items-center justify-center w-6 h-6 text-primary">
                        <svg className="h-4 w-4" viewBox="0 0 20 20" fill="currentColor">
                          <path fillRule="evenodd" d="M16.707 5.293a1 1 0 010 1.414l-8 8a1 1 0 01-1.414 0l-4-4a1 1 0 011.414-1.414L8 12.586l7.293-7.293a1 1 0 011.414 0z" clipRule="evenodd" />
                        </svg>
                      </div>
                    )}
                  </li>
                ))}
              </ul>
            )}
          </div>

          {/* Footer */}
          <div className="p-2 border-t bg-muted/30">
            <p className="text-xs text-muted-foreground text-center">
              {addresses.length} address{addresses.length !== 1 ? 'es' : ''} available
            </p>
          </div>
        </div>
      )}
    </div>
  )
}

// Compact version for inline use (e.g., in checkout panels)
export function CompactAddressSelector({
  addresses,
  selectedAddress,
  onSelect,
  className,
}: Omit<AddressSelectorProps, 'placeholder' | 'showClear'> & { placeholder?: string }) {
  const [isOpen, setIsOpen] = useState(false)
  const dropdownRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    function handleClickOutside(event: MouseEvent) {
      if (dropdownRef.current && !dropdownRef.current.contains(event.target as Node)) {
        setIsOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  if (addresses.length === 0) {
    return (
      <span className="text-sm text-muted-foreground">No addresses available</span>
    )
  }

  return (
    <div className={cn('relative inline-flex', className)} ref={dropdownRef}>
      <Button
        type="button"
        variant="outline"
        size="sm"
        className="gap-2 h-9 px-3"
        onClick={() => setIsOpen(!isOpen)}
        aria-haspopup="listbox"
        aria-expanded={isOpen}
      >
        <MapPin className="h-4 w-4" />
        <span className="truncate max-w-[200px]">
          {selectedAddress?.addressLine || 'Select address'}
        </span>
        {isOpen ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
      </Button>

      {isOpen && (
        <div className="absolute z-50 top-full right-0 mt-1.5 w-72 bg-popover border border-border rounded-lg shadow-lg overflow-hidden animate-in fade-in-0 zoom-in-95 duration-150">
          <ul role="listbox" className="max-h-48 overflow-y-auto">
            {addresses.map((addr, idx) => (
              <li
                key={addr.id || idx}
                role="option"
                aria-selected={selectedAddress?.id === addr.id}
                onClick={() => {
                  onSelect(addr)
                  setIsOpen(false)
                }}
                className={cn(
                  'px-3 py-2 cursor-pointer transition-colors flex items-center gap-2',
                  'hover:bg-accent/50',
                  selectedAddress?.id === addr.id && 'bg-primary/5 text-primary'
                )}
              >
                <MapPin className="h-3 w-3 flex-shrink-0" />
                <span className="truncate text-sm">{addr.addressLine}</span>
                {addr.addressTag && (
                  <span className="text-xs px-1.5 py-0.5 bg-secondary rounded">
                    {addr.addressTag}
                  </span>
                )}
              </li>
            ))}
          </ul>
        </div>
      )}
    </div>
  )
}