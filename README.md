# ArchAI

## System Requirement

16G RAM is a minimum requirement to run hi-res layout extraction & OCR reliablely. If you don't know what this means, then 16G RAM is a minimum requirement.
80G of disk storage is also a minimum requirement.
You can use arbitarly number of CPU cores, but it depends on your demand for performance. The system can utilize multi-core CPU efficiently.
Linux should be used for deployment.

## Configuration

Before running for the first time, copy the example config files and fill in your credentials:

```bash
cp archai_backend/.env.example archai_backend/.env
cp archai_backend/s3.json.example archai_backend/s3.json
```

Make sure `S3_ACCESS_KEY` and `S3_SECRET_KEY` in `archai_backend/.env` match the credentials in `archai_backend/s3.json`.

## Deployment Note

Run the script `./run.sh prod` to start nginx, backend and frontend in one shot. To configure https, please modify the nginx config file.

You can also run `./archai_backend/run.sh prod` to start the backend, and `./archai_frontend/run.sh prod` to start the frontend seperately. You can then run `docker compose up -d` in the nginx directory to start nginx, or use a local-installed nginx.

## Development Note

Run the script `./run.sh dev` to start backend and frontend dev mode in one shot. In dev mode, any code changes will be auto-reloaded.

You need to enable all origin for the CORS, it can be found in `main.py`.
