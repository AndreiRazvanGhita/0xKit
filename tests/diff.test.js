import { describe, it, expect } from 'vitest'
import { diffLines, diffWords, summarize } from '../src/tools/diff/logic.js'

describe('diffLines', () => {
  it('marks identical text as all equal', () => {
    const ops = diffLines('a\nb', 'a\nb')
    expect(ops).toEqual([
      { type: 'eq', text: 'a' },
      { type: 'eq', text: 'b' },
    ])
  })

  it('detects an added line', () => {
    const ops = diffLines('a\nc', 'a\nb\nc')
    expect(ops).toEqual([
      { type: 'eq', text: 'a' },
      { type: 'add', text: 'b' },
      { type: 'eq', text: 'c' },
    ])
  })

  it('detects a removed line', () => {
    const ops = diffLines('a\nb\nc', 'a\nc')
    expect(ops).toEqual([
      { type: 'eq', text: 'a' },
      { type: 'del', text: 'b' },
      { type: 'eq', text: 'c' },
    ])
  })

  it('summarizes counts', () => {
    const ops = diffLines('a\nb', 'a\nc')
    expect(summarize(ops)).toEqual({ added: 1, removed: 1 })
  })
})

describe('diffWords', () => {
  it('diffs at the word level', () => {
    const ops = diffWords('the quick fox', 'the slow fox')
    const added = ops.filter((o) => o.type === 'add').map((o) => o.text)
    const removed = ops.filter((o) => o.type === 'del').map((o) => o.text)
    expect(added).toContain('slow')
    expect(removed).toContain('quick')
  })
})
