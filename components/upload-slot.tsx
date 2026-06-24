"use client"

import { useId, useRef, useState, type DragEvent } from "react"
import { ImageIcon, Upload, X } from "lucide-react"
import { cn } from "@/lib/utils"
import { validateImageFile } from "@/lib/validation"

interface UploadSlotProps {
  index: number
  label: string
  file: File | null
  previewUrl: string | null
  error: string | null
  disabled?: boolean
  onSelect: (index: number, file: File) => void
  onError: (index: number, message: string) => void
  onRemove: (index: number) => void
}

export function UploadSlot({
  index,
  label,
  file,
  previewUrl,
  error,
  disabled,
  onSelect,
  onError,
  onRemove,
}: UploadSlotProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [isDragging, setIsDragging] = useState(false)
  const inputId = useId()

  function handleFiles(files: FileList | null) {
    const picked = files?.[0]
    if (!picked) return
    const message = validateImageFile(picked)
    if (message) {
      onError(index, message)
      return
    }
    onSelect(index, picked)
  }

  function handleDrop(e: DragEvent<HTMLLabelElement>) {
    e.preventDefault()
    setIsDragging(false)
    if (disabled) return
    handleFiles(e.dataTransfer.files)
  }

  const hasImage = Boolean(previewUrl)

  return (
    <div className="flex flex-col gap-1.5">
      <div className="flex items-center justify-between">
        <span className="text-xs font-medium text-muted-foreground">{label}</span>
        {hasImage && !disabled && (
          <button
            type="button"
            onClick={() => onRemove(index)}
            className="inline-flex items-center gap-1 text-xs text-muted-foreground transition-colors hover:text-foreground"
          >
            <X className="size-3" aria-hidden="true" />
            Remove
          </button>
        )}
      </div>

      <label
        htmlFor={inputId}
        onDragOver={(e) => {
          e.preventDefault()
          if (!disabled) setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        aria-invalid={Boolean(error)}
        className={cn(
          "group relative flex aspect-[4/3] cursor-pointer items-center justify-center overflow-hidden rounded-md border border-dashed border-border bg-muted/40 transition-colors",
          "hover:border-foreground/40 hover:bg-muted",
          isDragging && "border-foreground bg-muted",
          error && "border-destructive/60",
          disabled && "pointer-events-none opacity-60",
          hasImage && "border-solid",
        )}
      >
        {hasImage ? (
          <>
            {/* Preview of the locally selected image */}
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src={previewUrl as string} alt={`Preview of ${label}`} className="size-full object-cover" />
            <span className="absolute inset-x-0 bottom-0 flex items-center gap-1.5 bg-background/80 px-2 py-1 text-[11px] text-muted-foreground backdrop-blur-sm">
              <ImageIcon className="size-3 shrink-0" aria-hidden="true" />
              <span className="truncate">{file?.name}</span>
            </span>
          </>
        ) : (
          <div className="flex flex-col items-center gap-1.5 px-3 text-center">
            <Upload className="size-5 text-muted-foreground" aria-hidden="true" />
            <span className="text-xs text-muted-foreground">
              Drop or <span className="font-medium text-foreground">browse</span>
            </span>
          </div>
        )}

        <input
          id={inputId}
          ref={inputRef}
          type="file"
          accept="image/jpeg,image/png,image/webp"
          className="sr-only"
          disabled={disabled}
          onChange={(e) => {
            handleFiles(e.target.files)
            // allow re-selecting the same file later
            e.target.value = ""
          }}
        />
      </label>

      {error ? (
        <p role="alert" className="text-[11px] text-destructive">
          {error}
        </p>
      ) : (
        <p className="text-[11px] text-muted-foreground/70">JPEG, PNG, WebP · max 10MB</p>
      )}
    </div>
  )
}
