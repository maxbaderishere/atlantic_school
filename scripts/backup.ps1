# Backup of the school database and the Minecraft world.
# Run from the repository root (Windows PowerShell 5.1): .\scripts\backup.ps1
# Result: backups\<yyyy-MM-dd_HHmm>\{mcide.dump, mc.zip}. See docs/deploy.md ("Backups").

$ErrorActionPreference = 'Stop'

function Invoke-Docker {
    # Runs `docker <args>` and stops the script when it exits with a non-zero code.
    # The output goes to the console as is; binary data is never piped through PowerShell.
    param([Parameter(ValueFromRemainingArguments = $true)][string[]]$DockerArgs)
    & docker @DockerArgs
    if ($LASTEXITCODE -ne 0) {
        throw "docker $($DockerArgs -join ' ') failed with exit code $LASTEXITCODE"
    }
}

$stamp = Get-Date -Format 'yyyy-MM-dd_HHmm'
$dir = Join-Path 'backups' $stamp
$saveOff = $false
$failed = $false

try {
    New-Item -ItemType Directory -Force -Path $dir | Out-Null

    # Database: dump inside the container, then copy the file out (no `>` redirect: PowerShell 5.1
    # would re-encode the binary stream and corrupt the dump).
    Invoke-Docker compose exec -T db pg_dump -U mcide -d mcide -Fc -f /tmp/mcide.dump
    Invoke-Docker compose cp db:/tmp/mcide.dump (Join-Path $dir 'mcide.dump')
    Invoke-Docker compose exec -T db rm -f /tmp/mcide.dump

    # World: stop autosave and flush to disk so the files are consistent while they are archived.
    Invoke-Docker compose exec -T mc rcon-cli save-off
    $saveOff = $true
    Invoke-Docker compose exec -T mc rcon-cli save-all flush
    Compress-Archive -Path 'mc\*' -DestinationPath (Join-Path $dir 'mc.zip')
}
catch {
    $failed = $true
    Write-Host "Backup failed: $($_.Exception.Message)" -ForegroundColor Red
}
finally {
    if ($saveOff) {
        & docker compose exec -T mc rcon-cli save-on
        if ($LASTEXITCODE -ne 0) {
            $failed = $true
            Write-Host 'Could not turn autosave back on: run `docker compose exec mc rcon-cli save-on`' -ForegroundColor Red
        }
    }
}

if ($failed) { exit 1 }

Write-Host "Backup saved to $((Resolve-Path $dir).Path)"
Get-ChildItem $dir | ForEach-Object {
    Write-Host ('  {0}  {1:N1} MB' -f $_.Name, ($_.Length / 1MB))
}
