# Transit feed failure review

Use mocked endpoints in local testing rather than sending fabricated observations to an operator feed.

- A crowd observation older than ten minutes should not be displayed as current.
- A feeder position older than three minutes should not be displayed as live.
- A timeout or invalid JSON should leave the rider with clearly identified fallback information, not invented occupancy.
- A station requiring opening confirmation should remain unavailable for boarding.
- A step-free preference must not imply verified elevator availability.

Record the source, observation timestamp and expected fallback for each scenario. Real operator integration requires approved feeds and credentials. This checklist does not establish live coverage.
