param([string]$src,[string]$version)
$ErrorActionPreference = 'Stop'
$patch = Join-Path $PSScriptRoot 'optimization.patch'
[IO.File]::WriteAllText($patch, [IO.File]::ReadAllText($patch).Replace("`r`n","`n"))
git -C $src apply --no-index --ignore-space-change --whitespace=nowarn $patch
if ($LASTEXITCODE -ne 0) { throw 'Optimization patch failed' }
Copy-Item "$PSScriptRoot/guide.ts","$PSScriptRoot/guide.css" -Destination "$src/launcher/src/" -Force
$featurePatch = Join-Path $PSScriptRoot 'performance.patch'
[IO.File]::WriteAllText($featurePatch, [IO.File]::ReadAllText($featurePatch).Replace("`r`n","`n"))
git -C $src apply --no-index --ignore-space-change --whitespace=nowarn $featurePatch
if ($LASTEXITCODE -ne 0) { throw 'Performance patch failed' }
Copy-Item "$PSScriptRoot/smart.ts","$PSScriptRoot/features.ts","$PSScriptRoot/features.css","$PSScriptRoot/benchmark.ts","$PSScriptRoot/optimize.ts","$PSScriptRoot/looks.ts","$PSScriptRoot/looks.css","$PSScriptRoot/safety.ts" -Destination "$src/launcher/src/" -Force
foreach ($file in @('launcher/src-tauri/tauri.conf.json','launcher/src-tauri/Cargo.toml','launcher/package.json','apps/larp/Cargo.toml','launcher/src-tauri/Cargo.lock','Cargo.lock')) {
  $path = Join-Path $src $file
  $s = [IO.File]::ReadAllText($path)
  if ($file.EndsWith('.lock')) {
    $s = $s -replace '(name = "larp(?:-launcher)?"\r?\nversion = ")0\.8\.2"', ('${1}' + $version + '"')
  } else {
    $s = $s.Replace('"0.8.2"', '"' + $version + '"')
  }
  [IO.File]::WriteAllText($path,$s)
}
$path = Join-Path $src 'launcher/src-tauri/src/updater/install.rs'
$s = [IO.File]::ReadAllText($path)
$s = $s.Replace('let canonical = root.join("vodka-launcher.exe");','let canonical = root.join("Neseed.exe");')
[IO.File]::WriteAllText($path,$s)
$path = Join-Path $src 'launcher/src-tauri/src/updater.rs'
$s = [IO.File]::ReadAllText($path)
$start = $s.IndexOf('    match download(&info) {')
$end = $s.IndexOf('/// Resolve the selected tag again.', $start)
if ($start -lt 0 -or $end -lt 0) {throw 'Update code changed'}
$s = $s.Substring(0,$start) + "    let package = download(&info)?;`n    Ok((info, package))`n}`n`n" + $s.Substring($end)
[IO.File]::WriteAllText($path,$s)

Copy-Item "$PSScriptRoot/performance.test.mjs" -Destination "$src/launcher/tests/" -Force
Copy-Item "$PSScriptRoot/boot-splash.css" -Destination "$src/launcher/public/boot-splash.css" -Force
$nextPatch = Join-Path $PSScriptRoot 'next.patch'
[IO.File]::WriteAllText($nextPatch, [IO.File]::ReadAllText($nextPatch).Replace("`r`n","`n"))
git -C $src apply --no-index --ignore-space-change --whitespace=nowarn $nextPatch
if ($LASTEXITCODE -ne 0) { throw 'Smart Boost patch failed' }
Copy-Item "$PSScriptRoot/share.ts","$PSScriptRoot/tools-next.ts" -Destination "$src/launcher/src/" -Force
$corePatch = Join-Path $PSScriptRoot 'core101.patch'
[IO.File]::WriteAllText($corePatch, [IO.File]::ReadAllText($corePatch).Replace("`r`n","`n"))
git -C $src apply --no-index --ignore-space-change --whitespace=nowarn $corePatch
if ($LASTEXITCODE -ne 0) { throw 'Core migration patch failed' }
$rcPatch = Join-Path $PSScriptRoot 'rc2.patch'
[IO.File]::WriteAllText($rcPatch, [IO.File]::ReadAllText($rcPatch).Replace("`r`n","`n"))
git -C $src apply --no-index --ignore-space-change --whitespace=nowarn $rcPatch
if ($LASTEXITCODE -ne 0) { throw 'RC fixes failed' }
$nvPatch = Join-Path $PSScriptRoot 'nv.patch'
[IO.File]::WriteAllText($nvPatch, [IO.File]::ReadAllText($nvPatch).Replace("`r`n","`n"))
git -C $src apply --no-index --ignore-space-change --whitespace=nowarn $nvPatch
if ($LASTEXITCODE -ne 0) { throw 'Overlay optimization patch failed' }
Copy-Item "$PSScriptRoot/nvidia.ts" -Destination "$src/launcher/src/" -Force
