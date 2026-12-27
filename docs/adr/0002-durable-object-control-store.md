# Store control-plane state in SQLite-backed Durable Objects

For the invite-only first release, account, script, version, token, secret, and run metadata live in one SQLite-backed Durable Object. A single authority keeps ownership checks, one-time invitations, token quotas, and concurrency leases strongly consistent without adding a separate database plane; D1 remains a viable alternative. The trade-off is a single serialized store, accepted for the invite-only v1 limits and to be revisited if usage grows.
