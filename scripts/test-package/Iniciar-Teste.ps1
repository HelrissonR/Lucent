$ErrorActionPreference = 'Stop'
$package = $PSScriptRoot
if (Get-Process -Name lucent -ErrorAction SilentlyContinue) {
    Write-Host 'Feche o Lucent atual pelo menu da bandeja antes de iniciar o teste.'
    Read-Host 'Pressione Enter para sair'
    exit 1
}
$profile = Join-Path $package 'perfil-teste'
$roaming = Join-Path $profile 'Roaming'
$local = Join-Path $profile 'Local'
New-Item -ItemType Directory -Force (Join-Path $roaming 'lucent'), $local | Out-Null
$db = Join-Path $roaming 'lucent/lucent.db'
if (!(Test-Path -LiteralPath $db)) { Copy-Item -LiteralPath (Join-Path $package 'perfil-inicial.db') -Destination $db }
$env:LUCENT_TEST_PROFILE = $profile
Write-Host 'Lucent de teste: dados separados, inicio com Windows e atualizacao desativados.'
Write-Host 'Para encerrar, use Sair no icone do Lucent na bandeja.'
Start-Process -FilePath (Join-Path $package 'target/lucent.exe') -WorkingDirectory $package -WindowStyle Hidden
