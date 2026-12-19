import { describe, expect, it } from 'vitest'
import { formatKm, formatMinutes, formatPercent } from './format'

describe('formatKm', () => {
  it('rounds to whole kilometres with a plain space', () => {
    expect(formatKm(134.4)).toBe('134 km')
    expect(formatKm(0)).toBe('0 km')
    expect(formatKm(134.5)).toBe('135 km')
  })
})

describe('formatPercent', () => {
  it('rounds to whole percent with a plain space', () => {
    expect(formatPercent(18.44)).toBe('18 %')
    expect(formatPercent(18.5)).toBe('19 %')
  })
})

describe('formatMinutes', () => {
  it('keeps minutes under an hour', () => {
    expect(formatMinutes(35)).toBe('35 min')
    expect(formatMinutes(0)).toBe('0 min')
  })

  it('drops the minutes part on a whole hour', () => {
    expect(formatMinutes(60)).toBe('1 h')
    expect(formatMinutes(120)).toBe('2 h')
  })

  it('pads the minutes part past an hour', () => {
    expect(formatMinutes(65)).toBe('1 h 05')
    expect(formatMinutes(125)).toBe('2 h 05')
  })
})
