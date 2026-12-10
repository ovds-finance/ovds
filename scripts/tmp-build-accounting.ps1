Set-Location "C:\xampp\htdocs\ovds\packages\accounting"
$out = & pnpm run build 2>&1
$out | Out-File "C:\Users\pc\acct-build.log" -Encoding utf8
if ($LASTEXITCODE -eq 0) { "BUILD_SUCCESS" | Add-Content "C:\Users\pc\acct-build.log" }
else { "BUILD_FAILED" | Add-Content "C:\Users\pc\acct-build.log" }
