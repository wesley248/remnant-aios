# Remnant AIOS Memory

This directory stores persistent context that agents use across conversations.

## Files

- `clients/` — Per-client data (FICA status, pipeline stage, last interaction)

## How Memory Works

- Meeting Intelligence writes action items and compliance flags here
- FICA Agent tracks document status per client
- Pipeline Tracker stores case progress
- All agents can read from memory to maintain context

## Privacy

- No actual documents stored — only metadata and status
- Client financial data is never written to memory files
- POPIA: Client has right to request deletion of their data
