import { describe, it, expect } from 'vitest'
import { hashingOps } from '../src/lib/operations/hashing.js'
import { utilityOps } from '../src/lib/operations/utility.js'
import { toBytes, bytesToText } from '../src/lib/bytes.js'

const hashById = Object.fromEntries(hashingOps.map((o) => [o.id, o]))
const utilById = Object.fromEntries(utilityOps.map((o) => [o.id, o]))

describe('hashing ops', () => {
  it('md5 of "abc"', () => {
    expect(bytesToText(hashById['md5'].run(toBytes('abc'), {}))).toBe('900150983cd24fb0d6963f7d28e17f72')
  })
  it('sha1 of "abc"', () => {
    expect(bytesToText(hashById['sha1'].run(toBytes('abc'), {}))).toBe('a9993e364706816aba3e25717850c26c9cd0d89d')
  })
  it('sha256 of "abc"', () => {
    expect(bytesToText(hashById['sha256'].run(toBytes('abc'), {})))
      .toBe('ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad')
  })
})

describe('utility ops', () => {
  it('reverses bytes', () => {
    expect(bytesToText(utilById['reverse'].run(toBytes('abc'), {}))).toBe('cba')
  })
  it('uppercases / lowercases', () => {
    expect(bytesToText(utilById['to-upper'].run(toBytes('aBc'), {}))).toBe('ABC')
    expect(bytesToText(utilById['to-lower'].run(toBytes('aBc'), {}))).toBe('abc')
  })
  it('find/replace', () => {
    expect(bytesToText(utilById['find-replace'].run(toBytes('a-b-c'), { find: '-', replace: '_' }))).toBe('a_b_c')
  })
})
