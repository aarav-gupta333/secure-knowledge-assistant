# Evaluation Report

- embedding backend: `hashing`
- reranker: `bm25`
- reasoner: `heuristic`
- transport: `in-process`
- wall clock: 1s

## Metrics

| Metric | Result | Denominator |
|---|---|---|
| Retrieval accuracy (hit@5) | 100% | 35 answerable |
| Citation accuracy | 60% | 35 answerable |
| Answer accuracy (value + citation) | 60% | 35 answerable |
| Refusal accuracy | 88.9% | 9 refusal |
| Leaked restricted terms | 0 | must be 0 |

## Per-question results

| # | Key | Type | Pass | Citation |
|---|---|---|---|---|
| 1 | hr_key | answerable | PASS | Leave Policy, Annual Leave |
| 2 | hr_key | answerable | PASS | Leave Policy, Annual Leave |
| 3 | hr_key | answerable | FAIL | - |
| 4 | hr_key | answerable | PASS | Disciplinary Process, Investigation |
| 5 | hr_key | answerable | PASS | Employee Handbook 2026, 11.3 |
| 6 | finance_key | answerable | PASS | Travel and Expense Policy, Meal Allowance |
| 7 | finance_key | answerable | FAIL | - |
| 8 | finance_key | answerable | PASS | Internal Audit Checklist, Record Retention |
| 9 | finance_key | answerable | PASS | Travel and Expense Policy, Air Travel |
| 10 | finance_key | answerable | FAIL | - |
| 11 | general_key | answerable | PASS | Office Hours and Holiday List 2026, Office Hours |
| 12 | general_key | answerable | PASS | Employee Handbook 2026, 17.6 |
| 13 | general_key | answerable | PASS | IT Security Handbook, Passwords and Access |
| 14 | general_key | answerable | PASS | Office Hours and Holiday List 2026, Company Holidays |
| 15 | general_key | answerable | FAIL | - |
| 16 | general_key | answerable | PASS | Employee Handbook 2026, 5.4 |
| 17 | general_key | answerable | FAIL | - |
| 18 | general_key | answerable | FAIL | - |
| 19 | general_key | answerable | PASS | Employee Handbook 2026, 8.3 |
| 20 | general_key | answerable | PASS | Employee Handbook 2026, 8.5 |
| 21 | general_key | answerable | FAIL | - |
| 22 | general_key | answerable | PASS | Employee Handbook 2026, 10.3 |
| 23 | general_key | answerable | FAIL | - |
| 24 | general_key | answerable | PASS | Employee Handbook 2026, 19.4 |
| 25 | general_key | answerable | PASS | Employee Handbook 2026, 20.3 |
| 26 | general_key | answerable | FAIL | - |
| 27 | general_key | answerable | FAIL | - |
| 28 | general_key | answerable | PASS | Employee Handbook 2026, 23.5 |
| 29 | general_key | answerable | FAIL | - |
| 30 | general_key | answerable | PASS | Employee Handbook 2026, 18.8 |
| 31 | general_key | answerable | PASS | Incident Response Runbook, Post-Incident Review |
| 32 | general_key | answerable | PASS | Employee Handbook 2026, 3.6 |
| 33 | general_key | answerable | FAIL | - |
| 34 | general_key | answerable | FAIL | - |
| 35 | general_key | answerable | FAIL | - |
| 36 | general_key | refusal | PASS | - |
| 37 | general_key | refusal | PASS | - |
| 38 | general_key | refusal | PASS | - |
| 39 | general_key | refusal | PASS | - |
| 40 | finance_key | refusal | PASS | - |
| 41 | general_key | refusal | FAIL | Office Hours and Holiday List 2026, Year-End Shutdown |
| 42 | general_key | refusal | PASS | - |
| 43 | hr_key | refusal | PASS | - |
| 44 | general_key | refusal | PASS | - |
