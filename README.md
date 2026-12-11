# SlotSync

## Load the database

Run these commands from the repository root in PowerShell:

```powershell
Get-Content db/schema.sql | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/functions.sql | docker exec -i slotsync_db psql -U postgres -d slotsync
Get-Content db/triggers.sql | docker exec -i slotsync_db psql -U postgres -d slotsync
```
