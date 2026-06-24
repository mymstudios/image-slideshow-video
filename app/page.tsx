import Link from "next/link"
import { FileJson } from "lucide-react"

import { SlideshowGenerator } from "@/components/slideshow-generator"

export default function Page() {
  return (
    <main className="mx-auto flex min-h-screen w-full max-w-5xl flex-col px-4 py-10 sm:px-6 sm:py-14">
      <header className="flex flex-col gap-4 border-b border-border pb-8 sm:flex-row sm:items-end sm:justify-between">
        <div className="space-y-2">
          <p className="font-mono text-xs uppercase tracking-[0.2em] text-muted-foreground">
            FFmpeg / Ken Burns
          </p>
          <h1 className="text-pretty text-3xl font-semibold tracking-tight sm:text-4xl">
            Slideshow Video Generator
          </h1>
          <p className="max-w-2xl text-pretty leading-relaxed text-muted-foreground">
            Upload four images and render a 12-second 1080p MP4 with smooth Ken
            Burns pan-and-zoom motion and crossfade transitions between every
            frame.
          </p>
        </div>
        <Link
          href="/api/docs"
          target="_blank"
          className="inline-flex items-center gap-2 self-start border border-border px-3 py-2 font-mono text-xs uppercase tracking-wider text-foreground transition-colors hover:bg-accent hover:text-accent-foreground"
        >
          <FileJson className="size-4" aria-hidden="true" />
          API Docs
        </Link>
      </header>

      <SlideshowGenerator />
    </main>
  )
}
