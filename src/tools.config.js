import { About } from './tools/about/About.jsx'
import { Pipeline } from './tools/pipeline/Pipeline.jsx'
import { Cipher } from './tools/cipher/Cipher.jsx'
import { Xor } from './tools/xor/Xor.jsx'
import { Base64 } from './tools/base64/Base64.jsx'
import { UrlCodec } from './tools/url/UrlCodec.jsx'
import { FileInspect } from './tools/fileinspect/FileInspect.jsx'
import { HashId } from './tools/hashid/HashId.jsx'
import { FileHash } from './tools/filehash/FileHash.jsx'
import { HashGenerator } from './tools/hash/HashGenerator.jsx'
import { Jwt } from './tools/jwt/Jwt.jsx'
import { RegexTester } from './tools/regex/RegexTester.jsx'
import { Diff } from './tools/diff/Diff.jsx'
import { Timestamp } from './tools/timestamp/Timestamp.jsx'

// Single source of truth. Add a tool here (id, name, icon, category, component)
// and the sidebar, router, and search pick it up automatically.
// `icon` is a key into the line-icon set in `src/components/icons.jsx` (no emoji).
export const tools = [
  { id: 'about', name: 'About', icon: 'info', category: 'About', component: About },

  { id: 'pipeline', name: 'Pipeline', icon: 'pipeline', category: 'Pipeline', component: Pipeline },

  { id: 'cipher', name: 'Cipher Solver', icon: 'lock', category: 'Crypto', component: Cipher },
  { id: 'xor', name: 'XOR Brute-Force', icon: 'xor', category: 'Crypto', component: Xor },

  { id: 'base64', name: 'Base64', icon: 'code', category: 'Encoding', component: Base64 },
  { id: 'url', name: 'URL Encode', icon: 'link', category: 'Encoding', component: UrlCodec },

  { id: 'fileinspect', name: 'File Inspector', icon: 'search', category: 'Forensics', component: FileInspect },
  { id: 'hashid', name: 'Hash Identifier', icon: 'help', category: 'Forensics', component: HashId },
  { id: 'filehash', name: 'File Hash', icon: 'file', category: 'Forensics', component: FileHash },
  { id: 'hash', name: 'Hash Generator', icon: 'hash', category: 'Forensics', component: HashGenerator },

  { id: 'jwt', name: 'JWT Decoder', icon: 'key', category: 'Recon', component: Jwt },
  { id: 'regex', name: 'Regex Tester', icon: 'regex', category: 'Recon', component: RegexTester },
  { id: 'diff', name: 'Text Diff', icon: 'diff', category: 'Recon', component: Diff },
  { id: 'timestamp', name: 'Timestamp', icon: 'clock', category: 'Recon', component: Timestamp },
]
