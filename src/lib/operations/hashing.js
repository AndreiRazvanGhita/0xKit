import { toBytes, bytesToText } from '../bytes.js'
import { md5 } from '../md5.js'
import { sha1 } from '../sha1.js'
import { sha256Hex } from '../sha256.js'

export const hashingOps = [
  { id: 'md5', name: 'MD5', category: 'Hashing', params: [], run: (b) => toBytes(md5(b)) },
  { id: 'sha1', name: 'SHA-1', category: 'Hashing', params: [], run: (b) => toBytes(sha1(b)) },
  { id: 'sha256', name: 'SHA-256', category: 'Hashing', params: [], run: (b) => toBytes(sha256Hex(b)) },
]
