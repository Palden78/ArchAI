# ArchAI

ArchAI is a full-stack archaeological research and education assistant built around retrieval-augmented generation (RAG) and tool-calling agents. It lets researchers and students upload excavation reports and literature, extract structured metadata, query artifact finding records in natural language, and chat with sources using streaming reasoning traces and citations.

## Features

- **Document Ingestion & RAG** — Upload `.zip` archives of PDFs to S3-compatible storage (SeaweedFS), run OCR via Unstructured/Tesseract, chunk documents, and index embeddings in ChromaDB.
- **Automated Metadata Extraction** — Parses PDFs with GROBID (TEI XML) and extracts `sites`, `period`, `cultures`, and `excavation_context` using an LLM.
- **Structured Findings Search** — Converts natural-language questions about artifact records (materials, categories, UTM coordinates, context, weight, volume, dates) into safe, read-only SQL queries against PostgreSQL (`find_record`).
- **Multi-Model Agent Chat** — Supports DeepSeek V4 and Qwen3.6 models with streaming responses, reasoning panels, tool execution traces, and inline citations.
- **Web Search Fallback** — Integrates Tavily for live web lookup when information is not present in indexed document stores.
- **Document Store Management** — Organize uploaded PDFs into scoped document stores, search chunks directly, and bind stores to conversations.

## Screenshots

### Create a Scoped Document Store

Create focused collections for a research topic so retrieval stays within the most relevant archaeological literature.

![Create a document store for Sasanian and Parthian archaeology](docs/screenshots/create-document-store.png)

### Upload and Process Archaeological Literature

Queue multiple ZIP archives for ingestion, then track the resulting documents and their processing status in the selected store.

![Queue multiple ZIP archives for document ingestion](docs/screenshots/bulk-document-upload.png)

![Processed documents linked to a document store](docs/screenshots/processed-document-store.png)

### Ask Citation-Grounded Questions

Search the indexed literature in natural language and inspect the source text and extracted metadata behind an answer.

![A literature answer with its citation metadata open](docs/screenshots/cited-literature-answer.png)

### Query Structured Finding Records

Ask natural-language questions about archaeological finding records and receive readable answers backed by database results.

![Natural-language queries over structured archaeological finding records](docs/screenshots/structured-findings-query.png)

## Tech Stack

| Layer | Technologies |
| --- | --- |
| Frontend | Next.js 15, React 19, TypeScript, Tailwind CSS, Radix UI, Zustand |
| Backend | FastAPI, Python 3.12, LangChain, SQLAlchemy, Loguru, `uv` |
| Data & Storage | PostgreSQL 18, ChromaDB, SeaweedFS (S3 API) |
| Document Processing | GROBID, Unstructured, PyMuPDF, Tesseract OCR |
| Reverse Proxy | Nginx (production mode) |

## Repository Structure

```text
ArchAI/
├── archai_backend/      # FastAPI service, LangChain agent, SQL schema, Docker setup
├── archai_frontend/     # Next.js web interface
├── nginx/               # Reverse proxy configuration for production
└── run.sh               # Convenience script to start dev or prod stacks
```

## System Requirements

- **Docker** and **Docker Compose**
- **16 GB RAM minimum** for OCR, layout extraction, and GROBID (GROBID alone is capped at 2 GB)
- **80 GB disk storage** recommended
- Multi-core CPU recommended; **Linux** is recommended for production deployment

## Configuration

Before starting the app for the first time, copy the example config files and fill in your credentials:

```bash
cp archai_backend/.env.example archai_backend/.env
cp archai_backend/s3.json.example archai_backend/s3.json
```

Key values to set in `archai_backend/.env`:

- `POSTGRES_PASSWORD` and matching `POSTGRES_URL`
- `JWT_SECRET_KEY` — generate a strong random secret (e.g., `openssl rand -hex 32`)
- `INVITATION_CODE` — required when registering new user accounts
- `FINDING_API_KEY` — API key for the `POST /finding/create` integration endpoint
- `S3_ACCESS_KEY` and `S3_SECRET_KEY` — must match the credentials in `archai_backend/s3.json`
- LLM & search keys: `OPENAI_API_KEY`, `OPENAI_API_BASE`, `OPENAI_MODEL`, `DASH_SCOPE_API_KEY`, `TAVILY_API_KEY`

