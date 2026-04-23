"use client"

import React, { useState, useEffect, useCallback } from 'react'
import Link from 'next/link'
import { useRouter } from 'next/navigation'
import { Button } from '@/components/ui/button'
import { Input } from '@/components/ui/input'
import { Sparkles, ArrowLeft, Loader2, CheckCircle2, Eye, EyeOff } from 'lucide-react'
import { authApi } from '@/lib/api'
import { useAuth } from '@/hooks/useAuth'

const brandFeatures = [
  'AI summaries ready within 60 seconds',
  'Action items with auto-assigned owners',
  'Full decision history across all projects',
  'Works with Zoom & Google Meet natively',
]

const GOOGLE_CLIENT_ID = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || ''

const isValidGoogleClientId = (value: string) =>
  /^[a-zA-Z0-9-]+\.apps\.googleusercontent\.com$/.test(value.trim())

// Google Identity Services type declarations
declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (config: {
            client_id: string
            callback: (response: { credential: string }) => void
            auto_select?: boolean
            cancel_on_tap_outside?: boolean
          }) => void
          renderButton: (
            element: HTMLElement,
            config: {
              theme?: string
              size?: string
              width?: number
              text?: string
              shape?: string
              logo_alignment?: string
            }
          ) => void
        }
      }
    }
  }
}

