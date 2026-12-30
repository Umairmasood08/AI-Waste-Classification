import { useEffect, useRef, useState, type ReactNode, type Ref } from 'react'
import { ImagePlus, Trash2 } from 'lucide-react'
import { formats, limitMB } from '../services/image'

type Props = {
  file: File | null
  checking: boolean
  onFiles: (files: FileList) => void
  onRemove: () => void
  browseRef: Ref<HTMLButtonElement>
  overlay?: ReactNode
  previewAlt?: string
}

export function ImageInput({ file, checking, onFiles, onRemove, browseRef, overlay, previewAlt }: Props) {
  const picker = useRef<HTMLInputElement>(null)
  const [dragging, setDragging] = useState(false)
  const preview = useRef<HTMLImageElement>(null)
  useEffect(() => {
    if (!file || !preview.current) return
    const url = URL.createObjectURL(file)
    preview.current.src = url
    return () => URL.revokeObjectURL(url)
  }, [file])

  return (
    <div onDragOver={event => { event.preventDefault(); setDragging(true) }}
      onDragLeave={event => {
        if (!(event.relatedTarget instanceof Node && event.currentTarget.contains(event.relatedTarget))) setDragging(false)
      }}
      onDrop={event => {
        event.preventDefault()
        setDragging(false)
        onFiles(event.dataTransfer.files)
      }}
      className={dragging ? 'rounded-xl ring-4 ring-emerald-600' : ''}>
      <input type="file" hidden ref={picker} accept={formats.join(',')} onChange={event => {
        if (event.target.files?.length) onFiles(event.target.files)
        event.target.value = ''
      }} />
      {file ? (
        <>
          <div className="relative">
            <img ref={preview} alt={previewAlt ?? 'Selected waste photograph'}
              className={overlay === undefined ? 'h-64 w-full rounded-xl bg-[#f4f2eb] object-contain' : 'block h-auto w-full rounded-xl'} />
            {overlay}
          </div>
          <div className="mt-4 flex items-center justify-between gap-3 text-sm">
            <span className="break-all">{file.name}</span>
            <span className="shrink-0 font-mono">{file.size < 1024 ** 2
              ? Math.ceil(file.size / 1024) + ' KB' : (file.size / 1024 ** 2).toFixed(2) + ' MB'}</span>
          </div>
          <div className="mt-2 flex flex-wrap justify-between gap-2 text-sm font-semibold">
            <button ref={browseRef} className="min-h-11 cursor-pointer text-emerald-900 hover:underline" onClick={() => picker.current?.click()}>Replace image</button>
            <button className="flex min-h-11 cursor-pointer items-center gap-2 text-red-800 hover:underline" onClick={onRemove}><Trash2 size={16} />Remove</button>
          </div>
        </>
      ) : (
        <button ref={browseRef} onClick={() => picker.current?.click()}
          className="flex min-h-72 w-full cursor-pointer flex-col items-center justify-center gap-3 rounded-xl border border-dashed border-emerald-800/60 bg-[#f6f6ed] p-5 text-center hover:bg-emerald-50">
          <ImagePlus size={38} strokeWidth={1.4} />
          <span className="editorial text-2xl">{checking ? 'Checking image…' : 'Drop a photo here'}</span>
          <span className="text-sm">JPEG, PNG or WebP · Up to {limitMB} MB</span>
          <span className="mt-2 font-semibold text-emerald-800 underline underline-offset-4">Browse images</span>
        </button>
      )}
    </div>
  )
}
