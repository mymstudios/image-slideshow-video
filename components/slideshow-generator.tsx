"use client"

import { useCallback, useEffect, useRef, useState } from "react"
import { AlertCircle, Download, Film, Loader2, RotateCcw, Sparkles } from "lucide-react"
import { Button, buttonVariants } from "@/components/ui/button"
import { UploadSlot } from "@/components/upload-slot"
import { cn } from "@/lib/utils"
import { IMAGE_FIELDS } from "@/lib/validation"

type Status = "idle" | "rendering" | "done" | "error"

const SLOT_LABELS = ["Image 1", "Image 2", "Image 3", "Image 4"]
const EMPTY = <T,>(v: T): T[] => [v, v, v, v]

export function SlideshowGenerator() {
  const [files, setFiles] = useState<(File | null)[]>(EMPTY(null))
  const [previews, setPreviews] = useState<(string | null)[]>(EMPTY(null))
  const [slotErrors, setSlotErrors] = useState<(string | null)[]>(EMPTY(null))
  const [status, setStatus] = useState<Status>("idle")
  const [videoUrl, setVideoUrl] = useState<string | null>(null)
  const [formError, setFormError] = useState<string | null>(null)

  // Track object URLs so we can revoke them and avoid memory leaks.
  const previewUrlsRef = useRef<(string | null)[]>(EMPTY(null))
  const videoUrlRef = useRef<string | null>(null)

  useEffect(() => {
    return () => {
      previewUrlsRef.current.forEach((u) => u && URL.revokeObjectURL(u))
      if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current)
    }
  }, [])

  const handleSelect = useCallback((index: number, file: File) => {
    const url = URL.createObjectURL(file)
    setFiles((prev) => prev.map((f, i) => (i === index ? file : f)))
    setPreviews((prev) => {
      const old = prev[index]
      if (old) URL.revokeObjectURL(old)
      const next = prev.map((p, i) => (i === index ? url : p))
      previewUrlsRef.current = next
      return next
    })
    setSlotErrors((prev) => prev.map((e, i) => (i === index ? null : e)))
  }, [])

  const handleSlotError = useCallback((index: number, message: string) => {
    setSlotErrors((prev) => prev.map((e, i) => (i === index ? message : e)))
  }, [])

  const handleRemove = useCallback((index: number) => {
    setFiles((prev) => prev.map((f, i) => (i === index ? null : f)))
    setPreviews((prev) => {
      const old = prev[index]
      if (old) URL.revokeObjectURL(old)
      const next = prev.map((p, i) => (i === index ? null : p))
      previewUrlsRef.current = next
      return next
    })
    setSlotErrors((prev) => prev.map((e, i) => (i === index ? null : e)))
  }, [])

  const allPresent = files.every(Boolean)
  const isRendering = status === "rendering"

  function setVideo(url: string | null) {
    if (videoUrlRef.current) URL.revokeObjectURL(videoUrlRef.current)
    videoUrlRef.current = url
    setVideoUrl(url)
  }

  async function handleGenerate() {
    if (!allPresent || isRendering) return
    setFormError(null)
    setVideo(null)
    setStatus("rendering")

    try {
      const body = new FormData()
      files.forEach((file, i) => {
        if (file) body.append(IMAGE_FIELDS[i], file)
      })

      const res = await fetch("/api/generate-video", { method: "POST", body })

      if (!res.ok) {
        let message = "Something went wrong while generating your video."
        try {
          const data = await res.json()
          if (data?.error) message = data.error
        } catch {
          // non-JSON error body — keep generic message
        }
        setFormError(message)
        setStatus("error")
        return
      }

      const blob = await res.blob()
      setVideo(URL.createObjectURL(blob))
      setStatus("done")
    } catch {
      setFormError("Network error. Please check your connection and try again.")
      setStatus("error")
    }
  }

  function handleReset() {
    setStatus("idle")
    setFormError(null)
    setVideo(null)
  }

  return (
    <div className="flex flex-col gap-6">
      {/* Upload grid */}
      <section aria-label="Upload images" className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {SLOT_LABELS.map((label, i) => (
          <UploadSlot
            key={label}
            index={i}
            label={label}
            file={files[i]}
            previewUrl={previews[i]}
            error={slotErrors[i]}
            disabled={isRendering}
            onSelect={handleSelect}
            onError={handleSlotError}
            onRemove={handleRemove}
          />
        ))}
      </section>

      {/* Generate button + status */}
      <div className="flex flex-col gap-3">
        <Button size="lg" className="h-10 w-full" onClick={handleGenerate} disabled={!allPresent || isRendering}>
          {isRendering ? (
            <>
              <Loader2 className="size-4 animate-spin" aria-hidden="true" />
              Rendering video…
            </>
          ) : (
            <>
              <Sparkles className="size-4" aria-hidden="true" />
              Generate Video
            </>
          )}
        </Button>

        {!allPresent && status === "idle" && (
          <p className="text-center text-xs text-muted-foreground">Add all 4 images to enable generation.</p>
        )}

        {isRendering && (
          <p className="text-center text-xs text-muted-foreground" role="status" aria-live="polite">
            Encoding a 12-second 1080p slideshow with FFmpeg — this can take up to a minute.
          </p>
        )}

        {status === "error" && formError && (
          <div
            role="alert"
            className="flex items-start gap-2 rounded-md border border-destructive/40 bg-destructive/10 px-3 py-2 text-xs text-destructive"
          >
            <AlertCircle className="mt-0.5 size-3.5 shrink-0" aria-hidden="true" />
            <span>{formError}</span>
          </div>
        )}
      </div>

      {/* Result player */}
      {status === "done" && videoUrl && (
        <section aria-label="Generated video" className="flex flex-col gap-3 border-t border-border pt-6">
          <div className="flex items-center gap-2 text-sm font-medium">
            <Film className="size-4" aria-hidden="true" />
            Your slideshow is ready
          </div>
          <div className="overflow-hidden rounded-md border border-border bg-black">
            {/* eslint-disable-next-line jsx-a11y/media-has-caption */}
            <video src={videoUrl} controls autoPlay loop className="aspect-video w-full" />
          </div>
          <div className="flex flex-col gap-2 sm:flex-row">
            <a
              href={videoUrl}
              download="slideshow.mp4"
              className={cn(buttonVariants({ size: "lg" }), "h-10 flex-1")}
            >
              <Download className="size-4" aria-hidden="true" />
              Download MP4
            </a>
            <Button variant="outline" size="lg" className="h-10 sm:w-auto" onClick={handleReset}>
              <RotateCcw className="size-4" aria-hidden="true" />
              Start over
            </Button>
          </div>
        </section>
      )}
    </div>
  )
}
