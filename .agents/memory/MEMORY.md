# Memory Index

- [Audio node teardown must cover every ref](dog-repeller-audio-teardown.md) — a node-stop/disconnect block that lists refs by name (not a shared helper) will drift; new node groups get silently skipped and leak.
