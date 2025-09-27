import express from 'express'
import cors from 'cors'
import multer from 'multer'
import dotenv from 'dotenv'
import path from 'path'
import { AspectClient } from 'aspect-sdk'
import { mockAspectService } from './mockService'

// Load environment variables
dotenv.config({ path: path.join(__dirname, '../../.env.local') })

const applicationName = express()
const port = process.env.NODE_SERVER_PORT || 3001

// Check if we're in mock mode
const isMockMode = process.env.MOCK === 'true'

// Initialize Aspect SDK (only if not in mock mode)
let aspectClient: AspectClient | null = null
if (!isMockMode) {
  aspectClient = new AspectClient({
    apiKey: process.env.ASPECT_API_KEY!
  })
}

// In real mode, keep a mapping of assetId -> taskId for status polling
const realTaskIdByAssetId: Map<string, string> = new Map()

// Configure multer for file uploads
const upload = multer({
  storage: multer.memoryStorage(),
  limits: {
    fileSize: 5 * 1024 * 1024 * 1024 // 5GB limit
  }
})

// Middleware
applicationName.use(cors())
applicationName.use(express.json())

// Logging middleware
applicationName.use((req, res, next) => {
  console.log(`${new Date().toISOString()} - ${req.method} ${req.path}`)
  next()
})

// Health check endpoint
applicationName.get('/health', (req, res) => {
  res.json({ 
    status: 'ok', 
    service: 'dam-search-node', 
    mode: isMockMode ? 'mock' : 'real',
    timestamp: new Date().toISOString() 
  })
})

// Create index endpoint
applicationName.post('/create-index', async (req, res) => {
  try {
    const { name, description } = req.body

    console.log('Creating index:', { name, description, mode: isMockMode ? 'mock' : 'real' })

    let indexResponse: { id: string }
    if (isMockMode) {
      indexResponse = await mockAspectService.createIndex(
        name,
        description || `DAM Search Index - ${name}`
      )
    } else {
      if (!aspectClient) {
        throw new Error('Aspect SDK not initialized')
      }
      const created = await aspectClient.indexes.create({
        name,
        description: description || `DAM Search Index - ${name}`
      } as any)
      indexResponse = { id: (created as any).id }
    }

    console.log('Index created successfully:', indexResponse.id)

    res.json({
      indexId: indexResponse.id,
      message: 'Index created successfully'
    })
  } catch (error) {
    console.error('Error creating index:', error)
    res.status(500).json({
      error: 'Failed to create index',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Upload asset endpoint
applicationName.post('/upload', upload.single('file'), async (req, res) => {
  try {
    if (!req.file) {
      return res.status(400).json({ error: 'No file provided' })
    }

    const { indexId, assetId } = req.body

    if (!indexId) {
      return res.status(400).json({ error: 'Index ID required' })
    }

    console.log('Uploading asset:', {
      fileName: req.file.originalname,
      fileSize: req.file.size,
      indexId,
      assetId,
      mode: isMockMode ? 'mock' : 'real'
    })

    let assetResponse: { id: string, taskId?: string } | { assetId: string, taskId?: string }
    if (isMockMode) {
      assetResponse = await mockAspectService.createAsset(indexId, req.file.originalname)
    } else {
      if (!aspectClient) {
        throw new Error('Aspect SDK not initialized')
      }
      // Upload asset to Aspect
      const created = await aspectClient.assets.create({
        indexId,
        name: req.file.originalname,
        file: req.file.buffer as any,
        saveOriginal: true,
        features: ['transcription', 'embedding'] as any
      })
      assetResponse = { assetId: (created as any).assetId ?? (created as any).id, taskId: (created as any).taskId }
      // Track task for status polling
      if ((assetResponse as any).assetId && (assetResponse as any).taskId) {
        realTaskIdByAssetId.set((assetResponse as any).assetId, (assetResponse as any).taskId as string)
      }
    }

    const realAssetId = (assetResponse as any).assetId ?? (assetResponse as any).id
    console.log('Asset uploaded successfully:', realAssetId)

    res.json({
      aspectAssetId: realAssetId,
      message: 'Asset uploaded successfully'
    })
  } catch (error) {
    console.error('Error uploading asset:', error)
    res.status(500).json({
      error: 'Failed to upload asset',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Get asset status endpoint
applicationName.get('/status/:indexId/:assetId', async (req, res) => {
  try {
    const { indexId, assetId } = req.params

    console.log('Checking asset status:', { indexId, assetId, mode: isMockMode ? 'mock' : 'real' })

    let assetStatus: any
    if (isMockMode) {
      assetStatus = await mockAspectService.getAssetStatus(indexId, assetId)
    } else {
      if (!aspectClient) {
        throw new Error('Aspect SDK not initialized')
      }
      // Map assetId -> taskId and fetch task status
      const taskId = realTaskIdByAssetId.get(assetId)
      if (!taskId) {
        return res.status(404).json({ error: 'Task not found for asset', assetId })
      }
      const task = await aspectClient.tasks.get(taskId)
      assetStatus = {
        status: (task as any).status ?? ((task as any).features ? 'processing' : 'unknown'),
        progress: (task as any).progress ?? undefined,
        tasks: (task as any).features ?? []
      }
    }

    console.log('Asset status retrieved:', assetStatus)

    res.json({
      status: assetStatus.status,
      progress: assetStatus.progress,
      tasks: assetStatus.tasks
    })
  } catch (error) {
    console.error('Error getting asset status:', error)
    res.status(500).json({
      error: 'Failed to get asset status',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Search endpoint
applicationName.post('/search', async (req, res) => {
  try {
    const { query, indexId } = req.body

    if (!query || !indexId) {
      return res.status(400).json({ error: 'Query and index ID required' })
    }

    console.log('Searching assets:', { query, indexId, mode: isMockMode ? 'mock' : 'real' })

    let searchResults: any
    if (isMockMode) {
      searchResults = await mockAspectService.search(indexId, query)
    } else {
      if (!aspectClient) {
        throw new Error('Aspect SDK not initialized')
      }
      searchResults = await (aspectClient.search as any).query({
        indexId,
        query,
        limit: 50
      })
    }

    const assetIds = isMockMode 
      ? searchResults.results?.map((result: any) => result.assetId ?? result.asset_id ?? result.id) || []
      : searchResults.results?.map((result: any) => result.assetId ?? result.asset_id ?? result.id) || []

    console.log('Search completed:', {
      query,
      resultsCount: assetIds.length
    })

    res.json({
      query,
      assetIds,
      total: searchResults.total || 0
    })
  } catch (error) {
    console.error('Error searching assets:', error)
    res.status(500).json({
      error: 'Failed to search assets',
      details: error instanceof Error ? error.message : 'Unknown error'
    })
  }
})

// Error handling middleware
applicationName.use((error: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', error)
  res.status(500).json({
    error: 'Internal server error',
    message: error.message
  })
})

// 404 handler
applicationName.use((req, res) => {
  res.status(404).json({ error: 'Endpoint not found' })
})

// Start server
applicationName.listen(port, () => {
  console.log(`DAM Search Node.js server running on port ${port}`)
  console.log(`Mode: ${isMockMode ? 'MOCK' : 'REAL'}`)
  console.log(`Health check: http://localhost:${port}/health`)
  
  if (!isMockMode && !process.env.ASPECT_API_KEY) {
    console.warn('WARNING: ASPECT_API_KEY not found in environment variables')
  }
  
  if (isMockMode) {
    console.log('Running in MOCK mode - no Aspect SDK required')
  }
})
