# Finalsay review fixes

StudioNet contract: `0xd1DA41140b04662f292c22698175D6BDB3b09740`

## Reviewer issue addressed

- Claimant-authored evidence text is rejected.
- Each evidence item must be one HTTPS URL, with a maximum of 12 sources.
- During initial resolution, the independent second pass, and a contested
  resolution, every validator renders the referenced pages before reasoning.
- Commit/reveal evidence is subject to the same URL validation.

The LLM therefore receives the actual external page content, not merely URLs
embedded in a prompt.

## Verification

```bash
pytest tests/direct -q
```

Tests cover rejection of arbitrary evidence text and acceptance of HTTPS
sources. The contract also passes `genvm-lint`.
