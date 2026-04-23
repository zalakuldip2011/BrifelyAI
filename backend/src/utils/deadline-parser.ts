const WEEKDAY_INDEX: Record<string, number> = {
  sunday: 0,
  monday: 1,
  tuesday: 2,
  wednesday: 3,
  thursday: 4,
  friday: 5,
  saturday: 6,
}

function cloneAsLocalDate(value: Date): Date {
  return new Date(value.getTime())
}

function normalizeReferenceDate(referenceDate: Date): Date {
  const normalized = cloneAsLocalDate(referenceDate)
  normalized.setHours(12, 0, 0, 0)
  return normalized
}

function addDays(date: Date, days: number): Date {
  const result = cloneAsLocalDate(date)
  result.setDate(result.getDate() + days)
  return result
}

function addMonths(date: Date, months: number): Date {
  const result = cloneAsLocalDate(date)
  result.setMonth(result.getMonth() + months)
  return result
}

function endOfMonth(date: Date): Date {
  const result = cloneAsLocalDate(date)
  result.setMonth(result.getMonth() + 1, 0)
  return result
}

function endOfWeek(date: Date): Date {
  const result = cloneAsLocalDate(date)
  const day = result.getDay()
  const daysToFriday = day <= 5 ? 5 - day : 7 - day + 5
  result.setDate(result.getDate() + daysToFriday)
  return result
}

function nextWeekday(date: Date, targetDay: number, forceNextWeek: boolean): Date {
  const result = cloneAsLocalDate(date)
  const currentDay = result.getDay()
  let daysAhead = targetDay - currentDay

  if (forceNextWeek) {
    daysAhead += daysAhead <= 0 ? 7 : 7
  } else if (daysAhead < 0) {
    daysAhead += 7
  }

  result.setDate(result.getDate() + daysAhead)
  return result
}

function setDeadlineTime(date: Date, mode: 'date' | 'eod' = 'date'): Date {
  const result = cloneAsLocalDate(date)
  if (mode === 'eod') {
    result.setHours(23, 59, 59, 999)
  } else {
    result.setHours(12, 0, 0, 0)
  }
  return result
}

function cleanDeadlineInput(deadline: string): string {
  return deadline
    .toLowerCase()
    .replace(/[.,;:!?]+$/g, '')
    .replace(/[-_/]+/g, ' ')
    .replace(/^to\s+/, '')
    .replace(/^due\s+/, '')
    .replace(/^by\s+/, '')
    .replace(/^for\s+/, '')
    .replace(/\s+/g, ' ')
    .trim()
}

function matchesDeadlinePhrase(value: string, phrases: string[]): boolean {
  return phrases.includes(value)
}

/**
 * Convert a deadline phrase into a concrete Date using the meeting date as reference.
 * Returns null when the phrase is not recognized.
 */
export function parseDeadlineExpression(deadline: string, referenceDate: Date = new Date()): Date | null {
  const trimmed = deadline.trim()
  if (!trimmed) return null

  const normalizedReference = normalizeReferenceDate(referenceDate)
  const normalized = cleanDeadlineInput(trimmed)

  // Exact date formats first.
  if (/^\d{4}-\d{2}-\d{2}$/.test(normalized)) {
    const parsed = new Date(`${normalized}T12:00:00`)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }

  if (/^\d{4}-\d{2}-\d{2}t/.test(normalized) || normalized.includes('z')) {
    const parsed = new Date(trimmed)
    return Number.isNaN(parsed.getTime()) ? null : parsed
  }

  // Relative phrases.
  if (matchesDeadlinePhrase(normalized, ['today', 'later today', 'by today', 'asap', 'as soon as possible', 'immediately'])) {
    return setDeadlineTime(normalizedReference, 'eod')
  }

  if (matchesDeadlinePhrase(normalized, ['tomorrow', 'by tomorrow', 'tomorrow morning', 'tomorrow afternoon', 'tomorrow evening', 'tomorrow night'])) {
    return setDeadlineTime(addDays(normalizedReference, 1))
  }

  if (matchesDeadlinePhrase(normalized, ['end of day', 'eod', 'eob'])) {
    return setDeadlineTime(normalizedReference, 'eod')
  }

  if (matchesDeadlinePhrase(normalized, ['next week', 'by next week'])) {
    return setDeadlineTime(addDays(normalizedReference, 7))
  }

  if (matchesDeadlinePhrase(normalized, ['this week', 'by this week', 'by week', 'week', 'end of week', 'eow'])) {
    return setDeadlineTime(endOfWeek(normalizedReference), 'eod')
  }

  if (matchesDeadlinePhrase(normalized, ['next month', 'by next month'])) {
    return setDeadlineTime(addMonths(normalizedReference, 1))
  }

  if (matchesDeadlinePhrase(normalized, ['end of month', 'month end', 'eom'])) {
    return setDeadlineTime(endOfMonth(normalizedReference), 'eod')
  }

  const relativeMatch = normalized.match(/\b(?:in\s+)?(\d+)\s+(day|days|week|weeks|month|months)\b/)
  if (relativeMatch) {
    const amount = Number(relativeMatch[1])
    const unit = relativeMatch[2]

    if (unit.startsWith('day')) {
      return setDeadlineTime(addDays(normalizedReference, amount))
    }

    if (unit.startsWith('week')) {
      return setDeadlineTime(addDays(normalizedReference, amount * 7))
    }

    return setDeadlineTime(addMonths(normalizedReference, amount))
  }

  const weekdayMatch = normalized.match(/^(?:this\s+|by\s+)?(?:next\s+)?(sunday|monday|tuesday|wednesday|thursday|friday|saturday)$/)
  if (weekdayMatch) {
    const targetDay = WEEKDAY_INDEX[weekdayMatch[1]]
    const forceNextWeek = normalized.startsWith('next ')
    const resolved = nextWeekday(normalizedReference, targetDay, forceNextWeek)
    return setDeadlineTime(resolved)
  }

  const parsed = new Date(trimmed)
  if (!Number.isNaN(parsed.getTime())) {
    if (/^\d{4}-\d{2}-\d{2}$/.test(trimmed)) {
      return setDeadlineTime(parsed)
    }
    return parsed
  }

  return null
}
