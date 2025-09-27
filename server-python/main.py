from fastapi import FastAPI, UploadFile, File, Form, HTTPException, status
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import os
import logging
from datetime import datetime
from typing import Optional, Dict, Any
from dotenv import load_dotenv
from aspect_sdk import Aspect, AspectConfig, IndexCreateRequest, AssetCreateRequest
from pydantic import BaseModel
from mock_service import mock_aspect_service

# Load environment variables
load_dotenv("../.env.local")

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format='%(asctime)s - %(name)s - %(levelname)s - %(message)s'
)
logger = logging.getLogger(__name__)

# Initialize FastAPI application
applicationInstance = FastAPI(
    title="DAM Search Python Server",
    description="FastAPI server for DAM Search using Aspect SDK",
    version="1.0.0"
)

# Configure CORS
applicationInstance.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],  # In production, specify actual origins
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Check if we're in mock mode
isMockMode = os.getenv("MOCK", "false").lower() == "true"

# Initialize Aspect SDK (only if not in mock mode)
aspectApiKey = os.getenv("ASPECT_API_KEY")
aspectClient = None

if not isMockMode:
    if not aspectApiKey:
        logger.warning("ASPECT_API_KEY not found in environment variables")
        aspectClient = None
    else:
        aspectClient = Aspect(api_key=aspectApiKey, base_url="http://localhost:8000")

# Pydantic models for request validation
class CreateIndexRequest(BaseModel):
    name: str
    description: Optional[str] = None

class SearchRequest(BaseModel):
    query: str
    indexId: str

# Middleware for request logging
@applicationInstance.middleware("http")
async def log_requests(request, call_next):
    start_time = datetime.now()
    logger.info(f"{request.method} {request.url.path}")
    
    response = await call_next(request)
    
    process_time = datetime.now() - start_time
    logger.info(f"Request completed in {process_time.total_seconds():.3f}s")
    
    return response

# Health check endpoint
@applicationInstance.get("/health")
async def health_check():
    return {
        "status": "ok",
        "service": "dam-search-python",
        "mode": "mock" if isMockMode else "real",
        "timestamp": datetime.now().isoformat()
    }

# Create index endpoint
@applicationInstance.post("/create-index")
async def create_index(requestData: CreateIndexRequest):
    try:
        logger.info(f"Creating index: {requestData.name}, mode: {'mock' if isMockMode else 'real'}")

        if isMockMode:
            indexResponse = await mock_aspect_service.create_index(
                requestData.name,
                requestData.description or f"DAM Search Index - {requestData.name}"
            )
        else:
            if not aspectClient:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Aspect SDK not initialized - missing API key"
                )

            indexResponse = await aspectClient.create_index(
                name=requestData.name,
                description=requestData.description or f"DAM Search Index - {requestData.name}"
            )

        logger.info(f"Index created successfully: {indexResponse['id']}")

        return {
            "indexId": indexResponse["id"],
            "message": "Index created successfully"
        }
    except Exception as error:
        logger.error(f"Error creating index: {error}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to create index: {str(error)}"
        )

# Upload asset endpoint
@applicationInstance.post("/upload")
async def upload_asset(
    file: UploadFile = File(...),
    indexId: str = Form(...),
    assetId: str = Form(...)
):
    try:
        if not file:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail="No file provided"
            )

        # Read file content (only for real mode, mock doesn't need it)
        fileContent = None
        if not isMockMode:
            fileContent = await file.read()
        
        logger.info(f"Uploading asset: {file.filename}, indexId: {indexId}, mode: {'mock' if isMockMode else 'real'}")

        if isMockMode:
            assetResponse = await mock_aspect_service.create_asset(indexId, file.filename)
        else:
            if not aspectClient:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Aspect SDK not initialized - missing API key"
                )

            # Upload asset to Aspect
            assetResponse = await aspectClient.create_asset(
                index_id=indexId,
                name=file.filename,
                file_content=fileContent,
                options={
                    "proxy": True,
                    "preview": True,
                    "scene_detect": True,
                    "embedding": True,
                    "transcription": True
                }
            )

        asset_id = assetResponse["id"] if isMockMode else assetResponse.id
        logger.info(f"Asset uploaded successfully: {asset_id}")

        return {
            "aspectAssetId": asset_id,
            "message": "Asset uploaded successfully"
        }
    except Exception as error:
        logger.error(f"Error uploading asset: {error}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to upload asset: {str(error)}"
        )

