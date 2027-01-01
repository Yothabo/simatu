# Service domain

This module owns the canonical service taxonomy and deterministic service-discovery matching primitives shared by the client and admin workspaces.

It does not own Moodboard rendering, admin screens, provider UI, booking UI or network transport. Participant-specific presentation and access belong to their respective workspaces; authoritative writes and eligibility checks remain server-enforced.
