; Inno Setup script for TeacherYar Windows Desktop Installer

#define MyAppName "تیچریار (TeacherYar)"
#define MyAppExeName "TeacherYar.exe"
#define MyAppVersion "1.0.0"
#define MyAppPublisher "TeacherYar"
#define MyAppURL "https://github.com/massan11/teacher-yar"

[Setup]
AppId={{8F3B91B6-2C6F-4C6D-9B7A-7218C90E4F12}
AppName={#MyAppName}
AppVersion={#MyAppVersion}
AppPublisher={#MyAppPublisher}
AppPublisherURL={#MyAppURL}
DefaultDirName={localappdata}\Programs\TeacherYar
DefaultGroupName=TeacherYar
PrivilegesRequired=lowest
DisableProgramGroupPage=yes
OutputDir=output
OutputBaseFilename=TeacherYar-Windows-Setup
SetupIconFile=..\assets\app.ico
Compression=lzma2
SolidCompression=yes
WizardStyle=modern

[Languages]
Name: "english"; MessagesFile: "compiler:Default.isl"

[Tasks]
Name: "desktopicon"; Description: "{cm:CreateDesktopIcon}"; GroupDescription: "{cm:AdditionalIcons}"

[Files]
Source: "..\dist\TeacherYar\*"; DestDir: "{app}"; Flags: ignoreversion recursesubdirs createallsubdirs

[Icons]
Name: "{group}\TeacherYar"; Filename: "{app}\{#MyAppExeName}"
Name: "{autodesktop}\TeacherYar"; Filename: "{app}\{#MyAppExeName}"; Tasks: desktopicon

[Run]
Filename: "{app}\{#MyAppExeName}"; Description: "{cm:LaunchProgram,TeacherYar}"; Flags: nowait postinstall skipifsilent
