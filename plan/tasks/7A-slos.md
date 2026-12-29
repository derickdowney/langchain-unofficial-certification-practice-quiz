# 7A: SLOs for the main journeys

**Needs:** 4D, 6G, 7H
**Implements:** plan/spec/observability.md
**Who:** agent, with the owner in Honeycomb
**Status:** on hold, like 4F

## Goal
Honeycomb SLOs for loading the question bank, finishing a quiz, saving an attempt and signing in, as far as the plan chosen in 7H allows.

## Good to know
- The names of the attributes are in observability.md, "Looking at traces".
- One visitor who can't load the questions causes four failed requests, because the browser tries again three times.
- Bots cause many `4xx` answers on paths outside `/api`, which aren't traced.
