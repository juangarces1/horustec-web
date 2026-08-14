# deploy-linux.ps1 - Despliega el frontend Horustec Web a un servidor Linux por SSH.
#
# Uso:
#   .\deploy-linux.ps1                 Sube el fuente, instala, construye y reinicia.
#   .\deploy-linux.ps1 -Server 1.2.3.4 Despliega a otro servidor (otro cliente).
#   .\deploy-linux.ps1 -SkipInstall    Omite npm ci (mas rapido si no cambiaron dependencias).
#
# El build corre EN EL SERVIDOR, asi que no hay que subir node_modules (~500 MB).
# El servicio solo se reinicia si el build tuvo exito: un build roto no tumba lo que
# esta sirviendo.
param(
    [string]$Server = "192.168.1.99",
    [string]$User   = "superadmin",
    [int]$Port      = 3001,
    [switch]$SkipInstall
)
$ErrorActionPreference = "Stop"

$webDir  = "/opt/horustec/web"
$tarball = "$env:TEMP\horustec-web-src.tar.gz"
$target  = "$User@$Server"

function Invoke-Remote {
    param([string]$Script)
    # El script viaja como archivo: PowerShell 5.1 le quita las comillas dobles a
    # los argumentos de comandos nativos y bash malinterpreta las redirecciones.
    $local = Join-Path $env:TEMP "horustec-web-remote.sh"
    [IO.File]::WriteAllText($local, ($Script -replace "`r`n", "`n"), (New-Object Text.UTF8Encoding $false))
    scp -o BatchMode=yes $local "${target}:/tmp/horustec-web-remote.sh" | Out-Null
    if ($LASTEXITCODE -ne 0) { throw "No se pudo copiar el script remoto" }
    ssh -o BatchMode=yes $target "bash /tmp/horustec-web-remote.sh; rc=`$?; rm -f /tmp/horustec-web-remote.sh; exit `$rc" | Out-Host
    if ($LASTEXITCODE -ne 0) { throw "Comando remoto fallo (exit $LASTEXITCODE)" }
}

Write-Host "=== Deploy Horustec Web -> $Server ===" -ForegroundColor Cyan

# -- 1. Empaquetar el fuente (sin node_modules, .next ni .git) ----
Write-Host "`nEmpaquetando fuente..." -ForegroundColor Yellow
if (Test-Path $tarball) { Remove-Item $tarball -Force -Confirm:$false }
tar czf $tarball `
    .env.local package.json package-lock.json next.config.ts tsconfig.json `
    postcss.config.mjs components.json eslint.config.mjs next-env.d.ts src public
if ($LASTEXITCODE -ne 0) { Write-Host "Empaquetado fallo! Servidor intacto." -ForegroundColor Red; exit 1 }
$sizeKb = [math]::Round((Get-Item $tarball).Length / 1KB, 0)

Write-Host "Subiendo $sizeKb KB..." -ForegroundColor Yellow
scp -o BatchMode=yes $tarball "${target}:/tmp/horustec-web-src.tar.gz"
if ($LASTEXITCODE -ne 0) { Write-Host "Copia fallo! Servidor intacto." -ForegroundColor Red; exit 1 }

# -- 2. Instalar y construir (el servicio sigue sirviendo la version vieja) --
$install = if ($SkipInstall) { "echo '  (npm ci omitido)'" } else { "sudo -u horustec npm ci --no-audit --no-fund" }
Write-Host "`nInstalando y construyendo en el servidor..." -ForegroundColor Yellow
Invoke-Remote @"
set -e
sudo tar xzf /tmp/horustec-web-src.tar.gz -C $webDir
sudo chown -R horustec:horustec $webDir
cd $webDir
$install
sudo -u horustec npm run build
rm -f /tmp/horustec-web-src.tar.gz
echo 'Build OK, reiniciando servicio...'
sudo systemctl restart horustec-web
"@

# -- 3. Verificar ------------------------------------------------
Write-Host "Health check: http://${Server}:$Port/login (hasta 60s)..." -ForegroundColor Yellow
$deadline = (Get-Date).AddSeconds(60)
$ok = $false
while ((Get-Date) -lt $deadline) {
    try {
        $r = Invoke-WebRequest -Uri "http://${Server}:$Port/login" -TimeoutSec 10 -UseBasicParsing
        if ($r.StatusCode -eq 200) { $ok = $true; break }
    } catch { Start-Sleep -Seconds 3 }
}
if ($ok) {
    Write-Host "`n=== Deploy completo. Frontend sirviendo en http://${Server}:$Port ===" -ForegroundColor Green
} else {
    Write-Host "`nHealth check FALLO." -ForegroundColor Red
    Write-Host "Revisar: ssh $target 'sudo journalctl -u horustec-web -n 50'" -ForegroundColor Red
    exit 1
}