# Get asset status endpoint
@applicationInstance.get("/status/{index_id}/{asset_id}")
async def get_asset_status(index_id: str, asset_id: str):
    try:
        logger.info(f"Checking asset status: indexId={index_id}, assetId={asset_id}, mode: {'mock' if isMockMode else 'real'}")

        if isMockMode:
            assetStatus = await mock_aspect_service.get_asset_status(index_id, asset_id)
        else:
            if not aspectClient:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Aspect SDK not initialized - missing API key"
                )

            assetStatus = await aspectClient.get_asset_status(
                index_id=index_id,
                asset_id=asset_id
            )

        logger.info(f"Asset status retrieved: {assetStatus}")

        return {
            "status": assetStatus["status"] if isMockMode else assetStatus.status,
            "progress": assetStatus["progress"] if isMockMode else assetStatus.progress,
            "tasks": assetStatus["tasks"] if isMockMode else assetStatus.tasks
        }
    except Exception as error:
        logger.error(f"Error getting asset status: {error}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to get asset status: {str(error)}"
        )

# Search endpoint
@applicationInstance.post("/search")
async def search_assets(requestData: SearchRequest):
    try:
        logger.info(f"Searching assets: query='{requestData.query}', indexId={requestData.indexId}, mode: {'mock' if isMockMode else 'real'}")

        if isMockMode:
            searchResults = await mock_aspect_service.search(requestData.indexId, requestData.query)
            assetIds = [result["asset_id"] for result in searchResults["results"]]
        else:
            if not aspectClient:
                raise HTTPException(
                    status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
                    detail="Aspect SDK not initialized - missing API key"
                )

            searchResults = await aspectClient.search(
                index_id=requestData.indexId,
                query=requestData.query,
                limit=50
            )
            assetIds = [result.asset_id for result in searchResults.results] if searchResults.results else []

        resultsCount = len(assetIds)
        logger.info(f"Search completed: query='{requestData.query}', results={resultsCount}")

        return {
            "query": requestData.query,
            "assetIds": assetIds,
            "total": searchResults["total"] if isMockMode else (searchResults.total or 0)
        }
    except Exception as error:
        logger.error(f"Error searching assets: {error}")
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Failed to search assets: {str(error)}"
        )

# Global exception handler
@applicationInstance.exception_handler(Exception)
async def global_exception_handler(request, exception):
    logger.error(f"Unhandled exception: {exception}")
    return JSONResponse(
        status_code=500,
        content={
            "error": "Internal server error",
            "message": str(exception)
        }
    )

def run_server():
    """Entry point for running the server with uv."""
    import uvicorn
    
    serverPort = int(os.getenv("PYTHON_SERVER_PORT", 8002))
    
    logger.info(f"Starting DAM Search Python server on port {serverPort}")
    logger.info(f"Mode: {'MOCK' if isMockMode else 'REAL'}")
    logger.info(f"Health check: http://localhost:{serverPort}/health")
    
    if not isMockMode and not aspectApiKey:
        logger.warning("WARNING: ASPECT_API_KEY not found in environment variables")
    
    if isMockMode:
        logger.info("Running in MOCK mode - no Aspect SDK required")
    
    uvicorn.run(
        "main:applicationInstance",
        host="0.0.0.0",
        port=serverPort,
        reload=True,
        log_level="info"
    )

if __name__ == "__main__":
    run_server()
