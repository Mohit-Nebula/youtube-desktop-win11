!include "LogicLib.nsh"

!macro customInit
  ; Windows 11 starts at NT 10.0 Build 22000.
  ReadRegStr $0 HKLM "SOFTWARE\Microsoft\Windows NT\CurrentVersion" "CurrentBuildNumber"
  ${If} $0 == ""
    MessageBox MB_ICONSTOP|MB_OK "YouTube Desktop requires Windows 11 (Build 22000 or newer)."
    Abort
  ${EndIf}
  IntCmp $0 22000 win11_ok win10_or_older win11_ok
  win10_or_older:
    MessageBox MB_ICONSTOP|MB_OK "YouTube Desktop only supports Windows 11 (Build 22000 or newer).$\n$\nDetected Windows build: $0"
    Abort
  win11_ok:
!macroend
