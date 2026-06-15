import { encodingOps } from './encoding.js'
import { cryptoOps } from './crypto.js'
import { compressionOps } from './compression.js'
import { hashingOps } from './hashing.js'
import { utilityOps } from './utility.js'

export const operations = [
  ...encodingOps, ...cryptoOps, ...compressionOps, ...hashingOps, ...utilityOps,
]

export const opById = Object.fromEntries(operations.map((o) => [o.id, o]))
