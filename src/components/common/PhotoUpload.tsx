import { useRef } from 'react'

interface PhotoUploadProps {
  onUpload: (files: FileList) => void
  disabled?: boolean
}

export default function PhotoUpload({ onUpload, disabled }: PhotoUploadProps) {
  const inputRef = useRef<HTMLInputElement>(null)

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept="image/*"
        multiple
        className="hidden"
        onChange={(e) => {
          if (e.target.files) onUpload(e.target.files)
          e.target.value = ''
        }}
      />
      <button
        className="btn btn-icon"
        onClick={() => inputRef.current?.click()}
        disabled={disabled}
        title="Agregar foto"
      >
        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
          <rect x="3" y="3" width="18" height="18" rx="2" ry="2" />
          <circle cx="8.5" cy="8.5" r="1.5" />
          <polyline points="21 15 16 10 5 21" />
        </svg>
      </button>
    </>
  )
}
