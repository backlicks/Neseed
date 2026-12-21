$ErrorActionPreference = 'Stop'
$PSNativeCommandUseErrorActionPreference = $true
$version = (Get-Content release.version -Raw).Trim()
if ($version -cne '1.0.2-rc.2' -and $version -notmatch '^\d+\.\d+\.\d+$') { throw 'Invalid version' }
$root = $PWD.Path
$work = Join-Path $root 'work'
New-Item -ItemType Directory -Force $work,release | Out-Null
Invoke-WebRequest https://codeload.github.com/skuza-oss/vodka/zip/refs/tags/v0.8.1 -OutFile work/base.zip
if ((Get-FileHash work/base.zip).Hash -ne '9b72e0cf2ccc2e3f5603d0d6c433114027abba1d92ebf6998f2403645c63f051') { throw 'Unexpected source checksum' }
tar -xf work/base.zip -C work
$src = (Get-ChildItem work -Directory | Select-Object -First 1).FullName
tar -xf Neseed-changes.zip -C $src
& ./prepare.ps1 -src $src -version $version
if ((Get-Content "$src/launcher/src-tauri/tauri.conf.json" -Raw | ConvertFrom-Json).version -ne $version) { throw 'Version mismatch' }
$env:VODKA_BUILD_ID = "$(git rev-parse --short=12 HEAD)-$(Get-Date -Format yyyyMMddHHmmss)"
$env:VODKA_SOURCE_COMMIT = git rev-parse HEAD
$env:DXC = (Get-ChildItem 'C:\Program Files (x86)\Windows Kits\10\bin\*\x64\dxc.exe' | Sort-Object FullName -Descending | Select-Object -First 1).FullName
if (!$env:DXC) { throw 'Missing Windows SDK DXC' }
tar -a -cf release/Neseed-source.zip -C $src .
Push-Location $src
rustup toolchain install 1.98.1 --profile minimal --target x86_64-pc-windows-msvc
Push-Location launcher
npx --yes pnpm@10 install --frozen-lockfile
npm run build
Pop-Location
$env:RUSTFLAGS = '-C target-cpu=x86-64-v3'
cargo +1.98.1 build --release --locked --target x86_64-pc-windows-msvc -p larp
Remove-Item Env:RUSTFLAGS
$env:NESEED_CORE_HASH = (Get-FileHash "$src/target/x86_64-pc-windows-msvc/release/vodka.exe" -Algorithm SHA256).Hash
Push-Location launcher/src-tauri
cargo +1.98.1 build --release --locked
Pop-Location
Pop-Location
Invoke-WebRequest https://github.com/skuza-oss/vodka/releases/download/v0.8.1/vodka-win64.zip -OutFile work/upstream.zip
if ((Get-FileHash work/upstream.zip).Hash -ne 'e12bd35aa927ef22825e6ae130b85f83de66baf06bf6e869c755f0d3662de040') { throw 'Unexpected runtime checksum' }
New-Item -ItemType Directory work/package | Out-Null
tar -xf work/upstream.zip -C work/package
Copy-Item "$src/target/x86_64-pc-windows-msvc/release/vodka.exe" work/package/vodka.exe -Force
Copy-Item "$src/launcher/src-tauri/target/release/larp-launcher.exe" work/package/vodka-launcher.exe -Force
Copy-Item "$src/crates/larp-overlay/assets/*.txt" work/package/licenses/ -Force
Copy-Item CHANGELOG.md work/package/ -Force
foreach ($exe in @('vodka.exe','vodka-launcher.exe')) {
  $bytes = [IO.File]::ReadAllBytes("$root/work/package/$exe")
  if (![Text.Encoding]::ASCII.GetString($bytes).Contains("VODKA-BUILD-ID:$($env:VODKA_BUILD_ID);")) {throw "Invalid build stamp on $exe"}
}
Compress-Archive -Path work/package/* -DestinationPath release/Neseed-win64.zip -Force
. ./installer.ps1
Get-ChildItem release/* -Include *.zip,*.exe | ForEach-Object { "$((Get-FileHash $_.FullName).Hash.ToLowerInvariant())  $($_.Name)" } | Set-Content release/SHA256SUMS.txt -Encoding ascii
