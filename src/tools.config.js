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

// Single source of truth. Add a tool here (id, name, icon, component) and the
// sidebar, router, and search pick it up automatically.
export const tools = [
  { id: 'about', name: 'About', icon: 'ℹ', component: About },
  { id: 'json', name: 'JSON Formatter', icon: '{}', component: JsonFormatter },
  { id: 'base64', name: 'Base64', icon: '64', component: Base64 },
  { id: 'url', name: 'URL Encode', icon: '%', component: UrlCodec },
  { id: 'regex', name: 'Regex Tester', icon: '.*', component: RegexTester },
  { id: 'timestamp', name: 'Timestamp', icon: '🕑', component: Timestamp },
  { id: 'color', name: 'Color Converter', icon: '🎨', component: ColorConverter },
  { id: 'textcase', name: 'Text Case', icon: 'Aa', component: TextCase },
  { id: 'hash', name: 'Hash Generator', icon: '#', component: HashGenerator },
  { id: 'diff', name: 'Text Diff', icon: '±', component: Diff },
  { id: 'filehash', name: 'File Hash', icon: '⬚', component: FileHash },
  { id: 'jwt', name: 'JWT Decoder', icon: '🔑', component: Jwt },
  { id: 'cron', name: 'Cron Explainer', icon: '⏲', component: Cron },
]
