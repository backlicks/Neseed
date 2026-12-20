$ErrorActionPreference = 'Stop'
$compiler = Join-Path ${env:ProgramFiles(x86)} 'Inno Setup 6\ISCC.exe'
if (!(Test-Path $compiler)) { choco install innosetup -y --no-progress }
if (!(Test-Path $compiler)) { $compiler = (Get-Command ISCC.exe).Source }
Copy-Item "$src/launcher/src-tauri/icons/icon.ico" work/setup.ico
& $compiler "/DAppVersion=$version" Neseed.iss
if (!(Test-Path release/Neseed-Setup.exe)) {throw 'Missing installer'}
$testDir = Join-Path $env:RUNNER_TEMP 'NeseedTest'
$proc = Start-Process -FilePath "$root/release/Neseed-Setup.exe" -ArgumentList "/VERYSILENT /TASKS=desktopicon /SUPPRESSMSGBOXES /NORESTART /DIR=`"$testDir`"" -Wait -PassThru
if ($proc.ExitCode -ne 0) {throw "Installation failed $($proc.ExitCode)"}
if ((Get-FileHash "$testDir/Neseed.exe").Hash -ne (Get-FileHash work/package/vodka-launcher.exe).Hash) {throw 'Wrong launcher'}
if (!(Test-Path "$testDir/vodka.exe") -or (Test-Path "$testDir/vodka-launcher.exe")) {throw 'Unexpected installed files'}
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut((Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Neseed.lnk'))
if ($lnk.TargetPath -ne "$testDir\Neseed.exe") {throw "Unexpected shortcut target $($lnk.TargetPath)"}
