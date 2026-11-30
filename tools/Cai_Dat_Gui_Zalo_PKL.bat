@echo off
chcp 65001 >nul
echo ========================================================
echo   CAI DAT CONG CU GUI FILE PDF PKL VAO ZALO PC
echo   (Chi can chay 1 lan duy nhat tren may tinh nay)
echo ========================================================

set "APP_DIR=%LOCALAPPDATA%\VietsunPKL"
if not exist "%APP_DIR%" mkdir "%APP_DIR%"

> "%APP_DIR%\helper.ps1" (
echo Add-Type -AssemblyName System.Windows.Forms
echo $ErrorActionPreference = 'SilentlyContinue'
echo $tempDir = Join-Path $env:TEMP 'VietsunPKL'
echo if ^(-not ^(Test-Path $tempDir^)^) { New-Item -ItemType Directory -Path $tempDir ^| Out-Null }
echo $listener = New-Object System.Net.HttpListener
echo $listener.Prefixes.Add^('http://127.0.0.1:39393/'^)
echo $listener.Start^(^)
echo while ^($listener.IsListening^) {
echo     try {
echo         $ctx = $listener.GetContext^(^)
echo         $req = $ctx.Request
echo         $res = $ctx.Response
echo         $res.Headers.Add^('Access-Control-Allow-Origin', '*'^)
echo         $res.Headers.Add^('Access-Control-Allow-Methods', 'POST, GET, OPTIONS'^)
echo         $res.Headers.Add^('Access-Control-Allow-Headers', 'Content-Type'^)
echo         $res.Headers.Add^('Access-Control-Allow-Private-Network', 'true'^)
echo         if ^($req.HttpMethod -eq 'OPTIONS'^) {
echo             $res.StatusCode = 204
echo             $res.Close^(^)
echo             continue
echo         }
echo         if ^($req.Url.AbsolutePath -eq '/ping'^) {
echo             $buf = [System.Text.Encoding]::UTF8.GetBytes^('{"ok":true}'^)
echo             $res.ContentType = 'application/json'
echo             $res.StatusCode = 200
echo             $res.OutputStream.Write^($buf, 0, $buf.Length^)
echo             $res.Close^(^)
echo             continue
echo         }
echo         if ^($req.Url.AbsolutePath -eq '/copy-pkl' -and $req.HttpMethod -eq 'POST'^) {
echo             $reader = New-Object System.IO.StreamReader^($req.InputStream, [System.Text.Encoding]::UTF8^)
echo             $body = $reader.ReadToEnd^(^)
echo             $reader.Close^(^)
echo             $data = $body ^| ConvertFrom-Json
echo             $safeName = ^($data.fileName -replace '[^A-Za-z0-9_\-\.]', '_'^)
echo             if ^(-not $safeName.ToLower^(^).EndsWith^('.pdf'^)^) { $safeName += '.pdf' }
echo             $b64 = [string]$data.pdfBase64
echo             $idx = $b64.IndexOf^('base64,'^)
echo             if ^($idx -ge 0^) { $b64 = $b64.Substring^($idx + 7^) }
echo             $bytes = [Convert]::FromBase64String^($b64^)
echo             Get-ChildItem -Path $tempDir -Filter '*.pdf' ^| Where-Object { $_.LastWriteTime -lt ^(Get-Date^).AddDays^(-1^) } ^| Remove-Item -Force
echo             $outFile = Join-Path $tempDir $safeName
echo             [System.IO.File]::WriteAllBytes^($outFile, $bytes^)
echo             $col = New-Object System.Collections.Specialized.StringCollection
echo             $col.Add^($outFile^) ^| Out-Null
echo             [System.Windows.Forms.Clipboard]::SetFileDropList^($col^)
echo             Start-Process 'zalo://'
echo             $respJson = ^(@{ ok = $true; fileName = $safeName } ^| ConvertTo-Json -Compress^)
echo             $buf = [System.Text.Encoding]::UTF8.GetBytes^($respJson^)
echo             $res.ContentType = 'application/json; charset=utf-8'
echo             $res.StatusCode = 200
echo             $res.OutputStream.Write^($buf, 0, $buf.Length^)
echo             $res.Close^(^)
echo             continue
echo         }
echo         $res.StatusCode = 404
echo         $res.Close^(^)
echo     } catch {
echo         try { $ctx.Response.StatusCode = 500; $ctx.Response.Close^(^) } catch {}
echo     }
echo }
)

> "%APP_DIR%\start_hidden.vbs" (
echo Set WshShell = CreateObject^("WScript.Shell"^)
echo WshShell.Run "powershell.exe -NoProfile -ExecutionPolicy Bypass -STA -WindowStyle Hidden -File ""%APP_DIR%\helper.ps1""", 0, False
)

copy /Y "%APP_DIR%\start_hidden.vbs" "%APPDATA%\Microsoft\Windows\Start Menu\Programs\Startup\VietsunZaloPKL.vbs" >nul

powershell -NoProfile -Command "Get-CimInstance Win32_Process | Where-Object { $_.CommandLine -like '*VietsunPKL\\helper.ps1*' } | ForEach-Object { Stop-Process -Id $_.ProcessId -Force }" >nul 2>&1
wscript.exe "%APP_DIR%\start_hidden.vbs"

echo.
echo [THANH CONG] Da cai dat va khoi dong cong cu gui File PDF vao Zalo PC!
echo Tu nay ban chi can bam nut "Gui Zalo (File PDF)" tren vietsun.site,
echo chon nguoi nhan trong Zalo PC va bam Ctrl + V de gui File PDF!
echo.
timeout /t 4 >nul