> Never commit `archai_backend/.env` or `archai_backend/s3.json`. Both are excluded by `.gitignore`.

## Getting Started

### Development Mode

Starts the backend, frontend, PostgreSQL, SeaweedFS, ChromaDB, and GROBID with hot reload enabled (Nginx is skipped in dev mode):

```bash
./run.sh dev
```

On the first run, Docker will pull the base images and build the backend and frontend dev containers. This can take several minutes.

| Service | Local URL / Port | Notes |
| --- | --- | --- |
| Frontend | http://localhost:3000 | Talks directly to the backend on port `23330` |
| Backend API docs | http://localhost:23330/docs | FastAPI interactive OpenAPI UI |
| GROBID health | http://localhost:8070/api/isalive | Returns `true` when ready |
| PostgreSQL | `127.0.0.1:5433` | Maps to container port `5432` to avoid conflicts with local Postgres |

Database tables and migrations are applied automatically on backend startup.

> **Note:** `archai_backend/Dockerfile.dev` installs base `tesseract-ocr` (English). The production `Dockerfile` also installs Armenian (`hye`), French (`fra`), German (`deu`), and Russian (`rus`) language packs.

### Create the S3 Bucket (First Run Only)

The upload service expects the configured bucket (`S3_BUCKET_NAME`, default `archai-bucket`) to already exist in SeaweedFS. Create it once after the stack is up:

```bash
docker exec archai_backend python -c "
from repository.s3.boto3Client import getS3Client, BUCKET
s3 = getS3Client()
s3.create_bucket(Bucket=BUCKET)
print('Created bucket:', BUCKET)
"
```

### Basic Usage Workflow

1. **Register** at `http://localhost:3000/register` using the `INVITATION_CODE` set in `archai_backend/.env`.
2. **Sign in** at `http://localhost:3000/signin`.
3. **Upload documents** at **Upload files** (`/workspace/bucketUpload`) as a **`.zip` archive containing `.pdf` file(s)**. The zip filename becomes the collection name.
4. **Process files** under **Manage files** (`/workspace/files`) to run OCR, GROBID metadata extraction, and ChromaDB embedding. Wait until status reaches `COMPLETED`.
5. **Create a document store** and attach your uploaded PDFs.
6. **Start a conversation** linked to one or more document stores and ask questions about the documents or finding records.

### Production Mode

Builds production images and starts Nginx on port `80` in front of the frontend and backend:

```bash
./run.sh prod
```

- Edit `nginx/nginx.conf` to configure HTTPS and your domain name.
- Restrict `allow_origins` in `archai_backend/main.py` to your production origin(s).

### Running Services Separately

You can also manage each component independently:

```bash
./archai_backend/run.sh dev    # or prod
./archai_frontend/run.sh dev   # or prod
cd nginx && docker compose up -d
```

## Stopping & Cleaning Up

Stop and remove all containers (preserves local data under `archai_backend/data/`):

```bash
docker compose -f archai_frontend/docker-compose.yml -f archai_frontend/docker-compose.dev.yml down --remove-orphans
docker compose -f archai_backend/docker-compose.yml -f archai_backend/docker-compose.dev.yml down --remove-orphans

# If you started production mode (Nginx):
docker compose -f nginx/docker-compose.yml down --remove-orphans
```

Optionally remove the shared network and locally built images:

```bash
docker network rm archai_network
docker rmi archai-backend:dev archai-frontend:dev
```

To wipe all persisted local data (PostgreSQL, SeaweedFS, ChromaDB, logs):

```bash
rm -rf archai_backend/data
```

## Logs & Troubleshooting

- **Tail logs:** `docker logs -f archai_backend` or `docker logs -f archai_frontend`
- **Backend log files:** `archai_backend/data/logs/`
- **Port conflict on 5432:** PostgreSQL is already mapped to host port `5433` (`127.0.0.1:5433:5432`) in `archai_backend/docker-compose.yml`. Change the left side of that mapping if `5433` is also taken.
- **Check container status:** `docker ps --filter "name=archai_"`
