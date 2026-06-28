---
name: API enum validation vs DB text
description: DB columns store plain text but API responses are validated against strict OpenAPI zod enums.
---

# API enum validation vs DB text

The Drizzle schema stores many status/type/plan columns as plain `text`, but every API
response is parsed through the generated OpenAPI zod schemas (lib/api-zod), which enforce
strict enum sets. Inserting a value that is valid SQL but not in the enum makes the GET
endpoint throw at response-parse time (500), not at insert time.

Known enum sets (the non-obvious ones bit during seeding):
- plan: `free | basic | professional | premium` (note: "Pro" tier = `professional`)
- role: `resident | business_owner | admin`
- alert severity: `info | warning | emergency` (NOT "critical")
- job type: `job | internship | apprenticeship | scholarship | volunteer`
- school type: `elementary | middle | high | district | charter | private`
- event/news/business status: `pending | approved | rejected`
- sports status: `scheduled | live | final`
- intent type: `interested | visiting | contacted | ready_to_buy`

**Why:** Seed data with out-of-enum values inserts fine but breaks list endpoints later.
**How to apply:** When seeding or writing rows, match the api-zod enum exactly, not just
what the DB column accepts.