export default function RegisterPage() {
  const router = useRouter()
  const { setAuth } = useAuth()
  const [isLoading, setIsLoading] = useState(false)
  const [isGoogleLoading, setIsGoogleLoading] = useState(false)
  const [isResendingOtp, setIsResendingOtp] = useState(false)
  const [error, setError] = useState('')
  const [successMessage, setSuccessMessage] = useState('')
  const [showPassword, setShowPassword] = useState(false)
  const [showConfirm, setShowConfirm] = useState(false)
  const [googleReady, setGoogleReady] = useState(false)
  const [googleConfigError, setGoogleConfigError] = useState('')
  const [signupStep, setSignupStep] = useState<'details' | 'otp'>('details')
  const [otp, setOtp] = useState('')
  const [pendingEmail, setPendingEmail] = useState('')
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    password: '',
    confirmPassword: '',
  })

  const handleGoogleResponse = useCallback(async (response: { credential: string }) => {
    setError('')
    setIsGoogleLoading(true)
    try {
      const result = await authApi.googleLogin(response.credential)
      setAuth(result.data.user, result.data.token)
      router.push('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Google sign-up failed')
    } finally {
      setIsGoogleLoading(false)
    }
  }, [setAuth, router])

  useEffect(() => {
    if (!GOOGLE_CLIENT_ID) return

    if (!isValidGoogleClientId(GOOGLE_CLIENT_ID)) {
      setGoogleConfigError('Google sign-up is not configured correctly. Set NEXT_PUBLIC_GOOGLE_CLIENT_ID to a valid Google Web Client ID.')
      return
    }

    setGoogleConfigError('')

    const script = document.createElement('script')
    script.src = 'https://accounts.google.com/gsi/client'
    script.async = true
    script.defer = true
    script.onload = () => {
      if (window.google) {
        window.google.accounts.id.initialize({
          client_id: GOOGLE_CLIENT_ID,
          callback: handleGoogleResponse,
          auto_select: false,
          cancel_on_tap_outside: true,
        })
        setGoogleReady(true)
      }
    }
    document.head.appendChild(script)

    return () => {
      const existingScript = document.querySelector('script[src="https://accounts.google.com/gsi/client"]')
      if (existingScript) {
        existingScript.remove()
      }
    }
  }, [handleGoogleResponse])

  useEffect(() => {
    if (googleReady && window.google) {
      const buttonContainer = document.getElementById('google-signup-button')
      if (buttonContainer) {
        buttonContainer.innerHTML = ''
        window.google.accounts.id.renderButton(buttonContainer, {
          theme: 'outline',
          size: 'large',
          width: 400,
          text: 'signup_with',
          shape: 'rectangular',
          logo_alignment: 'left',
        })
      }
    }
  }, [googleReady])

  const handleSubmitSignup = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccessMessage('')

    if (formData.password !== formData.confirmPassword) {
      setError('Passwords do not match')
      return
    }

    if (formData.password.length < 6) {
      setError('Password must be at least 6 characters')
      return
    }

    setIsLoading(true)

    try {
      const response = await authApi.register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      })
      setPendingEmail(response.data.email)
      setSignupStep('otp')
      setSuccessMessage('OTP sent to your email. Enter the 6-digit code to verify your account.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Registration failed')
    } finally {
      setIsLoading(false)
    }
  }

  const handleVerifyOtp = async (e: React.FormEvent) => {
    e.preventDefault()
    setError('')
    setSuccessMessage('')

    if (!/^\d{6}$/.test(otp.trim())) {
      setError('Please enter a valid 6-digit OTP')
      return
    }

    setIsLoading(true)
    try {
      const response = await authApi.verifyRegisterOtp({
        email: pendingEmail,
        otp: otp.trim(),
      })
      setAuth(response.data.user, response.data.token)
      router.push('/dashboard')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'OTP verification failed')
    } finally {
      setIsLoading(false)
    }
  }

  const handleResendOtp = async () => {
    setError('')
    setSuccessMessage('')
    setIsResendingOtp(true)

    try {
      await authApi.register({
        name: formData.name,
        email: formData.email,
        password: formData.password,
      })
      setSuccessMessage('A new OTP has been sent to your email.')
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Failed to resend OTP')
    } finally {
      setIsResendingOtp(false)
    }
  }

  return (
    <div className="min-h-screen flex bg-background">
      <div className="fixed inset-0 animated-bg pointer-events-none" />

      {/* Left panel - brand */}
      <div className="hidden lg:flex flex-col justify-between w-[45%] min-h-screen p-12 relative overflow-hidden border-r border-border/30">
        <div className="absolute inset-0 bg-gradient-to-br from-primary/10 via-background to-background pointer-events-none" />
        <div className="absolute -top-32 -left-32 w-96 h-96 rounded-full bg-primary/8 blur-3xl pointer-events-none" />
        <div className="absolute -bottom-32 -right-32 w-96 h-96 rounded-full bg-primary/5 blur-3xl pointer-events-none" />

        {/* Logo */}
        <Link href="/" className="relative flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center shadow-lg shadow-[#8aacb9]/20">
            <Sparkles className="w-5 h-5 text-[#1e3747]" />
          </div>
          <span className="text-xl font-bold bg-gradient-to-r from-[#7a9eab] to-[#b1c8d2] bg-clip-text text-transparent">
            brieflyAI
          </span>
        </Link>

        {/* Center content */}
        <div className="relative">
          <h2 className="text-3xl font-bold mb-4 leading-snug">
            Your first meeting summary
            <br />
            <span className="animated-gradient">in under 60 seconds.</span>
          </h2>
          <p className="text-muted-foreground mb-8 text-sm leading-relaxed max-w-xs">
            Join 500+ teams who replaced manual note-taking with BrieflyAI. Free forever for small teams.
          </p>
          <ul className="space-y-3 mb-10">
            {brandFeatures.map((f) => (
              <li key={f} className="flex items-center gap-3 text-sm">
                <CheckCircle2 className="w-4 h-4 text-primary flex-shrink-0" />
                <span className="text-foreground/80">{f}</span>
              </li>
            ))}
          </ul>

          {/* Social proof numbers */}
          <div className="grid grid-cols-3 gap-4">
            {[
              { value: '10K+', label: 'Meetings' },
              { value: '94%', label: 'Accuracy' },
              { value: '2.5h', label: 'Saved / mtg' },
            ].map((s) => (
              <div key={s.label} className="glass-panel p-3 rounded-xl text-center">
                <div className="text-lg font-bold animated-gradient">{s.value}</div>
                <div className="text-xs text-muted-foreground mt-0.5">{s.label}</div>
              </div>
            ))}
          </div>
        </div>

        <p className="relative text-xs text-muted-foreground">© 2026 BrieflyAI</p>
      </div>

      {/* Right panel - form */}
      <div className="flex-1 flex items-center justify-center p-6 lg:p-16 relative">
        <div className="w-full max-w-sm">
          <Link
            href="/"
            className="inline-flex items-center gap-1.5 text-sm text-muted-foreground hover:text-foreground mb-8 transition-colors"
          >
            <ArrowLeft className="w-3.5 h-3.5" />
            Back to home
          </Link>

          {/* Mobile logo */}
          <div className="flex items-center gap-2 lg:hidden mb-6">
            <div className="w-8 h-8 rounded-lg bg-gradient-to-br from-[#8aacb9] to-[#b1c8d2] flex items-center justify-center">
              <Sparkles className="w-4 h-4 text-[#1e3747]" />
            </div>
            <span className="font-bold bg-gradient-to-r from-[#7a9eab] to-[#b1c8d2] bg-clip-text text-transparent">
              brieflyAI
            </span>
          </div>

          <div className="mb-8">
            <h1 className="text-3xl font-bold mb-2">
              {signupStep === 'details' ? 'Create your account' : 'Verify your email'}
            </h1>
            <p className="text-muted-foreground text-sm">
              {signupStep === 'details'
                ? 'Free to start - no credit card required'
                : `Enter the OTP sent to ${pendingEmail}`}
            </p>
          </div>

          {/* Google Sign-Up Button */}
          {signupStep === 'details' && GOOGLE_CLIENT_ID && (
            <div className="mb-6">
              {googleConfigError && (
                <div className="mb-3 p-3 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                  {googleConfigError}
                </div>
              )}

              <div
                id="google-signup-button"
                className="flex justify-center min-h-[44px] items-center"
              >
                {!googleReady && !googleConfigError && (
                  <Button
                    type="button"
                    variant="outline"
                    className="w-full h-11 text-sm gap-3 border-border/60 hover:bg-muted/50"
                    disabled
                  >
                    <Loader2 className="w-4 h-4 animate-spin" />
                    Loading Google Sign-Up...
                  </Button>
                )}
              </div>

              {isGoogleLoading && (
                <div className="flex items-center justify-center gap-2 mt-3 text-sm text-muted-foreground">
                  <Loader2 className="w-4 h-4 animate-spin" />
                  Creating account with Google...
                </div>
              )}

              {/* Divider */}
              <div className="relative my-6">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-border/50" />
                </div>
                <div className="relative flex justify-center">
                  <span className="bg-background px-3 text-xs text-muted-foreground uppercase tracking-wider">
                    or register with email
                  </span>
                </div>
              </div>
            </div>
          )}

          <form onSubmit={signupStep === 'details' ? handleSubmitSignup : handleVerifyOtp} className="space-y-4">
            {error && (
              <div className="p-3.5 rounded-xl bg-destructive/10 border border-destructive/20 text-destructive text-sm">
                {error}
              </div>
            )}

            {successMessage && (
              <div className="p-3.5 rounded-xl bg-emerald-500/10 border border-emerald-500/20 text-emerald-600 text-sm">
                {successMessage}
              </div>
            )}

            {signupStep === 'details' ? (
              <>
                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Full name</label>
                  <Input
                    type="text"
                    placeholder="John Doe"
                    className="h-11"
                    value={formData.name}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, name: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Email address</label>
                  <Input
                    type="email"
                    placeholder="you@company.com"
                    className="h-11"
                    value={formData.email}
                    onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                      setFormData({ ...formData, email: e.target.value })
                    }
                    required
                  />
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Password</label>
                  <div className="relative">
                    <Input
                      type={showPassword ? 'text' : 'password'}
                      placeholder="Min. 6 characters"
                      className="h-11 pr-10"
                      value={formData.password}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData({ ...formData, password: e.target.value })
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowPassword(!showPassword)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showPassword ? 'Hide password' : 'Show password'}
                    >
                      {showPassword ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>

                <div className="space-y-1.5">
                  <label className="text-sm font-medium">Confirm password</label>
                  <div className="relative">
                    <Input
                      type={showConfirm ? 'text' : 'password'}
                      placeholder="••••••••"
                      className="h-11 pr-10"
                      value={formData.confirmPassword}
                      onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                        setFormData({ ...formData, confirmPassword: e.target.value })
                      }
                      required
                    />
                    <button
                      type="button"
                      onClick={() => setShowConfirm(!showConfirm)}
                      className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                      aria-label={showConfirm ? 'Hide password' : 'Show password'}
                    >
                      {showConfirm ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
                    </button>
                  </div>
                </div>
              </>
            ) : (
              <div className="space-y-1.5">
                <label className="text-sm font-medium">6-digit OTP</label>
                <Input
                  type="text"
                  inputMode="numeric"
                  maxLength={6}
                  placeholder="123456"
                  className="h-11 tracking-[0.35em] text-center text-lg"
                  value={otp}
                  onChange={(e: React.ChangeEvent<HTMLInputElement>) =>
                    setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))
                  }
                  required
                />
                <div className="flex items-center justify-between text-sm pt-1">
                  <button
                    type="button"
                    className="text-primary hover:underline disabled:opacity-60"
                    onClick={handleResendOtp}
                    disabled={isResendingOtp || isLoading}
                  >
                    {isResendingOtp ? 'Sending...' : 'Resend OTP'}
                  </button>
                  <button
                    type="button"
                    className="text-muted-foreground hover:text-foreground"
                    onClick={() => {
                      setSignupStep('details')
                      setOtp('')
                      setSuccessMessage('')
                    }}
                    disabled={isLoading || isResendingOtp}
                  >
                    Change email
                  </button>
                </div>
              </div>
            )}

            <Button
              type="submit"
              className="w-full h-11 text-base"
              variant="gradient"
              disabled={isLoading || isGoogleLoading || isResendingOtp}
            >
              {isLoading ? (
                <>
                  <Loader2 className="w-4 h-4 mr-2 animate-spin" />
                  {signupStep === 'details' ? 'Sending OTP...' : 'Verifying OTP...'}
                </>
              ) : (
                signupStep === 'details' ? 'Send OTP' : 'Verify and create account'
              )}
            </Button>
          </form>

          <div className="mt-8 pt-6 border-t border-border/50 text-center">
            <p className="text-sm text-muted-foreground">
              Already have an account?{' '}
              <Link href="/auth/login" className="text-primary hover:underline font-medium">
                Sign in
              </Link>
            </p>
          </div>
        </div>
      </div>
    </div>
  )
}

