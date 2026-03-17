"use client"

import { motion } from 'framer-motion'
import { Button } from '@/components/ui/button'
import { ArrowRight, Sparkles, Video, Brain, Target, Users, Zap, Shield } from 'lucide-react'
import Link from 'next/link'
import { ThemeToggle } from '@/components/layout/ThemeToggle'

export default function LandingPage() {
  return (
    <div className="min-h-screen bg-background">
      {/* Animated background */}
      <div className="fixed inset-0 animated-bg pointer-events-none" />

      <div className="fixed top-5 right-5 z-50">
        <ThemeToggle />
      </div>

      {/* Hero Section */}
      <section className="relative min-h-screen flex items-center justify-center px-6 overflow-hidden">
        <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
        
        <div className="relative z-10 max-w-6xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            className="inline-flex items-center gap-2 px-4 py-2 rounded-full glass-panel mb-8"
          >
            <Sparkles className="w-4 h-4 text-primary animate-pulse" />
            <span className="text-sm font-medium">AI-Powered Meeting Intelligence</span>
          </motion.div>

          <motion.h1
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.1 }}
            className="text-6xl md:text-7xl lg:text-8xl font-bold mb-6"
          >
            Turn Conversations
            <br />
            <span className="animated-gradient">
              Into Clarity
            </span>
          </motion.h1>

          <motion.p
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
            className="text-xl md:text-2xl text-muted-foreground mb-12 max-w-3xl mx-auto"
          >
            AI-powered meeting intelligence for modern teams. Automatically extract summaries, action items, and decisions from every conversation.
          </motion.p>

          <motion.div
            initial={{ opacity: 0, y: 30 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.3 }}
            className="flex flex-col sm:flex-row items-center justify-center gap-4"
          >
            <Link href="/auth/register">
              <Button variant="gradient" size="lg" className="group">
                Sign Up
                <ArrowRight className="w-4 h-4 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
            <Link href="/auth/login">
              <Button variant="outline" size="lg" className="border-primary/30 hover:bg-primary/10">
                Login
              </Button>
            </Link>
          </motion.div>

          {/* Animated Waveform */}
          <motion.div
            initial={{ opacity: 0, scale: 0.8 }}
            animate={{ opacity: 1, scale: 1 }}
            transition={{ duration: 1, delay: 0.5 }}
            className="mt-20"
          >
            <div className="flex items-center justify-center gap-2 h-32">
              {[...Array(40)].map((_, i) => (
                <motion.div
                  key={i}
                  animate={{
                    height: [20, Math.random() * 100 + 20, 20],
                  }}
                  transition={{
                    duration: 2,
                    repeat: Infinity,
                    delay: i * 0.05,
                    ease: 'easeInOut',
                  }}
                  className="w-1 bg-gradient-to-t from-[#8aacb9] to-[#bed6e1] rounded-full"
                />
              ))}
            </div>
          </motion.div>
        </div>
      </section>

      {/* Problem Section */}
      <section className="relative py-32 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Meetings Are <span className="text-[#7a9eab]">Messy</span>
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              Important decisions get lost, action items are forgotten, and valuable insights disappear into the void.
            </p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-6">
            {[
              { title: 'Decisions Lost', desc: 'Critical decisions buried in hour-long recordings' },
              { title: 'No Accountability', desc: 'Action items without clear owners or deadlines' },
              { title: 'Context Missing', desc: 'No connection between meetings and project goals' },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: i * 0.1 }}
                viewport={{ once: true }}
                className="glass-panel p-8 rounded-2xl border border-[#b1c8d2]/40"
              >
                <h3 className="text-xl font-semibold mb-3">{item.title}</h3>
                <p className="text-muted-foreground">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* Solution Section */}
      <section className="relative py-32 px-6 bg-gradient-to-b from-primary/5 to-transparent">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Your AI Meeting <span className="text-primary">Copilot</span>
            </h2>
            <p className="text-xl text-muted-foreground max-w-2xl mx-auto">
              BrieflyAI transforms every meeting into structured, actionable knowledge
            </p>
          </motion.div>

          <div className="grid md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { icon: Brain, title: 'Smart Summaries', desc: 'Executive summaries with key insights' },
              { icon: Target, title: 'Auto Actions', desc: 'Extract tasks with owners & deadlines' },
              { icon: Video, title: 'Decision Tracking', desc: 'Never miss important decisions' },
              { icon: Users, title: 'Speaker Analytics', desc: 'Understand contribution patterns' },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: i * 0.1 }}
                viewport={{ once: true }}
                whileHover={{ y: -8, scale: 1.02 }}
                className="glass-panel p-8 rounded-2xl glow-effect cursor-pointer"
              >
                <div className="w-12 h-12 rounded-xl bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center mb-4 shadow-md shadow-[#b1c8d2]/30">
                  <item.icon className="w-6 h-6 text-[#1e3747]" />
                </div>
                <h3 className="text-lg font-semibold mb-2">{item.title}</h3>
                <p className="text-sm text-muted-foreground">{item.desc}</p>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* How It Works */}
      <section className="relative py-32 px-6">
        <div className="max-w-6xl mx-auto">
          <motion.div
            initial={{ opacity: 0, y: 30 }}
            whileInView={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="text-center mb-16"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6">How It Works</h2>
            <p className="text-xl text-muted-foreground">Three simple steps to meeting clarity</p>
          </motion.div>

          <div className="grid md:grid-cols-3 gap-8">
            {[
              { step: '01', title: 'Connect Meeting', desc: 'Add your Zoom or Google Meet link', icon: Video },
              { step: '02', title: 'AI Processes', desc: 'Our AI extracts insights automatically', icon: Zap },
              { step: '03', title: 'Get Results', desc: 'Structured summaries, actions & decisions', icon: Shield },
            ].map((item, i) => (
              <motion.div
                key={i}
                initial={{ opacity: 0, y: 30 }}
                whileInView={{ opacity: 1, y: 0 }}
                transition={{ duration: 0.6, delay: i * 0.15 }}
                viewport={{ once: true }}
                className="relative"
              >
                <div className="text-6xl font-bold text-primary/10 mb-4">{item.step}</div>
                <div className="glass-panel p-8 rounded-2xl">
                  <div className="w-14 h-14 rounded-xl bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center mb-4 shadow-md shadow-[#b1c8d2]/30">
                    <item.icon className="w-7 h-7 text-[#1e3747]" />
                  </div>
                  <h3 className="text-2xl font-semibold mb-3">{item.title}</h3>
                  <p className="text-muted-foreground">{item.desc}</p>
                </div>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* CTA Section */}
      <section className="relative py-32 px-6">
        <div className="max-w-4xl mx-auto text-center">
          <motion.div
            initial={{ opacity: 0, scale: 0.9 }}
            whileInView={{ opacity: 1, scale: 1 }}
            transition={{ duration: 0.8 }}
            viewport={{ once: true }}
            className="glass-panel p-16 rounded-3xl glow-effect"
          >
            <h2 className="text-4xl md:text-5xl font-bold mb-6">
              Ready to Transform Your Meetings?
            </h2>
            <p className="text-xl text-muted-foreground mb-8">
              Join teams already using BrieflyAI to make every meeting count
            </p>
            <Link href="/auth/register">
              <Button variant="gradient" size="lg" className="group">
                Get Started Free
                <ArrowRight className="w-5 h-5 ml-2 group-hover:translate-x-1 transition-transform" />
              </Button>
            </Link>
          </motion.div>
        </div>
      </section>

      {/* Footer */}
      <footer className="relative py-12 px-6 border-t border-border/50">
        <div className="max-w-6xl mx-auto text-center">
          <div className="flex items-center justify-center gap-2 mb-4">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-[#1e3747]" />
            </div>
            <span className="text-xl font-bold bg-gradient-to-r from-[#7a9eab] to-[#b1c8d2] bg-clip-text text-transparent">
              brieflyAI
            </span>
          </div>
          <p className="text-sm text-muted-foreground">
            © 2026 BrieflyAI. AI-Powered Meeting Intelligence.
          </p>
        </div>
      </footer>
    </div>
  )
}
