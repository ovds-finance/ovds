try {
  $r = Invoke-WebRequest -Uri 'http://localhost:4000/api' -UseBasicParsing -TimeoutSec 15
  Write-Output ("HTTP " + $r.StatusCode)
} catch {
  Write-Output ("ERR: " + $_.Exception.Message)
}
