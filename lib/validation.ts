// Shared validation rules for uploaded images.
// Used by both the client (for instant feedback) and the server (authoritative).

export const IMAGE_FIELDS = ["image1", "image2", "image3", "image4"] as const
export type ImageField = (typeof IMAGE_FIELDS)[number]

export const MAX_FILE_BYTES = 10 * 1024 * 1024 // 10MB per image
export const ACCEPTED_MIME_TYPES = ["image/jpeg", "image/png", "image/webp"] as const
export const ACCEPTED_EXTENSIONS = [".jpg", ".jpeg", ".png", ".webp"]

export function isAcceptedType(type: string): boolean {
  return (ACCEPTED_MIME_TYPES as readonly string[]).includes(type)
}

export function humanFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`
}

/**
 * Validate a single file's type and size.
 * Returns an error message string, or null when the file is acceptable.
 */
export function validateImageFile(file: { type: string; size: number; name?: string }): string | null {
  if (!isAcceptedType(file.type)) {
    return "Unsupported format. Use JPEG, PNG, or WebP."
  }
  if (file.size > MAX_FILE_BYTES) {
    return `File too large (max ${humanFileSize(MAX_FILE_BYTES)}).`
  }
  if (file.size === 0) {
    return "File appears to be empty."
  }
  return null
}

/**
 * Sniff the magic bytes of a buffer to confirm it is really a JPEG / PNG / WebP.
 * This is a server-side guard so a spoofed Content-Type can't reach FFmpeg.
 */
export function detectImageFormat(buffer: Buffer): "jpeg" | "png" | "webp" | null {
  if (buffer.length < 12) return null

  // JPEG: FF D8 FF
  if (buffer[0] === 0xff && buffer[1] === 0xd8 && buffer[2] === 0xff) {
    return "jpeg"
  }
  // PNG: 89 50 4E 47 0D 0A 1A 0A
  if (
    buffer[0] === 0x89 &&
    buffer[1] === 0x50 &&
    buffer[2] === 0x4e &&
    buffer[3] === 0x47 &&
    buffer[4] === 0x0d &&
    buffer[5] === 0x0a &&
    buffer[6] === 0x1a &&
    buffer[7] === 0x0a
  ) {
    return "png"
  }
  // WebP: "RIFF" .... "WEBP"
  if (
    buffer[0] === 0x52 &&
    buffer[1] === 0x49 &&
    buffer[2] === 0x46 &&
    buffer[3] === 0x46 &&
    buffer[8] === 0x57 &&
    buffer[9] === 0x45 &&
    buffer[10] === 0x42 &&
    buffer[11] === 0x50
  ) {
    return "webp"
  }
  return null
}
