import { gunzipSync, gzipSync } from 'fflate'
import { MAX_PLAINTEXT_BYTES } from './envelope'
import { StegoError } from './errors'

const GZIP_FOOTER_BYTES = 8

export interface CompressionResult {
  bytes: Uint8Array
  compressed: boolean
}

export function maybeCompress(source: Uint8Array): CompressionResult {
  const compressed = gzipSync(source, { level: 6, mtime: 0 })
  if (source.length - compressed.length < 32) {
    return { bytes: source, compressed: false }
  }
  return { bytes: compressed, compressed: true }
}

function declaredSize(source: Uint8Array): number {
  if (source.length < GZIP_FOOTER_BYTES) throw new StegoError('INVALID_PAYLOAD')
  return new DataView(
    source.buffer,
    source.byteOffset + source.length - 4,
    4,
  ).getUint32(0, true)
}

export function decompress(source: Uint8Array): Uint8Array {
  // The gzip footer drives fflate's output allocation, so reject an oversized
  // declared length before it is used to size a buffer.
  if (declaredSize(source) > MAX_PLAINTEXT_BYTES) throw new StegoError('INVALID_PAYLOAD')

  let result: Uint8Array
  try {
    result = gunzipSync(source)
  } catch {
    throw new StegoError('INVALID_PAYLOAD')
  }

  if (result.length > MAX_PLAINTEXT_BYTES) throw new StegoError('INVALID_PAYLOAD')
  return result
}
