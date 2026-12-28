# Skrip Backup dan Uji Pemulihan PostgreSQL ADuri (sec-0.3)
# Menjalankan pg_dump dari database utama lalu memulihkan ke database uji dengan waktu tercatat.

param(
  [string]$SourceDb = "aduri_db",
  [string]$TargetDb = "produk_uji",
  [string]$PgBin = "C:\Program Files\PostgreSQL\19\bin"
)

New-Item -ItemType Directory -Force -Path ".lab" | Out-Null
$dumpFile = ".lab/backup-aduri.sql"

$t0 = Get-Date
& "$PgBin\pg_dump.exe" -h localhost -U postgres -d $SourceDb --clean --if-exists -f $dumpFile
$t1 = Get-Date
$backupMs = [math]::Round(($t1 - $t0).TotalMilliseconds)

$t2 = Get-Date
& "$PgBin\psql.exe" -h localhost -U postgres -d $TargetDb -f $dumpFile | Out-Null
$t3 = Get-Date
$restoreMs = [math]::Round(($t3 - $t2).TotalMilliseconds)

$itemCount = & "$PgBin\psql.exe" -h localhost -U postgres -d $TargetDb -t -A -c 'SELECT count(*) FROM \"Item\";'
$userCount = & "$PgBin\psql.exe" -h localhost -U postgres -d $TargetDb -t -A -c 'SELECT count(*) FROM \"user\";'

Write-Output "Backup ($SourceDb -> $dumpFile): $backupMs ms"
Write-Output "Restore ($dumpFile -> $TargetDb): $restoreMs ms"
Write-Output "Verifikasi baris: Item=$itemCount, user=$userCount"
