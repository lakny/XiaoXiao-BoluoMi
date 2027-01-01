Unicode true
RequestExecutionLevel user
Name "小小菠萝蜜 R39"
OutFile "XiaoXiao-BoluoMi-r39.exe"
InstallDir "$LOCALAPPDATA\Programs\KuroCatDuo"
Icon "Boluomi.ico"
UninstallIcon "Boluomi.ico"
SetCompressor zlib
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\KuroCatDuo"
Page instfiles
UninstPage uninstConfirm
UninstPage instfiles
Section
 SetShellVarContext current
 SetOutPath "$INSTDIR\runtime"
 File /r "node_modules\electron\dist\*"
 SetOutPath "$INSTDIR"
 File "KuroCatDuo.exe"
 File "PawInput2.exe"
 File "main.js"
 File "cats.html"
 File "preload.js"
 File "Boluomi.ico"
 File "LICENSE-KuroCat.txt"
 WriteUninstaller "$INSTDIR\Uninstall.exe"
 WriteRegStr HKCU "${KEY}" "DisplayName" "小小菠萝蜜"
 WriteRegStr HKCU "${KEY}" "DisplayVersion" "R39"
 WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\Boluomi.ico"
 WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
 CreateShortcut "$SMPROGRAMS\小小菠萝蜜.lnk" "$INSTDIR\KuroCatDuo.exe"
 IfSilent +2
 Exec '"$INSTDIR\KuroCatDuo.exe"'
SectionEnd
Section "Uninstall"
 SetShellVarContext current
 Sleep 1200
 Delete "$STARTUP\菠萝蜜和小小.lnk"
 Delete "$SMPROGRAMS\小小菠萝蜜.lnk"
 DeleteRegKey HKCU "${KEY}"
 RMDir /r "$INSTDIR\runtime"
 Delete "$INSTDIR\KuroCatDuo.exe"
 Delete "$INSTDIR\PawInput2.exe"
 Delete "$INSTDIR\main.js"
 Delete "$INSTDIR\cats.html"
 Delete "$INSTDIR\preload.js"
 Delete "$INSTDIR\Boluomi.ico"
 Delete "$INSTDIR\LICENSE-KuroCat.txt"
 Delete "$INSTDIR\Uninstall.exe"
 RMDir "$INSTDIR"
SectionEnd
