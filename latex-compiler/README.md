# LaTeX Compiler Microservice (Render Free Docker Web Service)

Compiles LaTeX resumes (`pdflatex`) into Overleaf-identical PDFs over HTTP for JobPilot AI.

## Deploy on Render ($0 / month Free Tier)

1. Push this repo to GitHub.
2. In Render Dashboard: **New + → Web Service**.
3. Connect your repository and set:
   - **Root Directory**: `latex-compiler`
   - **Runtime**: `Docker`
   - **Instance Type**: `Free`
   - **Health Check Path**: `/health`
   - **Environment Variable** (recommended): `LATEX_COMPILER_SECRET=<any-random-string>`
4. Click **Create Web Service** and wait for the Docker build to finish.
5. Copy your Render service URL (e.g. `https://jobpilot-latex-compiler.onrender.com`) and set in JobPilot AI's `.env` (and Vercel Environment Variables):

```env
LATEX_COMPILER_URL=https://jobpilot-latex-compiler.onrender.com
LATEX_COMPILER_SECRET=<same-random-string>
```

> **Note about Render Free Tier:** Free services spin down after 15 minutes of inactivity. The first PDF compile after idle may take ~30–60s to wake the container, after which compiles take ~1 second.

## Test Locally with Docker

```bash
cd latex-compiler
docker build -t jobpilot-latex-compiler .
docker run -p 8080:8080 -e LATEX_COMPILER_SECRET=devsecret jobpilot-latex-compiler
```

Then set `LATEX_COMPILER_URL=http://localhost:8080` and `LATEX_COMPILER_SECRET=devsecret` in `.env`.
