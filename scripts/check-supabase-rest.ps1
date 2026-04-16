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

$supabaseUrl = Get-EnvValue "SUPABASE_URL"
$serviceRoleKey = Get-EnvValue "SUPABASE_SERVICE_ROLE_KEY"
$anonKey = Get-EnvValue "SUPABASE_ANON_KEY"
$apiKey = if ($serviceRoleKey) { $serviceRoleKey } else { $anonKey }

if (-not $supabaseUrl) {
  Write-Error "SUPABASE_URL nao configurada."
  exit 1
}

if (-not $apiKey) {
  Write-Error "Configure SUPABASE_SERVICE_ROLE_KEY ou SUPABASE_ANON_KEY."
  exit 1
}

try {
  $uri = "$($supabaseUrl.TrimEnd('/'))/rest/v1/"
  $response = Invoke-WebRequest -Uri $uri -Headers @{
    apikey = $apiKey
    Authorization = "Bearer $apiKey"
  } -Method Get -UseBasicParsing

  [PSCustomObject]@{
    Url = $uri
    StatusCode = $response.StatusCode
    RestReachable = $true
  }
} catch {
  Write-Error "Nao foi possivel acessar a API REST do Supabase. Verifique SUPABASE_URL, chave e conectividade HTTPS."
  exit 1
}
