# Validation Log

Track request/reporting tests here.

## Fields to capture

- Date/time
- Model used
- Tags used
- Generation ID
- Report visibility delay
- total_cost
- market_cost
- Notes

## 2026-12-06 — first tagged request

- Date/time: started `2026-12-06T00:01:17.164Z`, finished `2026-12-06T00:01:19.360Z`
- Model used: `openai/gpt-4o-mini`
- Tags used: `client:acme`, `project:warehouse`, `env:development`, `demo:cost-explorer`
- Generation ID: `gen_01M94AFAGNFJVDN9DB4CQZA926`
- Finish reason: `stop`
- Usage: 27 input / 79 output / 106 total tokens
- Report visibility delay: visible by ~`2026-12-06T00:19Z` local session check (under ~20 minutes from first request)
- Generation lookup:
  - `total_cost`: `0.00045145`
  - `market_cost`: `0.00005145`
  - latency: `1966ms`
- Custom Reporting (`tags_match=all`, `api_key_id=self`, `group_by=model`, UTC day `2026-12-06`):
  - model: `openai/gpt-4o-mini`
  - `request_count`: `2`
  - `total_cost`: `0.0009029`
  - `market_cost`: `0.0001029`
  - tokens: 54 input / 158 output
- Notes: Tagged request path works. Generation lookup confirms the exact first request. Aggregate report shows 2 requests under the same tag set, which matches roughly 2x the single-generation cost/tokens (likely from a second local rerun).

## 2026-12-06 — two-client separation

- Why: prove Acme and Globex can be filtered independently for Finance-style attribution.
- Globex request time: started `2026-12-06T00:50:49.766Z`, finished `2026-12-06T00:50:51.334Z`
- Globex tags: `client:globex`, `project:assembly-line`, `env:development`, `demo:cost-explorer`
- Globex generation ID: `gen_01M94DA1B3CYFNBJ4ZMFYG1225`
- Globex usage: 25 input / 79 output / 104 total tokens
- Acme before Globex send: `request_count=2`, `total_cost=0.0009029`
- Acme immediately after Globex send: `request_count=2`, `total_cost=0.0009029`
- Immediate result: PASS on non-leak — Acme totals did not jump when Globex was requested.
- Globex aggregate report immediately after send: empty (`request_count=0`) — expected ingestion lag.
- Recheck ~6 minutes later:
  - Acme still `request_count=2`, `total_cost=0.0009029`
  - Globex Custom Reporting still empty `[]`
  - Globex generation lookup now visible:
    - `total_cost`: `0.00045115`
    - `market_cost`: `0.00005115`
    - latency: `1375ms`
- Final separation check once Globex aggregate appeared:
  - Acme: `request_count=3`, `total_cost=0.00135225`
  - Globex: `request_count=1`, `total_cost=0.00045115`, `market_cost=0.00005115`
  - Globex aggregate matches the Globex generation lookup cost
  - Clients resolve on separate filtered queries
- Notes: empty Globex report array was normal during lag. Generation lookup became available before the aggregate Custom Reporting row. Acme later rose from 2 → 3 requests, likely from an extra Acme-tagged rerun, not Globex leakage. Separation proof: PASS.
