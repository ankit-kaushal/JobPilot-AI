# JobPilot AI

Personal workspace that pulls frontend roles from public job APIs, scores them against your profile, and saves the ones that clear your match threshold. Dashboard numbers come from MongoDB. Company career pages are not scraped. Mark a role Applied after you send it.

## Setup

1. Copy `.env.example` to `.env`.
2. Set either `MONGODB_URI` or all of `DB_USERNAME`, `DB_PASSWORD`, `DB_CLUSTER`, and `DB_NAME`.
3. In MongoDB Atlas, allow this machine's IP address to connect to the cluster.
4. Install and seed:

```bash
npm install
npm run seed
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). The home page redirects to the dashboard.

`npm run db:check` prints collection counts. `npm test` runs the foundation tests.

## AI providers

Set `AI_PROVIDER` to `gemini`, `groq`, `ollama`, or `openai`. Gemini is the default. Groq and Ollama are used as backups only when they are configured. OpenAI is optional and is not called unless you select it or add it to `AI_FALLBACK_PROVIDERS`.

Set the model with `GEMINI_MODEL`, `GROQ_MODEL`, `OLLAMA_MODEL`, `OPENAI_MODEL`, or the shared `AI_MODEL`. The application does not choose a model id for you.

Ollama uses `OLLAMA_BASE_URL` and needs no API key, so the app can run local inference without paid credits. Provider keys are read only on the server. `GET /api/ai/status` reports which providers are ready and never returns a key.

Do not commit `.env`. API keys stay in environment variables.
