// Split on spaces, underscores, hyphens, and camelCase boundaries into words.
function words(input) {
  return input
    .replace(/([A-Z]+)([A-Z][a-z])/g, '$1 $2')
    .replace(/([a-z0-9])([A-Z])/g, '$1 $2')
    .split(/[\s_\-./]+/)
    .filter(Boolean)
}

export function convertCases(input) {
  const w = words(input)
  const lower = w.map((x) => x.toLowerCase())
  if (w.length === 0) {
    return { camelCase: '', snake_case: '', PascalCase: '', 'kebab-case': '',
             UPPER_CASE: '', 'lower case': '', 'Title Case': '' }
  }
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1)
  return {
    camelCase: lower.map((x, i) => (i === 0 ? x : cap(x))).join(''),
    snake_case: lower.join('_'),
    PascalCase: lower.map(cap).join(''),
    'kebab-case': lower.join('-'),
    UPPER_CASE: lower.join('_').toUpperCase(),
    'lower case': lower.join(' '),
    'Title Case': lower.map(cap).join(' '),
  }
}
