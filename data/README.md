# Bundled database snapshot

`seed.db` is a SQLite snapshot shipped with the repo so a fresh clone comes with your contacts and pipeline already loaded.

| File | Size | Contents (as of last export) |
|---|---|---|
| `seed.db` | ~208 KB | 30 contacts, 53 activities, 8 pipeline stages, 1 direction |

## How it works

- **`setup.command`** (or `scripts/setup.sh`) copies `seed.db` → `~/CRM/data.db` **only if you don't already have a database**.
- Your live data always lives at `~/CRM/data.db` — never edited in the repo directly.

## Refresh the snapshot (maintainers)

After making changes you want in the repo:

```bash
# Checkpoint WAL so the file is self-contained
sqlite3 ~/CRM/data.db "PRAGMA wal_checkpoint(TRUNCATE);"
cp ~/CRM/data.db data/seed.db
git add data/seed.db
```
