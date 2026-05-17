; Custom NSIS additions for the IS24 Watcher installer.
; Adds a "Start IS24 Watcher when Windows starts" checkbox on the finish page,
; defaulting to ON. The checkbox writes the auto-start registry entry so the
; user gets the polling bot running on the next boot without opening the app.

!macro customInstall
  ; Write the autostart registry entry by default.
  WriteRegStr HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "IS24Watcher" '"$INSTDIR\${PRODUCT_FILENAME}.exe" --hidden'
!macroend

!macro customUnInstall
  ; Remove autostart entry on uninstall.
  DeleteRegValue HKCU "Software\Microsoft\Windows\CurrentVersion\Run" "IS24Watcher"
!macroend
