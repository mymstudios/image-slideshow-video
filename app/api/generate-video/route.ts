import { mkdtemp, rm, writeFile, readFile } from "node:fs/promises"
import { tmpdir } from "node:os"
import { join } from "node:path"
import { NextResponse } from "next/server"
import { renderSlideshow } from "@/lib/video"
import { IMAGE_FIELDS, MAX_FILE_BYTES, detectImageFormat, isAcceptedType } from "@/lib/validation"

// This route must run on the Node.js runtime — it spawns the FFmpeg binary and
// touches the filesystem, neither of which is available on the Edge runtime.
export const runtime = "nodejs"
export const dynamic = "force-dynamic"

// FFmpeg encoding of a 12s 1080p video is CPU-heavy and can take ~20-40s.
// We raise the route handler limit so it isn't killed mid-encode.
//
// NOTE: This 60s ceiling constrains where you can host this app. It works on
// Vercel Fluid/Pro functions (up to 800s) but exceeds the 10s/60s limits of
// some plans. For longer videos or constrained hosts, move encoding to a
// background job/queue and poll for the result instead of this synchronous flow.
export const maxDuration = 60

const FILE_EXT: Record<string, string> = {
  jpeg: "jpg",
  png: "png",
  webp: "webp",
}

export async function POST(request: Request) {
  let workDir: string | null = null

  try {
    let formData: FormData
    try {
      formData = await request.formData()
    } catch {
      return NextResponse.json(
        { error: "Invalid request. Expected multipart/form-data with 4 image fields." },
        { status: 400 },
      )
    }

    // ---- Validate presence + type + size of all 4 images -----------------
    const files: File[] = []
    for (const field of IMAGE_FIELDS) {
      const value = formData.get(field)

      if (!value || typeof value === "string") {
        return NextResponse.json({ error: `Missing required image field: "${field}".` }, { status: 400 })
      }
      const file = value as File

      if (file.size === 0) {
        return NextResponse.json({ error: `Image "${field}" is empty.` }, { status: 400 })
      }
      if (file.size > MAX_FILE_BYTES) {
        return NextResponse.json(
          { error: `Image "${field}" exceeds the ${MAX_FILE_BYTES / (1024 * 1024)}MB size limit.` },
          { status: 400 },
        )
      }
      if (!isAcceptedType(file.type)) {
        return NextResponse.json(
          { error: `Image "${field}" has an unsupported type. Allowed: JPEG, PNG, WebP.` },
          { status: 400 },
        )
      }
      files.push(file)
    }

    // ---- Persist to a temp dir, sniffing magic bytes before FFmpeg -------
    workDir = await mkdtemp(join(tmpdir(), "kenburns-"))
    const inputPaths: string[] = []

    for (let i = 0; i < files.length; i++) {
      const buffer = Buffer.from(await files[i].arrayBuffer())
      const format = detectImageFormat(buffer)
      if (!format) {
        return NextResponse.json(
          { error: `Image "${IMAGE_FIELDS[i]}" is not a valid JPEG, PNG, or WebP file.` },
          { status: 400 },
        )
      }
      const inputPath = join(workDir, `input${i}.${FILE_EXT[format]}`)
      await writeFile(inputPath, buffer)
      inputPaths.push(inputPath)
    }

    // ---- Encode ----------------------------------------------------------
    const outputPath = join(workDir, "slideshow.mp4")
    try {
      await renderSlideshow(inputPaths, outputPath)
    } catch (err) {
      // Detailed FFmpeg errors are logged inside renderSlideshow; keep the
      // client-facing message generic and safe.
      console.error("[v0] Video processing failed:", err)
      return NextResponse.json(
        { error: "Video processing failed. Please try different images and try again." },
        { status: 500 },
      )
    }

    const video = await readFile(outputPath)

    return new NextResponse(new Uint8Array(video), {
      status: 200,
      headers: {
        "Content-Type": "video/mp4",
        "Content-Length": String(video.length),
        "Content-Disposition": 'attachment; filename="slideshow.mp4"',
        "Cache-Control": "no-store",
      },
    })
  } catch (err) {
    console.error("[v0] Unexpected error in /api/generate-video:", err)
    return NextResponse.json({ error: "An unexpected server error occurred." }, { status: 500 })
  } finally {
    // Always clean up temp inputs + output, even on error.
    if (workDir) {
      rm(workDir, { recursive: true, force: true }).catch((err) =>
        console.error("[v0] Failed to clean up temp dir:", err),
      )
    }
  }
}

// Reject non-POST methods with a clear message.
export function GET() {
  return NextResponse.json(
    { error: "Method not allowed. Use POST with multipart/form-data (image1–image4)." },
    { status: 405, headers: { Allow: "POST" } },
  )
}
