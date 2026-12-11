# Location permission regression

Test on localhost or HTTPS, using simulated coordinates where possible.

| Scenario | Expected safe behavior |
| --- | --- |
| Permission denied | Explain how to choose an exit manually; no claim of confirmed GPS |
| Position unavailable or timeout | Offer retry and manual entry |
| Reported accuracy worse than 40 m | Do not present the pin as a confirmed exit |
| Rider moves after confirmation | Ask for fresh confirmation before relying on the old position |
| Routes service unavailable | Distinguish external Maps links from live in-app estimates |

Check the Marathi, Hindi and English flows and avoid real personal locations in screenshots. These are proposed acceptance criteria, not verified current behavior. Never infer that an exit is step-free from GPS alone.
