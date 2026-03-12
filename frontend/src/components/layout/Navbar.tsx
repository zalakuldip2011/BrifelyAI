"use client"

import { memo, useState, useCallback, useRef, useEffect } from 'react'
import { useRouter } from 'next/navigation'
import { Bell, Search, User, LogOut, ChevronDown, Menu, Sparkles } from 'lucide-react'
import { ThemeToggle } from './ThemeToggle'
import { motion, AnimatePresence } from 'framer-motion'
import { useAuth } from '@/hooks/useAuth'
import { useSidebar } from '@/hooks/useSidebar'

export const Navbar = memo(function Navbar() {
  const router = useRouter()
  const { user, clearAuth } = useAuth()
  const { toggleMobileOpen } = useSidebar()
  const [searchQuery, setSearchQuery] = useState('')
  const [showUserMenu, setShowUserMenu] = useState(false)
  const menuRef = useRef<HTMLDivElement>(null)

  const handleSearch = useCallback((e: React.ChangeEvent<HTMLInputElement>) => {
    setSearchQuery(e.target.value)
  }, [])

  const handleLogout = useCallback(() => {
    clearAuth()
    setShowUserMenu(false)
    router.push('/auth/login')
  }, [clearAuth, router])

  // Close dropdown when clicking outside
  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (menuRef.current && !menuRef.current.contains(e.target as Node)) {
        setShowUserMenu(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [])

  return (
    <motion.header
      initial={{ y: -10, opacity: 0 }}
      animate={{ y: 0, opacity: 1 }}
      transition={{ duration: 0.15, ease: 'easeOut' }}
      className="sticky top-0 z-30 h-16 glass-panel border-b"
      style={{ willChange: 'transform, opacity' }}
      role="banner"
    >
      <div className="flex items-center justify-between h-full px-4 sm:px-6">
        {/* Mobile Menu Button + Logo */}
        <div className="flex items-center gap-3 lg:hidden">
          <button
            onClick={toggleMobileOpen}
            className="p-2 rounded-lg hover:bg-accent/10 transition-colors duration-150"
            aria-label="Open navigation menu"
          >
            <Menu className="w-5 h-5 text-foreground/70" aria-hidden="true" />
          </button>
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center shadow-sm">
              <Sparkles className="w-5 h-5 text-[#1e3747]" aria-hidden="true" />
            </div>
            <span className="text-lg font-bold bg-gradient-to-r from-[#7a9eab] to-[#b1c8d2] bg-clip-text text-transparent sm:inline hidden">
              brieflyAI
            </span>
          </div>
        </div>

        {/* Search - Hidden on very small screens */}
        <div className="hidden sm:block flex-1 max-w-xl lg:ml-0">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" aria-hidden="true" />
            <input
              type="search"
              value={searchQuery}
              onChange={handleSearch}
              placeholder="Search meetings, actions, or decisions..."
              className="w-full h-10 pl-10 pr-4 rounded-lg bg-muted/50 border border-border/50 focus:outline-none focus:ring-2 focus:ring-primary/50 transition-all duration-150 text-sm"
              aria-label="Search"
            />
          </div>
        </div>

        {/* Actions */}
        <div className="flex items-center gap-2 sm:gap-3">
          {/* Mobile search button */}
          <button
            className="sm:hidden p-2 rounded-lg hover:bg-accent/10 transition-colors"
            aria-label="Search"
          >
            <Search className="w-5 h-5 text-foreground/70" aria-hidden="true" />
          </button>

          <ThemeToggle />

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ duration: 0.1 }}
            className="relative p-2 rounded-lg glass-panel hover:bg-primary/10 transition-colors duration-150"
            aria-label="Notifications"
          >
            <Bell className="w-5 h-5 text-foreground/70" aria-hidden="true" />
            <span className="absolute top-1 right-1 w-2 h-2 bg-[#8aacb9] rounded-full animate-pulse" aria-hidden="true" />
            <span className="sr-only">You have new notifications</span>
          </motion.button>

          {/* User Menu */}
          <div className="relative" ref={menuRef}>
            <motion.button
              whileHover={{ scale: 1.02 }}
              whileTap={{ scale: 0.98 }}
              transition={{ duration: 0.1 }}
              onClick={() => setShowUserMenu(prev => !prev)}
              className="flex items-center gap-2 px-2 sm:px-3 py-2 rounded-lg glass-panel cursor-pointer hover:bg-primary/10 transition-colors duration-150"
              aria-expanded={showUserMenu}
              aria-haspopup="true"
              aria-label="User menu"
            >
              <div className="w-8 h-8 rounded-full bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center">
                <User className="w-4 h-4 text-[#1e3747]" aria-hidden="true" />
              </div>
              <div className="text-sm text-left hidden sm:block">
                <p className="font-medium">{user?.name || 'User'}</p>
              </div>
              <ChevronDown className={`w-4 h-4 text-muted-foreground transition-transform duration-200 hidden sm:block ${showUserMenu ? 'rotate-180' : ''}`} aria-hidden="true" />
            </motion.button>

            <AnimatePresence>
              {showUserMenu && (
                <motion.div
                  initial={{ opacity: 0, y: -5, scale: 0.95 }}
                  animate={{ opacity: 1, y: 0, scale: 1 }}
                  exit={{ opacity: 0, y: -5, scale: 0.95 }}
                  transition={{ duration: 0.15 }}
                  className="absolute right-0 mt-2 w-56 rounded-lg glass-panel border border-border/50 shadow-xl py-1 z-50"
                  role="menu"
                  aria-orientation="vertical"
                >
                  <div className="px-4 py-3 border-b border-border/50">
                    <p className="text-sm font-medium">{user?.name || 'User'}</p>
                    <p className="text-xs text-muted-foreground truncate">{user?.email || ''}</p>
                  </div>
                  <button
                    onClick={handleLogout}
                    className="w-full flex items-center gap-3 px-4 py-2.5 text-sm text-red-400 hover:bg-red-500/10 transition-colors duration-150"
                    role="menuitem"
                  >
                    <LogOut className="w-4 h-4" aria-hidden="true" />
                    Log out
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>
    </motion.header>
  )
})
