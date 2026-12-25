!macro NSIS_HOOK_POSTINSTALL
  ; Notify Windows Shell to refresh Explorer and taskbar icon caches after install/update (no admin required)
  System::Call 'shell32::SHChangeNotify(i 0x08000000, i 0, p 0, p 0)'
!macroend
