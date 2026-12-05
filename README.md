# Simulation AI Cost Explorer

A small demo showing client-level AI cost attribution across model usage.

## Problem

A company using multiple AI models/providers needs to understand spend by client and project without rewriting its existing pipelines.

## Demo goal

Prove that a tagged AI Gateway request can be traced to reportable cost data, then wrap that capability in a small app.

## Planned scope

- Send tagged model requests through AI Gateway
- Attribute usage to synthetic clients/projects
- Display client/project cost reporting
- Use synthetic demo data only

## Out of scope

- Production billing reconciliation
- Real customer data
- Full simulation workloads
- Hard spend controls

## Current milestone

First prove the data path:

1. Send one tagged AI Gateway request
2. Retrieve matching cost/reporting data
3. Confirm two-client separation

Only then build the dashboard around a verified mechanism.
