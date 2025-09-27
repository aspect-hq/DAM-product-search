'use client'

import React, { useCallback, useEffect, useState } from 'react'
import { ArrowUpDown } from 'lucide-react'
import { SearchBar } from '@/components/SearchBar'
import { DropZone } from '@/components/DropZone'
import { AssetRow } from '@/components/AssetRow'
import { Button } from '@/components/ui/button'
import { useAssetStore } from '@/store/assetStore'
import { useToast } from '@/hooks/use-toast'

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3001'

export default function Home() {
  const [isSearching, setIsSearching] = useState<boolean>(false)
  const [pollingIntervals, setPollingIntervals] = useState<Map<string, ReturnType<typeof setTimeout>>>(new Map())
  const { toast } = useToast()
  
  const {
    assets,
    currentSearch,
    indexId,
    sortBy,
    sortOrder,
    isUploading,
    addAssets,
    updateAssetStatus,
    updateUploadProgress,
    setSearch,
    setSorting,
    setIndexId,
    setUploading,
    getFilteredAssets
  } = useAssetStore()

  // Create index on first upload
  const createIndex = async (): Promise<string> => {
    try {
      const response = await fetch(`${API_BASE_URL}/create-index`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          name: `DAM-Search-${Date.now()}`,
          description: 'DAM Search Index'
        })
      })

      if (!response.ok) {
        throw new Error('Failed to create index')
      }

      const data = await response.json()
      return data.indexId
    } catch (error) {
      console.error('Error creating index:', error)
      throw error
    }
  }

  // Upload asset to server
  const uploadAsset = async (file: File, assetId: string, currentIndexId: string) => {
    try {
      const formData = new FormData()
      formData.append('file', file)
      formData.append('indexId', currentIndexId)
      formData.append('assetId', assetId)

      const response = await fetch(`${API_BASE_URL}/upload`, {
        method: 'POST',
        body: formData
      })

      if (!response.ok) {
        throw new Error('Upload failed')
      }

      const data = await response.json()
      updateAssetStatus(assetId, 'processing', data.aspectAssetId)
      
      // Start polling for this asset
      startPolling(assetId, data.aspectAssetId, currentIndexId)
      
    } catch (error) {
      console.error('Upload error:', error)
      updateAssetStatus(assetId, 'failed')
      toast({
        title: "Upload failed",
        description: `Failed to upload ${file.name}`,
        variant: "destructive"
      })
    }
  }

  // Poll for asset status
  const pollAssetStatus = async (assetId: string, aspectAssetId: string, currentIndexId: string) => {
    try {
      const response = await fetch(`${API_BASE_URL}/status/${currentIndexId}/${aspectAssetId}`)
      
      if (!response.ok) {
        throw new Error('Failed to get status')
      }

      const data = await response.json()

      if (data.status === 'completed') {
        updateAssetStatus(assetId, 'completed')
        stopPolling(assetId)
      } else if (data.status === 'failed') {
        updateAssetStatus(assetId, 'failed')
        stopPolling(assetId)
      } else if (data.status === 'indexing') {
        updateAssetStatus(assetId, 'indexing')
        scheduleNextPoll(assetId, aspectAssetId, currentIndexId)
      } else {
        updateAssetStatus(assetId, 'processing')
        scheduleNextPoll(assetId, aspectAssetId, currentIndexId)
      }
    } catch (error) {
      console.error('Polling error:', error)
      updateAssetStatus(assetId, 'failed')
      stopPolling(assetId)
    }
  }

  const scheduleNextPoll = (assetId: string, aspectAssetId: string, currentIndexId: string) => {
    const timerId = setTimeout(() => {
      pollAssetStatus(assetId, aspectAssetId, currentIndexId)
    }, 5000)
    setPollingIntervals(prev => {
      const next = new Map(prev)
      next.set(assetId, timerId)
      return next
    })
  }

  const startPolling = (assetId: string, aspectAssetId: string, currentIndexId: string) => {
    // Trigger an immediate poll so status updates don't wait for the first delay
    pollAssetStatus(assetId, aspectAssetId, currentIndexId)
  }

  const stopPolling = (assetId: string) => {
    const timerId = pollingIntervals.get(assetId)
    if (timerId) {
      clearTimeout(timerId)
    }
    setPollingIntervals(prev => {
      const next = new Map(prev)
      next.delete(assetId)
      return next
    })
  }

  // Handle file upload
  const handleFilesSelected = useCallback(async (files: File[]) => {
    setUploading(true)
    
    try {
      // Create index if this is the first upload
      let currentIndexId = indexId
      if (!currentIndexId) {
        currentIndexId = await createIndex()
        setIndexId(currentIndexId)
      }

      // Generate asset IDs and add to store
      const assetIds = files.map(() => crypto.randomUUID())
      
      // Add assets to store with pre-generated IDs
      addAssets(files, assetIds)

      // Upload each file
      files.forEach((file, index) => {
        uploadAsset(file, assetIds[index], currentIndexId)
      })
      
    } catch (error) {
      console.error('Error handling files:', error)
      toast({
        title: "Upload failed",
        description: "Failed to start upload process",
        variant: "destructive"
      })
    } finally {
      setUploading(false)
    }
  }, [indexId, addAssets, setIndexId, setUploading, toast])

  // Handle search
  const handleSearch = async (query: string) => {
    if (!indexId) {
      toast({
        title: "No index available",
        description: "Please upload some files first",
        variant: "destructive"
      })
      return
    }

    setIsSearching(true)
    
    try {
      const response = await fetch(`${API_BASE_URL}/search`, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
        },
        body: JSON.stringify({
          query,
          indexId
        })
      })

      if (!response.ok) {
        throw new Error('Search failed')
      }

      const data = await response.json()
      setSearch(query, data.assetIds || [])
      
    } catch (error) {
      console.error('Search error:', error)
      toast({
        title: "Search failed",
        description: "Failed to search assets",
        variant: "destructive"
      })
    } finally {
      setIsSearching(false)
    }
  }

  // Handle sorting toggle
  const handleSortToggle = () => {
    if (sortBy === 'fileName') {
      setSorting('uploadTime', sortOrder === 'asc' ? 'desc' : 'asc')
    } else {
      setSorting('fileName', sortOrder === 'asc' ? 'desc' : 'asc')
    }
  }

  // Cleanup polling on unmount
  useEffect(() => {
    return () => {
      pollingIntervals.forEach(interval => clearInterval(interval))
    }
  }, [pollingIntervals])

  const filteredAssets = getFilteredAssets()

  return (
    <div className="min-h-screen bg-slate-50">
      <div className="max-w-6xl mx-auto p-6">
        {/* Header */}
        <div className="mb-8 text-center">
          <h1 className="text-3xl font-bold text-slate-900 mb-2">DAM Search</h1>
          <p className="text-slate-600">Upload and search your video assets with natural language</p>
        </div>

        {/* Search Bar */}
        <div className="mb-8">
          <SearchBar onSearch={handleSearch} isLoading={isSearching} />
        </div>

        {/* Assets List */}
        <div className="bg-white rounded-lg shadow-sm border border-slate-200 overflow-hidden">
          {/* List Header */}
          {filteredAssets.length > 0 && (
            <div className="px-4 py-3 border-b border-slate-200 bg-slate-50 flex items-center justify-between">
              <div className="flex items-center space-x-2">
                <span className="text-sm font-medium text-slate-700">
                  {filteredAssets.length} asset{filteredAssets.length !== 1 ? 's' : ''}
                </span>
                {currentSearch && (
                  <span className="text-xs text-blue-600 bg-blue-100 px-2 py-1 rounded">
                    Search: "{currentSearch.query}"
                  </span>
                )}
              </div>
              
              <Button
                variant="ghost"
                size="sm"
                onClick={handleSortToggle}
                className="text-slate-600 hover:text-slate-900"
              >
                <ArrowUpDown className="h-4 w-4 mr-2" />
                Sort by {sortBy === 'fileName' ? 'Name' : 'Upload Time'} 
                ({sortOrder === 'asc' ? 'A-Z' : 'Z-A'})
              </Button>
            </div>
          )}

          {/* Assets */}
          {filteredAssets.length > 0 ? (
            <div className="divide-y divide-slate-100">
              {filteredAssets.map((asset) => (
                <AssetRow
                  key={asset.id}
                  asset={asset}
                  isHighlighted={
                    asset.status === 'completed' && (currentSearch?.assetIds.includes(asset.aspectAssetId || '') || false)
                  }
                />
              ))}
            </div>
          ) : (
            <DropZone
              onFilesSelected={handleFilesSelected}
              isUploading={isUploading}
            />
          )}
        </div>

        {/* Upload Area (when files exist) */}
        {filteredAssets.length > 0 && (
          <div className="mt-6 p-6 border-2 border-dashed border-slate-300 rounded-lg bg-white hover:bg-slate-50 transition-colors">
            <DropZone
              onFilesSelected={handleFilesSelected}
              isUploading={isUploading}
            />
          </div>
        )}
      </div>
    </div>
  )
}