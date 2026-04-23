"use client"

import { memo, useEffect, useState, useMemo } from 'react'
import Link from 'next/link'
import { usePathname } from 'next/navigation'
import { motion, AnimatePresence } from 'framer-motion'
import {
  LayoutDashboard,
  FolderKanban,
  Video,
  CheckSquare,
  FileText,
  BarChart3,
  Settings,
  ChevronLeft,
  Sparkles,
  X,
} from 'lucide-react'
import { cn } from '@/lib/utils'
import { useSidebar } from '@/hooks/useSidebar'

const navigation = [
  { name: 'Dashboard', href: '/dashboard', icon: LayoutDashboard },
  { name: 'Meetings', href: '/meetings', icon: Video },
  { name: 'Projects', href: '/projects', icon: FolderKanban },
  { name: 'Actions', href: '/actions', icon: CheckSquare },
  { name: 'Decisions', href: '/decisions', icon: FileText },
  { name: 'Analytics', href: '/analytics', icon: BarChart3 },
  { name: 'Settings', href: '/settings', icon: Settings },
]

const NavItem = memo(function NavItem({ 
  item, 
  isActive, 
  collapsed,
  onClick,
}: { 
  item: typeof navigation[0]
  isActive: boolean
  collapsed: boolean
  onClick?: () => void
}) {
  const Icon = item.icon

  return (
    <Link href={item.href} onClick={onClick}>
      <motion.div
        whileHover={{ x: 2 }}
        transition={{ duration: 0.1, ease: 'easeOut' }}
        className={cn(
          'relative flex items-center gap-3 px-3 py-2.5 rounded-lg transition-all duration-150 group',
          isActive
            ? 'bg-primary/10 text-primary'
            : 'text-foreground/70 hover:bg-accent/10 hover:text-foreground'
        )}
        style={{ willChange: 'transform' }}
      >
        {/* Active Indicator */}
        {isActive && (
          <motion.div
            layoutId="activeNav"
            className="absolute left-0 top-1/2 -translate-y-1/2 w-1 h-8 bg-primary rounded-r-full"
            transition={{ type: 'spring', stiffness: 500, damping: 35, mass: 0.5 }}
          />
        )}

        <Icon className="w-5 h-5 shrink-0" aria-hidden="true" />

        <AnimatePresence mode="wait">
          {!collapsed && (
            <motion.span
              initial={{ opacity: 0, x: -10 }}
              animate={{ opacity: 1, x: 0 }}
              exit={{ opacity: 0, x: -10 }}
              transition={{ duration: 0.1 }}
              className="text-sm font-medium truncate"
            >
              {item.name}
            </motion.span>
          )}
        </AnimatePresence>
      </motion.div>
    </Link>
  )
})

export const Sidebar = memo(function Sidebar() {
  const { collapsed, toggleCollapsed, mobileOpen, closeMobile } = useSidebar()
  const pathname = usePathname()
  const [mounted, setMounted] = useState(false)

  useEffect(() => {
    setMounted(true)
  }, [])

  const navItems = useMemo(() => navigation.map((item) => ({
    ...item,
    isActive: pathname === item.href
  })), [pathname])

  // Close mobile sidebar when route changes
  useEffect(() => {
    closeMobile()
  }, [pathname, closeMobile])

  if (!mounted) {
    return null
  }

  return (
    <>
      {/* Desktop Sidebar */}
      <motion.aside
        initial={false}
        animate={{ width: collapsed ? 80 : 280 }}
        transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
        className="hidden lg:flex fixed left-0 top-0 h-screen glass-sidebar z-40 flex-col"
        style={{ willChange: 'width' }}
        role="navigation"
        aria-label="Main navigation"
      >
        {/* Logo Section */}
        <div className="flex items-center justify-between h-16 px-4 border-b border-border/50">
          <AnimatePresence mode="wait">
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0, x: -10 }}
                animate={{ opacity: 1, x: 0 }}
                exit={{ opacity: 0, x: -10 }}
                transition={{ duration: 0.18 }}
                className="flex items-center gap-2"
              >
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center shadow-sm">
                  <Sparkles className="w-5 h-5 text-[#1e3747]" aria-hidden="true" />
                </div>
                <span className="text-xl font-bold bg-gradient-to-r from-[#7a9eab] to-[#b1c8d2] bg-clip-text text-transparent">
                  brieflyAI
                </span>
              </motion.div>
            )}
          </AnimatePresence>

          <motion.button
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            transition={{ duration: 0.1 }}
            onClick={toggleCollapsed}
            className="p-2 rounded-lg hover:bg-accent/10 transition-colors duration-150"
            aria-label={collapsed ? 'Expand sidebar' : 'Collapse sidebar'}
          >
            <motion.div
              animate={{ rotate: collapsed ? 180 : 0 }}
              transition={{ duration: 0.2 }}
            >
              <ChevronLeft className="w-5 h-5 text-foreground/70" aria-hidden="true" />
            </motion.div>
          </motion.button>
        </div>

        {/* Navigation */}
        <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Main">
          {navItems.map((item) => (
            <NavItem key={item.name} item={item} isActive={item.isActive} collapsed={collapsed} />
          ))}
        </nav>

        {/* Footer */}
        <div className="p-4 border-t border-border/50">
          <AnimatePresence mode="wait">
            {!collapsed && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                transition={{ duration: 0.18 }}
                className="text-xs text-muted-foreground text-center"
              >
                © 2026 BrieflyAI
              </motion.div>
            )}
          </AnimatePresence>
        </div>
      </motion.aside>

      {/* Mobile Sidebar */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.aside
            initial={{ x: -280 }}
            animate={{ x: 0 }}
            exit={{ x: -280 }}
            transition={{ duration: 0.24, ease: [0.22, 1, 0.36, 1] }}
            className="lg:hidden fixed left-0 top-0 h-screen w-[280px] glass-sidebar z-50 flex flex-col"
            role="navigation"
            aria-label="Mobile navigation"
          >
            {/* Logo Section with Close Button */}
            <div className="flex items-center justify-between h-16 px-4 border-b border-border/50">
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center shadow-sm">
                  <Sparkles className="w-5 h-5 text-[#1e3747]" aria-hidden="true" />
                </div>
                <span className="text-xl font-bold bg-gradient-to-r from-[#7a9eab] to-[#b1c8d2] bg-clip-text text-transparent">
                  brieflyAI
                </span>
              </div>

              <button
                onClick={closeMobile}
                className="p-2 rounded-lg hover:bg-accent/10 transition-colors duration-150"
                aria-label="Close navigation"
              >
                <X className="w-5 h-5 text-foreground/70" aria-hidden="true" />
              </button>
            </div>

            {/* Navigation */}
            <nav className="flex-1 px-3 py-4 space-y-1 overflow-y-auto" aria-label="Mobile main">
              {navItems.map((item) => (
                <NavItem 
                  key={item.name} 
                  item={item} 
                  isActive={item.isActive} 
                  collapsed={false}
                  onClick={closeMobile}
                />
              ))}
            </nav>

            {/* Footer */}
            <div className="p-4 border-t border-border/50">
              <div className="text-xs text-muted-foreground text-center">
                © 2026 BrieflyAI
              </div>
            </div>
          </motion.aside>
        )}
      </AnimatePresence>
    </>
  )
})
