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
if (!(Test-Path "$testDir/Neseed-Core.exe") -or (Test-Path "$testDir/vodka.exe") -or (Test-Path "$testDir/vodka-launcher.exe")) {throw 'Unexpected installed files'}
$ws = New-Object -ComObject WScript.Shell
$lnk = $ws.CreateShortcut((Join-Path ([Environment]::GetFolderPath('DesktopDirectory')) 'Neseed.lnk'))
if ($lnk.TargetPath -ne "$testDir\Neseed.exe") {throw "Unexpected shortcut target $($lnk.TargetPath)"}
if ((Get-FileHash "$testDir/Neseed-Core.exe").Hash -ne $env:NESEED_CORE_HASH) {throw 'Installer core mismatch'}
# Simulate the file layout produced by 1.0.0's updater on a clean Windows runner.
Move-Item "$testDir/Neseed-Core.exe" "$testDir/vodka.exe"
$testProcess = Start-Process "$testDir/Neseed.exe" -WorkingDirectory $testDir -PassThru
try {
    for ($i=0; $i -lt 120 -and !(Test-Path "$testDir/Neseed-Core.exe"); $i++) {
        Start-Sleep -Milliseconds 500
        if ($testProcess.HasExited) {break}
    }
    if ((Test-Path "$testDir/vodka.exe") -or !(Test-Path "$testDir/Neseed-Core.exe")) {throw 'Legacy update migration failed'}
    if ((Get-FileHash "$testDir/Neseed-Core.exe").Hash -ne $env:NESEED_CORE_HASH) {throw 'Migrated core mismatch'}
} finally {
    if (!$testProcess.HasExited) { $testProcess.Kill($true) }
}
