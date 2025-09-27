import React from 'react'
import { X, Video } from 'lucide-react'
import { AssetFile, useAssetStore } from '@/store/assetStore'
import { truncateFilePath, formatFileSize, revealFileInExplorer } from '@/lib/utils'
import { useToast } from '@/hooks/use-toast'
import { cn } from '@/lib/utils'

interface AssetRowProps {
  asset: AssetFile
  isHighlighted?: boolean
}

export function AssetRow({ asset, isHighlighted = false }: AssetRowProps) {
  const { removeAsset, currentSearch } = useAssetStore()
  const { toast } = useToast()

  const handleDoubleClick = () => {
    const success = revealFileInExplorer(asset.filePath)
    if (!success) {
      toast({
        title: "File not found",
        description: "The file has been moved or deleted from its original location.",
        variant: "destructive"
      })
    }
  }

  const handleRemove = (event: React.MouseEvent) => {
    event.stopPropagation()
    removeAsset(asset.id)
  }

  const getStatusColor = (status: AssetFile['status']) => {
    switch (status) {
      case 'completed':
        return 'text-green-600'
      case 'failed':
        return 'text-red-600'
      case 'uploading':
      case 'indexing':
      case 'processing':
        return 'text-slate-600'
      default:
        return 'text-slate-600'
    }
  }

  const getStatusText = (status: AssetFile['status']) => {
    switch (status) {
      case 'uploading':
        return 'Uploading'
      case 'indexing':
        return 'Indexing'
      case 'processing':
        return 'Processing'
      case 'completed':
        return 'Done'
      case 'failed':
        return 'Failed'
      default:
        return 'Unknown'
    }
  }

  const isPulsing = ['uploading', 'indexing', 'processing'].includes(asset.status)

  return (
    <div
      className={cn(
        "flex items-center p-4 border-b border-slate-100 hover:bg-slate-50 cursor-pointer transition-colors group",
        isHighlighted && currentSearch && "bg-blue-50 border-blue-200"
      )}
      onDoubleClick={handleDoubleClick}
    >
      {/* File Icon */}
      <div className="flex-shrink-0 mr-3">
        <Video className="h-5 w-5 text-slate-400" />
      </div>

      {/* File Info */}
      <div className="flex-1 min-w-0">
        <div className="flex items-center justify-between">
          <div className="min-w-0 flex-1">
            <div className="relative">
              <p className="text-sm font-medium text-slate-900 truncate" title={asset.filePath}>
                {truncateFilePath(asset.filePath)}
              </p>
              {/* Hover tooltip with explanatory text */}
              <div className="pointer-events-none absolute left-0 top-full mt-1 hidden whitespace-pre-wrap rounded bg-slate-900 px-2 py-1 text-xs font-medium text-white shadow group-hover:block z-10 max-w-xs">
                This is a browser demo; the desktop app will allow you to view the full file path.
              </div>
            </div>
            <p className="text-xs text-slate-500 mt-1">
              {formatFileSize(asset.fileSize)}
            </p>
          </div>
          
          {/* Status */}
          <div className="flex items-center space-x-3">
            <span
              className={cn(
                "text-sm font-medium",
                getStatusColor(asset.status),
                isPulsing && "animate-pulse"
              )}
            >
              {getStatusText(asset.status)}
            </span>
            
            {/* Progress bar for uploading */}
            {asset.status === 'uploading' && asset.uploadProgress !== undefined && (
              <div className="w-16 h-1 bg-slate-200 rounded-full overflow-hidden">
                <div 
                  className="h-full bg-slate-600 transition-all duration-300"
                  style={{ width: `${asset.uploadProgress}%` }}
                />
              </div>
            )}

            {/* Remove button */}
            <button
              onClick={handleRemove}
              className="opacity-0 group-hover:opacity-100 transition-opacity p-1 hover:bg-slate-200 rounded"
              title="Remove from list"
            >
              <X className="h-4 w-4 text-slate-500 hover:text-red-500" />
            </button>
          </div>
        </div>
      </div>
    </div>
  )
}
