import { spawn } from "node:child_process"
import { chmodSync, statSync } from "node:fs"
import ffmpegStatic from "ffmpeg-static"

// ---------------------------------------------------------------------------
// Slideshow timing
//
// 4 images, total ~12s. Each Ken Burns clip is N frames long; adjacent clips
// crossfade with `xfade`, and the crossfade duration is overlapped into the
// per-clip timing so the final length stays ~12s:
//
//   total = 4 * clipDuration - 3 * transition
//         = 4 * (113/30)      - 3 * 1   = 12.07s  (~12s)
// ---------------------------------------------------------------------------
export const FPS = 30
export const CLIP_FRAMES = 113 // frames per image (~3.77s)
export const CLIP_DURATION = CLIP_FRAMES / FPS
export const TRANSITION = 1 // crossfade duration in seconds
export const OUTPUT_WIDTH = 1920
export const OUTPUT_HEIGHT = 1080
// Intermediate upscale before zoompan — gives sub-pixel-smooth motion.
const ZOOM_SOURCE = "2560:1440"

// Per-image Ken Burns motion. `on` is the cumulative output-frame index, so the
// zoom/pan accumulates smoothly. Crops always stay inside the frame (zoom >= 1),
// so there are never black borders regardless of source aspect ratio.
const LAST = CLIP_FRAMES - 1
const MOTIONS = [
  // 1: slow zoom-in, centered
  { z: `min(1+0.0015*on,1.5)`, x: `iw/2-(iw/zoom/2)`, y: `ih/2-(ih/zoom/2)` },
  // 2: zoom-in while panning left -> right
  { z: `min(1+0.0015*on,1.5)`, x: `(iw-iw/zoom)*on/${LAST}`, y: `ih/2-(ih/zoom/2)` },
  // 3: zoom-in while panning top -> bottom
  { z: `min(1+0.0015*on,1.5)`, x: `iw/2-(iw/zoom/2)`, y: `(ih-ih/zoom)*on/${LAST}` },
  // 4: slightly faster zoom-in, centered
  { z: `min(1+0.0018*on,1.5)`, x: `iw/2-(iw/zoom/2)`, y: `ih/2-(ih/zoom/2)` },
]

function ffmpegBinary(): string {
  const bin = ffmpegStatic as unknown as string | null
  if (!bin) {
    throw new Error("ffmpeg-static binary path could not be resolved")
  }
  // Defensive: make sure the downloaded binary is executable.
  try {
    chmodSync(bin, 0o755)
  } catch {
    // ignore — may already have correct perms / read-only fs
  }
  return bin
}

/**
 * Build the FFmpeg `-filter_complex` graph for the 4-image Ken Burns slideshow.
 */
function buildFilterComplex(): string {
  const parts: string[] = []

  for (let i = 0; i < 4; i++) {
    const m = MOTIONS[i]
    parts.push(
      `[${i}:v]` +
        // Cover-fit to 1920x1080 (crop, no distortion), then upscale for smooth zoompan
        `scale=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT}:force_original_aspect_ratio=increase,` +
        `crop=${OUTPUT_WIDTH}:${OUTPUT_HEIGHT},setsar=1,scale=${ZOOM_SOURCE},` +
        `zoompan=z='${m.z}':x='${m.x}':y='${m.y}':d=1:s=${OUTPUT_WIDTH}x${OUTPUT_HEIGHT}:fps=${FPS},` +
        `trim=duration=${CLIP_DURATION.toFixed(4)},setpts=PTS-STARTPTS,fps=${FPS},setsar=1,format=yuv420p[v${i}]`,
    )
  }

  // Chain crossfades. offset_i = (i+1) * (clipDuration - transition)
  const off = (i: number) => ((i + 1) * (CLIP_DURATION - TRANSITION)).toFixed(4)
  parts.push(`[v0][v1]xfade=transition=fade:duration=${TRANSITION}:offset=${off(0)}[x1]`)
  parts.push(`[x1][v2]xfade=transition=fade:duration=${TRANSITION}:offset=${off(1)}[x2]`)
  parts.push(`[x2][v3]xfade=transition=fade:duration=${TRANSITION}:offset=${off(2)},format=yuv420p[out]`)

  return parts.join(";")
}

/**
 * Render the Ken Burns slideshow MP4.
 *
 * @param inputPaths exactly 4 absolute paths to source images (in order)
 * @param outputPath absolute path for the resulting MP4
 */
export function renderSlideshow(inputPaths: string[], outputPath: string): Promise<void> {
  if (inputPaths.length !== 4) {
    return Promise.reject(new Error(`Expected 4 images, received ${inputPaths.length}`))
  }

  const filterComplex = buildFilterComplex()
  const args: string[] = []

  for (const p of inputPaths) {
    args.push("-loop", "1", "-framerate", String(FPS), "-t", CLIP_DURATION.toFixed(4), "-i", p)
  }

  args.push(
    "-filter_complex",
    filterComplex,
    "-map",
    "[out]",
    "-r",
    String(FPS),
    "-c:v",
    "libx264",
    "-preset",
    "veryfast",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    "-y",
    outputPath,
  )

  return new Promise<void>((resolve, reject) => {
    const proc = spawn(ffmpegBinary(), args, { stdio: ["ignore", "ignore", "pipe"] })

    let stderr = ""
    proc.stderr.on("data", (chunk) => {
      stderr += chunk.toString()
      // Keep the captured log bounded.
      if (stderr.length > 64_000) stderr = stderr.slice(-64_000)
    })

    proc.on("error", (err) => {
      reject(new Error(`Failed to start FFmpeg: ${err.message}`))
    })

    proc.on("close", (code) => {
      if (code === 0) {
        try {
          if (statSync(outputPath).size > 0) return resolve()
          reject(new Error("FFmpeg produced an empty output file"))
        } catch {
          reject(new Error("FFmpeg output file was not created"))
        }
      } else {
        // Log full details server-side only; callers surface a safe message.
        console.error("[v0] FFmpeg failed with code", code, "\n", stderr.slice(-4000))
        reject(new Error(`FFmpeg exited with code ${code}`))
      }
    })
  })
}
