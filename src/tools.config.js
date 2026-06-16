import { About } from './tools/about/About.jsx'
import { JsonFormatter } from './tools/json/JsonFormatter.jsx'
import { Base64 } from './tools/base64/Base64.jsx'
import { UrlCodec } from './tools/url/UrlCodec.jsx'
import { RegexTester } from './tools/regex/RegexTester.jsx'
import { Timestamp } from './tools/timestamp/Timestamp.jsx'
import { ColorConverter } from './tools/color/ColorConverter.jsx'
import { TextCase } from './tools/textcase/TextCase.jsx'
import { HashGenerator } from './tools/hash/HashGenerator.jsx'
import { Diff } from './tools/diff/Diff.jsx'
import { FileHash } from './tools/filehash/FileHash.jsx'
import { Jwt } from './tools/jwt/Jwt.jsx'
import { Cron } from './tools/cron/Cron.jsx'
import { Pipeline } from './tools/pipeline/Pipeline.jsx'
import { Cipher } from './tools/cipher/Cipher.jsx'
import { Xor } from './tools/xor/Xor.jsx'
import { FileInspect } from './tools/fileinspect/FileInspect.jsx'
import { HashId } from './tools/hashid/HashId.jsx'

// Single source of truth. Add a tool here (id, name, icon, component) and the
// sidebar, router, and search pick it up automatically.
export const tools = [
  { id: 'about', name: 'About', icon: 'ℹ', category: 'About', component: About },

  { id: 'pipeline', name: 'Pipeline', icon: '⛓', category: 'Pipeline', component: Pipeline },

  { id: 'json', name: 'JSON Formatter', icon: '{}', category: 'Convert & Format', component: JsonFormatter },
  { id: 'base64', name: 'Base64', icon: '64', category: 'Convert & Format', component: Base64 },
  { id: 'url', name: 'URL Encode', icon: '%', category: 'Convert & Format', component: UrlCodec },
  { id: 'timestamp', name: 'Timestamp', icon: '🕑', category: 'Convert & Format', component: Timestamp },
  { id: 'color', name: 'Color Converter', icon: '🎨', category: 'Convert & Format', component: ColorConverter },
  { id: 'textcase', name: 'Text Case', icon: 'Aa', category: 'Convert & Format', component: TextCase },

  { id: 'regex', name: 'Regex Tester', icon: '.*', category: 'Inspect & Test', component: RegexTester },
  { id: 'jwt', name: 'JWT Decoder', icon: '🔑', category: 'Inspect & Test', component: Jwt },
  { id: 'diff', name: 'Text Diff', icon: '±', category: 'Inspect & Test', component: Diff },
  { id: 'cron', name: 'Cron Explainer', icon: '⏲', category: 'Inspect & Test', component: Cron },

  { id: 'cipher', name: 'Cipher Solver', icon: '🔐', category: 'Crypto', component: Cipher },
  { id: 'xor', name: 'XOR Brute-Force', icon: '⊕', category: 'Crypto', component: Xor },

  { id: 'hash', name: 'Hash Generator', icon: '#', category: 'Hash', component: HashGenerator },
  { id: 'filehash', name: 'File Hash', icon: '⬚', category: 'Hash', component: FileHash },

  { id: 'fileinspect', name: 'File Inspector', icon: '🔎', category: 'Forensics', component: FileInspect },
  { id: 'hashid', name: 'Hash Identifier', icon: '❓', category: 'Forensics', component: HashId },
]
