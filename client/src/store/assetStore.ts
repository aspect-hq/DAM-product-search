import { create } from 'zustand'

export interface AssetFile {
  id: string
  fileName: string
  filePath: string
  fileSize: number
  status: 'uploading' | 'indexing' | 'processing' | 'completed' | 'failed'
  aspectAssetId?: string
  uploadProgress?: number
  createdAt: Date
  isHidden: boolean
}

export interface SearchResult {
  query: string
  assetIds: string[]
  timestamp: Date
}

interface AssetStoreState {
  assets: AssetFile[]
  currentSearch: SearchResult | null
  indexId: string | null
  sortBy: 'fileName' | 'uploadTime'
  sortOrder: 'asc' | 'desc'
  isUploading: boolean
  
  // Actions
  addAssets: (files: File[], predefinedIds?: string[]) => void
  updateAssetStatus: (assetId: string, status: AssetFile['status'], aspectAssetId?: string) => void
  updateUploadProgress: (assetId: string, progress: number) => void
  removeAsset: (assetId: string) => void
  setSearch: (query: string, assetIds: string[]) => void
  clearSearch: () => void
  setSorting: (sortBy: 'fileName' | 'uploadTime', sortOrder: 'asc' | 'desc') => void
  setIndexId: (indexId: string) => void
  setUploading: (isUploading: boolean) => void
  getAssetByPath: (filePath: string) => AssetFile | undefined
  getFilteredAssets: () => AssetFile[]
}

export const useAssetStore = create<AssetStoreState>((set, get) => ({
  assets: [],
  currentSearch: null,
  indexId: null,
  sortBy: 'uploadTime',
  sortOrder: 'desc',
  isUploading: false,

  addAssets: (files: File[], predefinedIds?: string[]) => {
    const newAssets: AssetFile[] = files.map((file, index) => ({
      id: predefinedIds?.[index] || crypto.randomUUID(),
      fileName: file.name,
      filePath: file.webkitRelativePath || file.name,
      fileSize: file.size,
      status: 'uploading',
      uploadProgress: 0,
      createdAt: new Date(),
      isHidden: false
    }))

    set(state => ({
      assets: [...state.assets, ...newAssets]
    }))
  },

  updateAssetStatus: (assetId: string, status: AssetFile['status'], aspectAssetId?: string) => {
    set(state => ({
      assets: state.assets.map(asset =>
        asset.id === assetId
          ? { ...asset, status, ...(aspectAssetId && { aspectAssetId }) }
          : asset
      )
    }))
  },

  updateUploadProgress: (assetId: string, progress: number) => {
    set(state => ({
      assets: state.assets.map(asset =>
        asset.id === assetId
          ? { ...asset, uploadProgress: progress }
          : asset
      )
    }))
  },

  removeAsset: (assetId: string) => {
    set(state => ({
      assets: state.assets.map(asset =>
        asset.id === assetId
          ? { ...asset, isHidden: true }
          : asset
      )
    }))
  },

  setSearch: (query: string, assetIds: string[]) => {
    set({
      currentSearch: {
        query,
        assetIds,
        timestamp: new Date()
      }
    })
  },

  clearSearch: () => {
    set({ currentSearch: null })
  },

  setSorting: (sortBy: 'fileName' | 'uploadTime', sortOrder: 'asc' | 'desc') => {
    set({ sortBy, sortOrder })
  },

  setIndexId: (indexId: string) => {
    set({ indexId })
  },

  setUploading: (isUploading: boolean) => {
    set({ isUploading })
  },

  getAssetByPath: (filePath: string) => {
    return get().assets.find(asset => asset.filePath === filePath && !asset.isHidden)
  },

  getFilteredAssets: () => {
    const { assets, currentSearch, sortBy, sortOrder } = get()
    
    // Filter out hidden assets
    let filteredAssets = assets.filter(asset => !asset.isHidden)
    
    // If there's a search, prioritize search results
    if (currentSearch) {
      // Only prioritize assets that are in the search results AND completed
      const searchedCompletedAssets = filteredAssets.filter(asset => 
        currentSearch.assetIds.includes(asset.aspectAssetId || '') && asset.status === 'completed'
      )
      const otherAssets = filteredAssets.filter(asset => 
        !(currentSearch.assetIds.includes(asset.aspectAssetId || '') && asset.status === 'completed')
      )
      
      return [...searchedCompletedAssets, ...otherAssets]
    }
    
    // Apply sorting
    return filteredAssets.sort((assetA, assetB) => {
      let comparison = 0
      
      if (sortBy === 'fileName') {
        comparison = assetA.fileName.localeCompare(assetB.fileName)
      } else {
        comparison = assetA.createdAt.getTime() - assetB.createdAt.getTime()
      }
      
      return sortOrder === 'asc' ? comparison : -comparison
    })
  }
}))
