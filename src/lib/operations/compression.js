// Inflate via the native DecompressionStream (gzip / zlib / raw deflate). run()
// is async; the pipeline engine awaits operation results.
async function inflate(bytes, format) {
  const ds = new DecompressionStream(format)
  const stream = new Response(bytes).body.pipeThrough(ds)
  const buf = await new Response(stream).arrayBuffer()
  return new Uint8Array(buf)
}

export const compressionOps = [
  { id: 'gunzip', name: 'Gunzip', category: 'Compression', params: [], run: (b) => inflate(b, 'gzip') },
  { id: 'inflate-zlib', name: 'Inflate (zlib)', category: 'Compression', params: [], run: (b) => inflate(b, 'deflate') },
  { id: 'inflate-raw', name: 'Inflate (raw)', category: 'Compression', params: [], run: (b) => inflate(b, 'deflate-raw') },
]
