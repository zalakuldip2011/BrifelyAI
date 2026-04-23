"use client"

import { memo, useEffect } from 'react'
import { Sidebar } from './Sidebar'
import { Navbar } from './Navbar'
import { motion, AnimatePresence } from 'framer-motion'
import { useSidebar } from '@/hooks/useSidebar'
import { cn } from '@/lib/utils'

export const DashboardLayout = memo(function DashboardLayout({ children }: { children: React.ReactNode }) {
  const { collapsed, mobileOpen, closeMobile } = useSidebar()
  
  // Close mobile sidebar when window resizes to desktop
  useEffect(() => {
    const handleResize = () => {
      if (window.innerWidth >= 1024) {
        closeMobile()
      }
    }
    
    window.addEventListener('resize', handleResize)
    return () => window.removeEventListener('resize', handleResize)
  }, [closeMobile])
  
  return (
    <div className="min-h-screen bg-background">
      {/* Animated background for dark mode */}
      <div className="fixed inset-0 animated-bg pointer-events-none" />

      {/* Mobile overlay */}
      <AnimatePresence>
        {mobileOpen && (
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.2, ease: 'easeOut' }}
            className="fixed inset-0 bg-black/50 z-30 lg:hidden"
            onClick={closeMobile}
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      <Sidebar />

      {/* Main content - responsive padding */}
      <div 
        className={cn(
          "transition-all duration-200 ease-out",
          // Mobile: no left padding
          "pl-0",
          // Desktop: dynamic padding based on sidebar state
          collapsed ? "lg:pl-[80px]" : "lg:pl-[280px]"
        )}
      >
        <Navbar />

        <motion.main
          id="main-content"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ duration: 0.22, ease: [0.22, 1, 0.36, 1] }}
          className="relative p-4 sm:p-6"
          style={{ willChange: 'opacity' }}
          tabIndex={-1}
        >
          {children}
        </motion.main>
      </div>
    </div>
  )
})
