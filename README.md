# Simulation AI Cost Explorer

Client-level AI cost attribution for a multi-provider simulation company.

Finance question this answers:

> How much model spend did Client A generate across providers?

Every model request is tagged with its owning client and project **server-side**, so Finance can read spend per client from AI Gateway Custom Reporting — without rewriting simulation pipelines.

## Links

| Artifact | URL |
| --- | --- |
| Live demo | https://gabrielenciso-simulation-ai-cost-ex.playground-vercel.tools/ |
| Public repo | https://github.com/gabrielencisoV/gabrielenciso-simulation-ai-cost-explorer |
| Customer brief | https://simulation-ai-cost-explorer-brief-5ab6a079bce83dc0.v0.build/ |

Synthetic scenario only. Seeded clients: **Acme**, **Globex**, **Initech**, **Umbrella**.

## Problem

The customer is an anonymized simulation company. It runs specialized GPU workloads for enterprise clients and uses LLMs across multiple providers for scenarios, summaries, and analysis.

Current friction:

- Teams call several providers, each with its own billing console
- Usage is recorded per API key, not per end client or project
- Attributing a month of spend means an engineer joins logs to the ownership database by hand

Business consequence: opaque allocation, slow finance cycles, harder provider switches, weak margin visibility.

## Architecture

**Role: Augment + Connect** — not rip and replace.

Simulation workloads and ownership data stay where they are. Vercel adds one thin, tagged path so attribution moves out of engineering and into reporting.

| Plane | Where it lives | Why |
| --- | --- | --- |
| Client / project ownership | External Postgres (Neon) | Existing-world source of truth; Vercel connects, does not become CRM |
| Explorer UI + API | Next.js on Vercel | Resolves ownership server-side; browser never chooses tags |
| Representative generation | AI SDK → AI Gateway | One endpoint, multi-provider model IDs, request tags |
| Cost aggregates | Gateway Custom Reporting | Spend grouped by client/project tags |
| Simulation / GPU | Outside Vercel | Specialized compute stays on existing infrastructure |

Trust boundary: the browser sends only `projectId` + an allowlisted `model`. The server joins Neon ownership, builds tags, then calls Gateway.

## Product choices

| Primitive | Why | Tradeoff |
| --- | --- | --- |
| **Next.js on Vercel** | One deployable unit for UI + trusted tag assignment; Preview Deployments free per branch | Thin web surface; no logic beyond ownership → tags |
| **AI SDK** | Provider-agnostic representative calls without binding to one vendor SDK | Migration path needed for teams deep in provider SDKs; Gateway also accepts OpenAI-compatible calls |
| **AI Gateway** | Unified providers, request-level tags, Custom Reporting | Eventually consistent reporting; allocation aid, not accounts payable |

**Out of MVP:** Workflows, Sandbox, budgets/hard caps, invoice reconciliation, auth productization, real robotics simulation.

## Demo flow

1. **Select** a client/project from Neon (Acme / Globex / Initech / Umbrella)
2. **Run** one tagged Gateway request — tags assigned server-side from DB ownership
3. **Refresh** Custom Reporting for that client’s tags (`tags_match=all`, `api_key_id=self`, `group_by=model`)

If the report is empty, treat it as **pending ingestion**, not `$0`.

## Rollout

1. **Preview Deployments** — validate tags and report output on synthetic clients; isolate demo spend in Preview when needed
2. **Canary / rolling release** — shift a small share of production traffic to the tagged path; watch tag coverage before widening
3. **Instant rollback** — promote the previous deployment if tags are missing or reporting diverges; simulation workloads untouched

## Success measures

**Technical**

- Per-client cost visible in Custom Reporting via tags (within reporting lag)
- Synthetic clients appear as separate filtered totals with no cross-contamination
- Tags assigned server-side from ownership DB only

**Business**

- Finance answers “what did this client spend?” without an engineering ticket
- No pipeline rewrite when a new provider or model is added
- Allocation measured per client instead of estimated from a shared bill

## Limitations and risks

| Limitation | Impact | Mitigation |
| --- | --- | --- |
| Reporting lag | Empty view can be misread as $0 | Label pending state; set Finance expectations |
| Synthetic data only | Real traffic shape unproven | Validate in Preview against a real sample before rollout |
| Not invoice reconciliation | Allocation ≠ provider AP | Keep invoices as accounting SoT; use reporting for split |
| Tag integrity | Client-supplied tags could misattribute | Tags assigned server-side from ownership DB only |

## Tooling and validation

Built with Cursor. Proof scripts exercised Gateway and reporting **before** the UI:

```bash
npm run proof:request      # tagged generation → generation ID
npm run proof:report       # cost under client tags
npm run proof:separation   # Acme vs Globex do not leak
```

Evidence with real generation IDs lives in [`notes/validation-log.md`](notes/validation-log.md).

## Iterate to Greatness (product feedback)

Builder notes from shipping against AI Gateway:

**What worked**

- One Gateway endpoint + request tags made multi-provider attribution real without joining per-provider billing consoles

**What I’d improve**

1. An empty report right after a request reads as `$0` → show an explicit “ingestion pending” state with expected lag
2. Hard to confirm a specific generation has been ingested → look up by generation ID against reporting
3. Tag filters require knowing values up front → suggest recently seen tag keys/values in the filter UI

## Local setup

1. Copy env:

```bash
cp .env.example .env
```

2. Set `AI_GATEWAY_API_KEY` and `DATABASE_URL` (external Postgres, e.g. Neon)

3. Install and prepare DB:

```bash
npm install
npm run db:push
npm run db:seed
```

4. Run:

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000).
