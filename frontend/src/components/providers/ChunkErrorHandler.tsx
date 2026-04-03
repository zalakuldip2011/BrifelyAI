"use client"

import { useEffect } from 'react'

const LAST_RELOAD_KEY = '__brieflyai_chunk_reload_at__'
const RELOAD_COOLDOWN_MS = 10000

function isChunkLoadError(reason: unknown): boolean {
  if (!reason) {
    return false
  }

  const message =
    typeof reason === 'string'
      ? reason
      : reason instanceof Error
      ? reason.message
      : String(reason)

  return (
    message.includes('ChunkLoadError') ||
    (message.includes('Loading chunk') && message.includes('_next/static/chunks'))
  )
}

export function ChunkErrorHandler() {
  useEffect(() => {
    const onUnhandledRejection = (event: PromiseRejectionEvent) => {
      if (!isChunkLoadError(event.reason)) {
        return
      }

      const now = Date.now()
      const lastReloadAt = Number(sessionStorage.getItem(LAST_RELOAD_KEY) || '0')

      // Prevent infinite reload loops if a chunk is repeatedly unavailable.
      if (now - lastReloadAt < RELOAD_COOLDOWN_MS) {
        return
      }

      sessionStorage.setItem(LAST_RELOAD_KEY, String(now))
      event.preventDefault()
      window.location.reload()
    }

    window.addEventListener('unhandledrejection', onUnhandledRejection)

    return () => {
      window.removeEventListener('unhandledrejection', onUnhandledRejection)
    }
  }, [])

  return null
}
