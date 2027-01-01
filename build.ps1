$ErrorActionPreference = 'Stop'
Set-Location $PSScriptRoot
function CheckExit { if ($LASTEXITCODE -ne 0) { throw "Exit code $LASTEXITCODE" } }
npm.cmd install --no-save --no-audit --no-fund electron@39.0.0 @napi-rs/canvas@0.1.100
CheckExit
node menu-test.cjs
CheckExit
node test.cjs
CheckExit
$csc = "$env:WINDIR\Microsoft.NET\Framework64\v4.0.30319\csc.exe"
& $csc /nologo /target:exe /out:PawInput2.exe Input.cs
CheckExit
& $csc /nologo /target:winexe /win32icon:Boluomi.ico /out:KuroCatDuo.exe Launcher.cs
CheckExit
$nsis = "${env:ProgramFiles(x86)}\NSIS\makensis.exe"
if (!(Test-Path $nsis)) { choco install nsis -y --no-progress; CheckExit }
if (!(Test-Path node_modules/electron/dist/electron.exe)) { throw 'Electron missing' }
& $nsis /INPUTCHARSET UTF8 installer.nsi
CheckExit
Get-FileHash ./XiaoXiao-BoluoMi-r39.exe
