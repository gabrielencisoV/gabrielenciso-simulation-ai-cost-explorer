# Scripts

Proof scripts for the AI Gateway attribution path live here.

## Why these exist

Before building a dashboard, we prove the data path:

1. `proof:request` — send one tagged model request
2. `proof:report` — look up that request's cost and the filtered client/project report
3. `proof:separation` — send a second client and verify reports stay separate
4. `proof:separation-check` — rerun Acme vs Globex comparison without new spend

## Available

- `npm run proof:request`
- `PROOF_CLIENT=globex PROOF_PROJECT=assembly-line npm run proof:request`
- `npm run proof:report`
- `npm run proof:separation`
- `npm run proof:separation-check`

## Setup

1. Copy `.env.example` to `.env`
2. Set `AI_GATEWAY_API_KEY`
3. Run the proof scripts in order
