import { toBytes, bytesToText } from '../bytes.js'

export const utilityOps = [
  {
    id: 'reverse', name: 'Reverse Bytes', category: 'Utility', params: [],
    run: (b) => { const o = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) o[i] = b[b.length - 1 - i]; return o },
  },
  { id: 'to-upper', name: 'To Uppercase', category: 'Utility', params: [], run: (b) => toBytes(bytesToText(b).toUpperCase()) },
  { id: 'to-lower', name: 'To Lowercase', category: 'Utility', params: [], run: (b) => toBytes(bytesToText(b).toLowerCase()) },
  {
    id: 'find-replace', name: 'Find / Replace', category: 'Utility',
    params: [{ name: 'find', type: 'string', default: '' }, { name: 'replace', type: 'string', default: '' }],
    run: (b, p) => toBytes(p.find ? bytesToText(b).split(p.find).join(p.replace ?? '') : bytesToText(b)),
  },
]
