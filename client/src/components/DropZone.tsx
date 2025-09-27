import React, { useCallback, useState } from 'react'
import { Upload, AlertCircle } from 'lucide-react'
import { useAssetStore } from '@/store/assetStore'
import { isValidVideoFile } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface DropZoneProps {
  onFilesSelected: (files: File[]) => void
  isUploading?: boolean
}

const MAX_FILE_SIZE = 5 * 1024 * 1024 * 1024 // 5GB in bytes

export function DropZone({ onFilesSelected, isUploading = false }: DropZoneProps) {
  const [isDragOver, setIsDragOver] = useState<boolean>(false)
  const [dragCounter, setDragCounter] = useState<number>(0)
  const { getAssetByPath } = useAssetStore()
  const { toast } = useToast()

  const handleFiles = useCallback((files: File[]) => {
    const validFiles: File[] = []
    const errors: string[] = []

    files.forEach(file => {
      // Check if file already exists
      const existingAsset = getAssetByPath(file.webkitRelativePath || file.name)
      if (existingAsset) {
        errors.push(`${file.name} is already uploaded`)
        return
      }

      // Check file type
      if (!isValidVideoFile(file)) {
        errors.push(`${file.name} is not a supported video file (only MP4 and MOV are allowed)`)
        return
      }

      // Check file size
      if (file.size > MAX_FILE_SIZE) {
        errors.push(`${file.name} is too large (maximum 5GB allowed)`)
        return
      }

      validFiles.push(file)
    })

    // Show errors if any
    if (errors.length > 0) {
      toast({
        title: "Upload errors",
        description: errors.join(', '),
        variant: "destructive"
      })
    }

    // Process valid files
    if (validFiles.length > 0) {
      onFilesSelected(validFiles)
    }
  }, [getAssetByPath, onFilesSelected, toast])

  const handleDragEnter = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    setDragCounter(prev => prev + 1)
    if (event.dataTransfer.items && event.dataTransfer.items.length > 0) {
      setIsDragOver(true)
    }
  }, [])

  const handleDragLeave = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    setDragCounter(prev => {
      const newCounter = prev - 1
      if (newCounter === 0) {
        setIsDragOver(false)
      }
      return newCounter
    })
  }, [])

  const handleDragOver = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
  }, [])

  const handleDrop = useCallback((event: React.DragEvent) => {
    event.preventDefault()
    event.stopPropagation()
    setIsDragOver(false)
    setDragCounter(0)

    const files = Array.from(event.dataTransfer.files)
    handleFiles(files)
  }, [handleFiles])

  const handleFileInput = useCallback((event: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(event.target.files || [])
    handleFiles(files)
    // Reset input
    event.target.value = ''
  }, [handleFiles])

  return (
    <div className="relative w-full h-full">
      {/* Full screen drop overlay */}
      {isDragOver && (
        <div
          className="fixed inset-0 bg-slate-900/50 z-50 flex items-center justify-center"
          onDragEnter={handleDragEnter}
          onDragLeave={handleDragLeave}
          onDragOver={handleDragOver}
          onDrop={handleDrop}
        >
          <div className="bg-white rounded-lg p-8 shadow-lg border-2 border-dashed border-slate-300 max-w-md mx-4">
            <div className="text-center">
              <Upload className="h-12 w-12 text-slate-400 mx-auto mb-4" />
              <h3 className="text-lg font-medium text-slate-900 mb-2">
                Drop video files here
              </h3>
              <p className="text-sm text-slate-500">
                Upload MP4 and MOV files up to 5GB each
              </p>
            </div>
          </div>
        </div>
      )}

      {/* Main content area that accepts drops */}
      <div
        className={cn(
          "w-full h-full min-h-[400px] transition-colors",
          isDragOver && "bg-slate-50"
        )}
        onDragEnter={handleDragEnter}
        onDragLeave={handleDragLeave}
        onDragOver={handleDragOver}
        onDrop={handleDrop}
      >
        {/* Hidden file input */}
        <input
          type="file"
          multiple
          accept=".mp4,.mov,video/mp4,video/quicktime"
          onChange={handleFileInput}
          className="hidden"
          id="file-upload"
          disabled={isUploading}
        />

        {/* Upload prompt when no files */}
        <div className="flex items-center justify-center h-full">
          <div className="text-center p-8">
            <Upload className="h-16 w-16 text-slate-300 mx-auto mb-4" />
            <h2 className="text-xl font-medium text-slate-700 mb-2">
              Drag and drop video files anywhere
            </h2>
            <p className="text-slate-500 mb-4">
              Or{' '}
              <label
                htmlFor="file-upload"
                className="text-slate-600 hover:text-slate-900 cursor-pointer underline"
              >
                browse files
              </label>
            </p>
            <div className="flex items-center justify-center space-x-2 text-xs text-slate-400">
              <AlertCircle className="h-4 w-4" />
              <span>MP4 and MOV files only, max 5GB each</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  )
}
