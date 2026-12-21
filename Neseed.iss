#ifndef AppVersion
#define AppVersion "1.0.2-rc.3"
#endif
[Setup]
AppId=Neseed.Desktop
AppName=Neseed
AppVerName=Neseed 1.0.2 RC-3
AppVersion={#AppVersion}
AppPublisher=Neseed
AppPublisherURL=https://github.com/backlicks/Neseed
DefaultDirName={localappdata}\Programs\Neseed
DefaultGroupName=Neseed
PrivilegesRequired=lowest
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=release
OutputBaseFilename=Neseed-Setup
SetupIconFile=work\setup.ico
UninstallDisplayIcon={app}\Neseed.exe
WizardStyle=modern
Compression=lzma2/fast
SolidCompression=yes
DisableProgramGroupPage=yes
DisableDirPage=no
CloseApplications=yes
RestartApplications=no
[Languages]
Name: "ru"; MessagesFile: "compiler:Languages\Russian.isl"
Name: "en"; MessagesFile: "compiler:Default.isl"
[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"
[Files]
Source: "work\package\vodka.exe"; DestDir: "{app}"; DestName: "Neseed-Core.exe"; Flags: ignoreversion
Source: "work\package\vodka-launcher.exe"; DestDir: "{app}"; DestName: "Neseed.exe"; Flags: ignoreversion
Source: "work\package\*"; Excludes: "vodka-launcher.exe,vodka.exe,linux\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs
[Icons]
Name: "{group}\Neseed"; Filename: "{app}\Neseed.exe"; WorkingDir: "{app}"
Name: "{userdesktop}\Neseed"; Filename: "{app}\Neseed.exe"; WorkingDir: "{app}"; Tasks: desktopicon
[Run]
Filename: "{app}\Neseed.exe"; WorkingDir: "{app}"; Description: "{cm:LaunchProgram,Neseed}"; Flags: nowait postinstall skipifsilent
