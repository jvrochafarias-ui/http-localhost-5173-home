param(
  [string]$EnvPath = ".env"
)

if (-not (Test-Path $EnvPath)) {
  Write-Error "Arquivo .env nao encontrado em $EnvPath"
  exit 1
}

function Get-EnvValue([string]$Name) {
  $line = Get-Content $EnvPath | Where-Object { $_ -match "^\s*$Name=" } | Select-Object -Last 1
  if (-not $line) {
    return $null
  }

  $value = $line -replace "^\s*$Name=", ""
  return $value.Trim().Trim('"')
}

function Test-DatabaseUrl([string]$Name) {
  $value = Get-EnvValue $Name
  if (-not $value) {
    Write-Host "$Name nao configurada"
    return
  }

  try {
    $uri = [Uri]$value
    $result = Test-NetConnection $uri.Host -Port $uri.Port
    [PSCustomObject]@{
      Name = $Name
      Host = $uri.Host
      Port = $uri.Port
      TcpTestSucceeded = $result.TcpTestSucceeded
    }
  } catch {
    Write-Error "$Name invalida. Verifique se a senha esta URL-encoded. Exemplo: @ deve virar %40."
  }
}

Test-DatabaseUrl "DATABASE_URL"
Test-DatabaseUrl "DIRECT_URL"
