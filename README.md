# DAM Search

A proof-of-concept application for video search and indexing using the [Aspect SDK](https://docs.aspect.inc/). This application allows users to upload video assets and search them using natural language queries.

## Features

- **Drag & Drop Upload**: Upload MP4 and MOV video files up to 5GB each
- **Natural Language Search**: Search your video library using descriptive queries
- **Real-time Status Updates**: Monitor upload progress and processing status
- **Asset Management**: View, sort, and manage your uploaded assets
- **Dual Server Implementation**: Choose between Node.js (Express) or Python (FastAPI) backends

## Prerequisites

Before you begin, ensure you have the following installed:

- **Node.js** (v18 or higher) and **yarn**
- **Python** (v3.9 or higher) and **uv** (recommended) or **pip**
- **Aspect API Key** - Get yours from the [Aspect Dashboard](https://playground.aspect.inc/api-keys)

## Getting Your Aspect API Key

1. Log into the [Aspect Dashboard](https://playground.aspect.inc/api-keys)
2. Navigate to API Keys in the left sidebar
3. Click Create New API Key
4. Give your key a descriptive name
5. Copy the key (it will only be shown once!)

## Project Structure

```
/
├── client/           # Next.js React application
├── server-node/      # Express.js server with Aspect SDK
├── server-python/    # FastAPI server with Aspect SDK
├── README.md         # This file
└── .env.example      # Environment variable template
```

## Setup Instructions

### 1. Environment Configuration

Copy the environment template and add your Aspect API key:

```bash
cp .env.example .env.local
```

Edit `.env.local` and configure your settings:

```env
# For real Aspect SDK usage
ASPECT_API_KEY=your_actual_api_key_here
NODE_SERVER_PORT=3001
PYTHON_SERVER_PORT=8002
NEXT_PUBLIC_API_URL=http://localhost:8002

# For demo/development without Aspect SDK
MOCK=false  # Set to 'true' to enable mock mode
```

### 2. Client Setup

Navigate to the client directory and install dependencies:

```bash
cd client
yarn install
```

Start the development server:

```bash
yarn dev
```

The client will be available at: http://localhost:3000

### 3. Server Setup

Choose either the Node.js or Python server (or set up both):

#### Option A: Node.js Server (Express)

```bash
cd server-node
npm install
npm run dev
```

The Node.js server will be available at: http://localhost:3001

#### Option B: Python Server (FastAPI)

Using uv (recommended):

```bash
cd server-python
# Install dependencies and run
uv run python main.py

# Or use the script entry point
uv run dam-search
```

Using traditional pip/venv:

```bash
cd server-python
python3 -m venv .venv
source .venv/bin/activate  # On Windows: .venv\Scripts\activate
pip install -e .
python main.py
```

The Python server will be available at: http://localhost:8002

## API Endpoints

Both servers provide the same REST API:

### Health Check
```
GET /health
```

Returns server status and mode information (real/mock).

### Create Index
```
POST /create-index
Content-Type: application/json

{
  "name": "My Index",
  "description": "Optional description"
}
```

### Upload Asset
```
POST /upload
Content-Type: multipart/form-data

- file: Video file (MP4/MOV)
- indexId: Index ID from create-index
- assetId: Unique asset identifier
```

### Get Asset Status
```
GET /status/{indexId}/{assetId}
```

### Search Assets
```
POST /search
Content-Type: application/json

{
  "query": "natural language search query",
  "indexId": "index_id_here"
}
```