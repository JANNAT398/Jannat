import React, { useRef, useState } from 'react'
import { Upload, Loader2 } from 'lucide-react'
import { uploadAdminImage } from '../../services/apiClient'
import { useAdmin } from '../../context/AdminContext'

interface ImageUploadButtonProps {
  onUploaded: (url: string) => void
  label?: string
  multiple?: boolean
}

export const ImageUploadButton: React.FC<ImageUploadButtonProps> = ({ onUploaded, label = 'Upload', multiple = false }) => {
  const inputRef = useRef<HTMLInputElement>(null)
  const [busy, setBusy] = useState(false)
  const { notify } = useAdmin()

  const handleFiles = async (files: FileList | null) => {
    if (!files || files.length === 0) return
    setBusy(true)
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith('image/')) throw new Error(`${file.name} is not an image`)
        if (file.size > 8 * 1024 * 1024) throw new Error(`${file.name} is larger than 8 MB`)
        onUploaded(await uploadAdminImage(file))
      }
      notify('success', files.length > 1 ? `${files.length} images uploaded` : 'Image uploaded')
    } catch (err) {
      notify('error', 'Upload failed', err instanceof Error ? err.message : 'Upload failed')
    } finally {
      setBusy(false)
      if (inputRef.current) inputRef.current.value = ''
    }
  }

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple={multiple}
        className="hidden"
        onChange={(e) => handleFiles(e.target.files)}
      />
      <button
        type="button"
        onClick={() => inputRef.current?.click()}
        disabled={busy}
        className="btn-secondary text-xs px-2.5 py-1.5"
      >
        {busy ? <Loader2 className="w-3.5 h-3.5 animate-spin" /> : <Upload className="w-3.5 h-3.5" />}
        <span>{busy ? 'Uploading…' : label}</span>
      </button>
    </>
  )
}
