// Mock service to simulate Aspect SDK functionality
export interface MockAsset {
  id: string
  name: string
  indexId: string
  status: 'uploading' | 'indexing' | 'processing' | 'completed' | 'failed'
  createdAt: Date
  completedAt?: Date
}

export interface MockIndex {
  id: string
  name: string
  description: string
  createdAt: Date
}

class MockAspectService {
  private assets: Map<string, MockAsset> = new Map()
  private indices: Map<string, MockIndex> = new Map()

  // Generate a fake ID that looks realistic
  private generateId(): string {
    return `mock_${Date.now()}_${Math.random().toString(36).substr(2, 9)}`
  }

  // Create a mock index
  async createIndex(name: string, description: string): Promise<{ id: string }> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 500))

    const indexId = this.generateId()
    const mockIndex: MockIndex = {
      id: indexId,
      name,
      description,
      createdAt: new Date()
    }

    this.indices.set(indexId, mockIndex)
    console.log(`Mock: Created index ${indexId}`)

    return { id: indexId }
  }

  // Create a mock asset
  async createAsset(indexId: string, name: string): Promise<{ id: string }> {
    // Simulate upload time (3 seconds)
    await new Promise(resolve => setTimeout(resolve, 3000))

    const assetId = this.generateId()
    const mockAsset: MockAsset = {
      id: assetId,
      name,
      indexId,
      status: 'indexing', // Start with indexing after upload
      createdAt: new Date()
    }

    this.assets.set(assetId, mockAsset)
    console.log(`Mock: Created asset ${assetId} in index ${indexId}`)

    // Start the mock processing pipeline
    this.simulateProcessing(assetId)

    return { id: assetId }
  }

  // Simulate the processing pipeline
  private async simulateProcessing(assetId: string) {
    const asset = this.assets.get(assetId)
    if (!asset) return

    // Indexing phase (5 seconds)
    setTimeout(() => {
      asset.status = 'processing'
      this.assets.set(assetId, asset)
      console.log(`Mock: Asset ${assetId} moved to processing`)
    }, 5000)

    // Processing phase (5 seconds after indexing)
    setTimeout(() => {
      asset.status = 'completed'
      asset.completedAt = new Date()
      this.assets.set(assetId, asset)
      console.log(`Mock: Asset ${assetId} completed processing`)
    }, 10000)
  }

  // Get asset status
  async getAssetStatus(indexId: string, assetId: string): Promise<{
    status: string
    progress?: number
    tasks?: any[]
  }> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 100))

    const asset = this.assets.get(assetId)
    if (!asset) {
      throw new Error(`Asset ${assetId} not found`)
    }

    console.log(`Mock: Retrieved status for asset ${assetId}: ${asset.status}`)

    return {
      status: asset.status,
      progress: asset.status === 'completed' ? 100 : 50,
      tasks: [
        { name: 'transcription', status: asset.status },
        { name: 'embedding', status: asset.status },
        { name: 'scene_detect', status: asset.status }
      ]
    }
  }

  // Mock search functionality
  async search(indexId: string, query: string): Promise<{
    results: Array<{ assetId: string }>
    total: number
  }> {
    // Simulate network delay
    await new Promise(resolve => setTimeout(resolve, 800))

    // Get all completed assets for this index
    const indexAssets = Array.from(this.assets.values())
      .filter(asset => asset.indexId === indexId && asset.status === 'completed')

    if (indexAssets.length === 0) {
      console.log(`Mock: No completed assets found for search query: "${query}"`)
      return { results: [], total: 0 }
    }

    // Randomly select up to 3 assets
    const shuffled = [...indexAssets].sort(() => 0.5 - Math.random())
    const selectedAssets = shuffled.slice(0, Math.min(3, indexAssets.length))

    const results = selectedAssets.map(asset => ({ assetId: asset.id }))

    console.log(`Mock: Search for "${query}" returned ${results.length} results`)

    return {
      results,
      total: results.length
    }
  }

  // Get all assets (for debugging)
  getAllAssets(): MockAsset[] {
    return Array.from(this.assets.values())
  }

  // Clear all data (for session refresh)
  clearAll(): void {
    this.assets.clear()
    this.indices.clear()
    console.log('Mock: Cleared all data')
  }
}

export const mockAspectService = new MockAspectService()
