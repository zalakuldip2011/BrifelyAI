import { parseDeadlineExpression } from '../../utils/deadline-parser'

function expectLocalDateParts(date: Date | null, year: number, monthIndex: number, day: number) {
  expect(date).not.toBeNull()
  expect(date?.getFullYear()).toBe(year)
  expect(date?.getMonth()).toBe(monthIndex)
  expect(date?.getDate()).toBe(day)
}

describe('parseDeadlineExpression', () => {
  const referenceDate = new Date('2026-04-17T12:00:00')

  it('converts tomorrow into the next calendar day', () => {
    const parsed = parseDeadlineExpression('tomorrow', referenceDate)
    expectLocalDateParts(parsed, 2026, 3, 18)
  })

  it('converts next week into a date seven days later', () => {
    const parsed = parseDeadlineExpression('by next week', referenceDate)
    expectLocalDateParts(parsed, 2026, 3, 24)
  })

  it('treats by week as end of this week', () => {
    const parsed = parseDeadlineExpression('by week', referenceDate)
    expectLocalDateParts(parsed, 2026, 3, 17)
  })

  it('resolves weekday names using the meeting date as reference', () => {
    const parsed = parseDeadlineExpression('Friday', referenceDate)
    expectLocalDateParts(parsed, 2026, 3, 17)
  })

  it('resolves next weekday to the following week', () => {
    const parsed = parseDeadlineExpression('next Friday', referenceDate)
    expectLocalDateParts(parsed, 2026, 3, 24)
  })

  it('resolves end of month correctly', () => {
    const parsed = parseDeadlineExpression('end of month', referenceDate)
    expectLocalDateParts(parsed, 2026, 3, 30)
  })

  it('resolves EOD to the same meeting day', () => {
    const parsed = parseDeadlineExpression('by EOD', referenceDate)
    expectLocalDateParts(parsed, 2026, 3, 17)
  })

  it('keeps explicit ISO dates intact', () => {
    const parsed = parseDeadlineExpression('2026-05-01', referenceDate)
    expectLocalDateParts(parsed, 2026, 4, 1)
  })

  it('returns null for unsupported strings', () => {
    expect(parseDeadlineExpression('tomorrow-ish', referenceDate)).toBeNull()
  })
})
