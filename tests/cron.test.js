import { describe, it, expect } from 'vitest'
import { parseCron, describeCron, nextRuns } from '../src/tools/cron/logic.js'

describe('parseCron', () => {
  it('rejects wrong field counts', () => {
    expect(parseCron('* * *').ok).toBe(false)
  })
  it('parses */15 minutes', () => {
    const r = parseCron('*/15 * * * *')
    expect(r.ok).toBe(true)
    expect([...r.model.minute].sort((a, b) => a - b)).toEqual([0, 15, 30, 45])
  })
  it('parses named weekday ranges', () => {
    const r = parseCron('0 9 * * MON-FRI')
    expect(r.ok).toBe(true)
    expect([...r.model.dow].sort((a, b) => a - b)).toEqual([1, 2, 3, 4, 5])
  })
  it('errors on out-of-range values', () => {
    expect(parseCron('99 * * * *').ok).toBe(false)
  })
})

describe('nextRuns', () => {
  it('computes the next run at a fixed time', () => {
    const r = parseCron('30 2 * * *')
    const from = new Date('2026-06-14T00:00:00')
    const runs = nextRuns(r.model, from, 1)
    expect(runs[0].getHours()).toBe(2)
    expect(runs[0].getMinutes()).toBe(30)
  })
})

describe('describeCron', () => {
  it('describes a daily fixed time', () => {
    const r = parseCron('30 2 * * *')
    expect(describeCron(r.model)).toMatch(/02:30/)
  })
})
