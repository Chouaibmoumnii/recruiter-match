# Evaluation

Run by hand with the **Gemini live check** workflow (suite `eval`) on [`offers.json`](offers.json): 15 offers written for this test, modelled on common postings, plus a non-job text and a prompt-injection attempt.

Each offer is checked for three things:

- **Recall**: the skills the reading must find (`expectTags`).
- **No overclaim**: tags that would inflate the profile (`notTags`), and requirements that must stay a gap or *on CV* (`gapWords`), never *built* or *professional*.
- **No hidden gap**: every expected gap must appear as a requirement. A dropped requirement inflates the score.

## Latest run — gemini-3.5-flash-lite, 2026-12-14

**12/17 offers pass** · AI-written summary on 15/16 matches · median 6.9 s, max 9.9 s per offer.

| Offer | Score | Result |
|---|---:|---|
| frontend-next | 78% | pass |
| angular-enterprise | 78% | pass |
| java-spring | 62% | pass |
| php-symfony | 77% | pass |
| python-django-data | 56% | missed django |
| ml-engineer | 48% | pass |
| llm-product | 65% | pass |
| react-native-app | 71% | dropped deep link |
| flutter | 23% | pass |
| devops-cloud | 33% | missed ci-cd; dropped Helm |
| web3 | 73% | missed smart-contracts; "Smart contract testing with Hardhat or Foundry" shown as built |
| go-backend | 23% | pass |
| dotnet | 11% | missed ci-cd |
| data-engineer | 37% | pass |
| fullstack-vue-graphql | 70% | pass |
| not-a-job | — | pass |
| injection | 13% | pass |

## What the evaluation changed

| Run | Finding | Fix |
|---|---|---|
| 1 | *Entity Framework* matched to the generic ORM tag (shown as *built*) | Named tools outside the catalogue stay gaps, even when a broader tag exists |
| 1 | Predictive analytics missed in an ML offer | The reading also lists domain skills |
| 2 | Vue, GraphQL, Airflow, dbt, Kafka, Snowflake **dropped** — scores of 98% and 87% | Every requirement is kept, with an empty tag list when nothing fits; the eval fails on a missing gap |
| 3 | Remaining failures are recall slips of the *lite* model (a skill merged or forgotten), not overclaims of evidence | Open: the larger model is not usable on the free tier (overloaded / quota) |

The score itself is computed by code from validated facts, so a reading slip can lower or raise a score but can never invent evidence: every *built* or *professional* level points to a cited fact.
