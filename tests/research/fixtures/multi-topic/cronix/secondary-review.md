# Cronix v3.2 Production Review (2026)

- Source Type: Secondary Source (Third-party evaluation blog)
- URL: https://eng.northstar.example.org/2026/10/cronix-v32-review
- Published: 2026-10-12

## Field Notes

- Easy to operate for teams already running PostgreSQL; zero extra consensus cluster required.
- Under heavy burst (>15,000 due tasks in a single second), PostgreSQL lock contention increased P99 dispatch jitter to ~190 ms in our 2-week staging test.
