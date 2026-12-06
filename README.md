# Simulation AI Cost Explorer

A small Vercel SA take-home demo for **client-level AI cost attribution**.

Finance question this answers:

> How much model spend did Client A generate across providers?

## Why this exists

A simulation company uses multiple model providers. Engineering should not rewrite pipelines just so Finance can allocate spend. This demo shows Vercel **augmenting and connecting** an existing stack:

- External Postgres keeps client/project ownership
- AI SDK + AI Gateway send one tagged representative request
- Custom Reporting returns filtered cost by client/model
- Specialized simulation/GPU work stays outside Vercel

Synthetic clients only: Acme / Globex. No real customer data.

## Proven before the UI

Proof scripts validated the hard path first:

1. `npm run proof:request` — tagged Gateway request
2. `npm run proof:report` — generation lookup + Custom Reporting
3. `npm run proof:separation` — Acme vs Globex separation

Evidence lives in `notes/validation-log.md`.

## Local setup

1. Copy env file:

```bash
cp .env.example .env
```

2. Set:
   - `AI_GATEWAY_API_KEY`
   - `DATABASE_URL` (external Postgres, e.g. Neon)

3. Install and prepare DB:

```bash
npm install
npm run db:push
npm run db:seed
```

4. Run the app:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).

## Demo flow

1. Select Acme/warehouse or Globex/assembly-line from Postgres
2. Choose an allowlisted model
3. Run one tagged request
4. Refresh the client cost report
5. If the report is empty, treat it as **pending ingestion**, not `$0`

## Product choices

| Primitive | Role |
| --- | --- |
| Next.js on Vercel | UI + server routes |
| AI SDK | Representative generation |
| AI Gateway | Shared endpoint, tags, Custom Reporting |
| External Postgres | Existing-world client/project source of truth |

Preview Deployments can isolate later validation traffic. Workflows/Sandbox are intentionally out of MVP scope.

## Out of scope

- Production invoice reconciliation
- Hard spend caps / budgets
- Real robotics simulation
- Native Gemini compatibility proxy
- Real customer data
