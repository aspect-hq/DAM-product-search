"""Mock service to simulate Aspect SDK functionality"""

import asyncio
import random
import time
from datetime import datetime
from typing import Dict, List, Optional
from dataclasses import dataclass, field


@dataclass
class MockAsset:
    id: str
    name: str
    index_id: str
    status: str  # 'uploading' | 'indexing' | 'processing' | 'completed' | 'failed'
    created_at: datetime
    completed_at: Optional[datetime] = None


@dataclass
class MockIndex:
    id: str
    name: str
    description: str
    created_at: datetime


class MockAspectService:
    def __init__(self):
        self.assets: Dict[str, MockAsset] = {}
        self.indices: Dict[str, MockIndex] = {}

    def _generate_id(self) -> str:
        """Generate a fake ID that looks realistic"""
        timestamp = int(time.time() * 1000)
        random_part = ''.join(random.choices('abcdefghijklmnopqrstuvwxyz0123456789', k=9))
        return f"mock_{timestamp}_{random_part}"

    async def create_index(self, name: str, description: str) -> Dict[str, str]:
        """Create a mock index"""
        # Simulate network delay
        await asyncio.sleep(0.5)

        index_id = self._generate_id()
        mock_index = MockIndex(
            id=index_id,
            name=name,
            description=description,
            created_at=datetime.now()
        )

        self.indices[index_id] = mock_index
        print(f"Mock: Created index {index_id}")

        return {"id": index_id}

    async def create_asset(self, index_id: str, name: str) -> Dict[str, str]:
        """Create a mock asset"""
        # Simulate upload time (3 seconds)
        await asyncio.sleep(3.0)

        asset_id = self._generate_id()
        mock_asset = MockAsset(
            id=asset_id,
            name=name,
            index_id=index_id,
            status="indexing",  # Start with indexing after upload
            created_at=datetime.now()
        )

        self.assets[asset_id] = mock_asset
        print(f"Mock: Created asset {asset_id} in index {index_id}")

        # Start the mock processing pipeline
        asyncio.create_task(self._simulate_processing(asset_id))

        return {"id": asset_id}

    async def _simulate_processing(self, asset_id: str):
        """Simulate the processing pipeline"""
        asset = self.assets.get(asset_id)
        if not asset:
            return

        # Indexing phase (5 seconds)
        await asyncio.sleep(5.0)
        asset.status = "processing"
        print(f"Mock: Asset {asset_id} moved to processing")

        # Processing phase (5 seconds after indexing)
        await asyncio.sleep(5.0)
        asset.status = "completed"
        asset.completed_at = datetime.now()
        print(f"Mock: Asset {asset_id} completed processing")

    async def get_asset_status(self, index_id: str, asset_id: str) -> Dict:
        """Get asset status"""
        # Simulate network delay
        await asyncio.sleep(0.1)

        asset = self.assets.get(asset_id)
        if not asset:
            raise Exception(f"Asset {asset_id} not found")

        print(f"Mock: Retrieved status for asset {asset_id}: {asset.status}")

        return {
            "status": asset.status,
            "progress": 100 if asset.status == "completed" else 50,
            "tasks": [
                {"name": "transcription", "status": asset.status},
                {"name": "embedding", "status": asset.status},
                {"name": "scene_detect", "status": asset.status}
            ]
        }

    async def search(self, index_id: str, query: str) -> Dict:
        """Mock search functionality"""
        # Simulate network delay
        await asyncio.sleep(0.8)

        # Get all completed assets for this index
        index_assets = [
            asset for asset in self.assets.values()
            if asset.index_id == index_id and asset.status == "completed"
        ]

        if not index_assets:
            print(f'Mock: No completed assets found for search query: "{query}"')
            return {"results": [], "total": 0}

        # Randomly select up to 3 assets
        shuffled = index_assets.copy()
        random.shuffle(shuffled)
        selected_assets = shuffled[:min(3, len(index_assets))]

        results = [{"asset_id": asset.id} for asset in selected_assets]

        print(f'Mock: Search for "{query}" returned {len(results)} results')

        return {
            "results": results,
            "total": len(results)
        }

    def get_all_assets(self) -> List[MockAsset]:
        """Get all assets (for debugging)"""
        return list(self.assets.values())

    def clear_all(self):
        """Clear all data (for session refresh)"""
        self.assets.clear()
        self.indices.clear()
        print("Mock: Cleared all data")


# Global instance
mock_aspect_service = MockAspectService()
