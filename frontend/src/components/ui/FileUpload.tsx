import { useRef, useState } from 'react'
import { cn } from '../../lib/cn'

interface FileUploadProps {
  accept?: string
  multiple?: boolean
  onFilesSelected?: (files: File[]) => void
  className?: string
  disabled?: boolean
}

export default function FileUpload({
  accept = '.pdf,.json,.csv,.doc,.docx',
  multiple = true,
  onFilesSelected,
  className,
  disabled = false,
}: FileUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)
  const [files, setFiles] = useState<File[]>([])
  const [isDragging, setIsDragging] = useState(false)

  const addFiles = (newFiles: File[]) => {
    const updatedFiles = multiple
      ? [...files, ...newFiles]
      : newFiles.slice(0, 1)

    setFiles(updatedFiles)
    onFilesSelected?.(updatedFiles)
  }

  const removeFile = (index: number) => {
    const updatedFiles = files.filter((_, i) => i !== index)
    setFiles(updatedFiles)
    onFilesSelected?.(updatedFiles)
  }

  const handleDrop = (event: React.DragEvent<HTMLDivElement>) => {
    event.preventDefault()
    setIsDragging(false)

    if (disabled) return

    addFiles(Array.from(event.dataTransfer.files))
  }

  return (
    <div className={cn('w-full space-y-4', className)}>
      <div
        onDragOver={(event) => {
          event.preventDefault()
          if (!disabled) setIsDragging(true)
        }}
        onDragLeave={() => setIsDragging(false)}
        onDrop={handleDrop}
        className={cn(
          'relative flex flex-col items-center justify-center',
          'rounded-lg border-2 border-dashed px-6 py-10 text-center',
          'transition-colors duration-200',
          isDragging
            ? 'border-sky bg-mint'
            : 'border-sage/60 bg-white',
          disabled && 'cursor-not-allowed opacity-50',
        )}
      >
        <input
          ref={inputRef}
          type="file"
          accept={accept}
          multiple={multiple}
          disabled={disabled}
          className="sr-only"
          onChange={(event) => {
            addFiles(Array.from(event.target.files ?? []))
            event.target.value = ''
          }}
        />

        <div className="mb-4 flex h-14 w-14 items-center justify-center rounded-full bg-mint text-3xl text-sage">
          ↑
        </div>

        <h3 className="text-xl font-normal text-sage">
          Drop your files here
        </h3>

        <p className="mt-2 text-sm text-ink/70">
          Or browse files from your device
        </p>

        <button
          type="button"
          disabled={disabled}
          onClick={() => inputRef.current?.click()}
          className="mt-5 rounded-md bg-sage px-5 py-2.5 text-sm font-medium text-white transition-colors hover:bg-sage-dark disabled:cursor-not-allowed"
        >
          Browse files
        </button>

        <p className="mt-4 text-xs text-ink/60">
          Supported files: PDF, JSON, CSV and Word documents
        </p>
      </div>

      {files.length > 0 && (
        <div className="space-y-2">
          <p className="text-sm font-semibold text-navy">
            Selected files ({files.length})
          </p>

          {files.map((file, index) => (
            <div
              key={`${file.name}-${index}`}
              className="flex items-center gap-3 rounded-md border border-navy/10 bg-white p-3"
            >
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-md bg-mint text-lg text-sage">
                ↗
              </div>

              <div className="min-w-0 flex-1">
                <p className="truncate text-sm font-medium text-sage">
                  {file.name}
                </p>
                <p className="text-xs text-ink/60">
                  {(file.size / 1024).toFixed(1)} KB
                </p>
              </div>

              <button
                type="button"
                onClick={() => removeFile(index)}
                aria-label={`Remove ${file.name}`}
                className="rounded-md px-3 py-1 text-lg text-flame hover:bg-flame/10"
              >
                ×
              </button>
            </div>
          ))}
        </div>
      )}
    </div>
  )
}