; Benchtop installer for Windows. Built on Linux with makensis (no wine):
;   makensis -DSRC=/path/to/win-unpacked -DOUT=/path/to/Benchtop-Setup.exe tools/benchtop.nsi
;
; Installs for the current user only, so Windows asks for no administrator password,
; makes Desktop and Start menu shortcuts, and registers an entry in Add or remove programs.

Unicode true
SetCompressor /SOLID lzma
SetCompressorDictSize 64

!include "MUI2.nsh"
!include "FileFunc.nsh"

!define NAME "Benchtop"
!define PUBLISHER "Benchtop"
!define VERSION "1.0.0"
!define KEY "Software\Microsoft\Windows\CurrentVersion\Uninstall\Benchtop"

Name "${NAME}"
BrandingText "${NAME} ${VERSION} — biology lab calculators"
OutFile "${OUT}"
RequestExecutionLevel user
InstallDir "$LOCALAPPDATA\Programs\Benchtop"
InstallDirRegKey HKCU "Software\Benchtop" "InstallDir"
ShowInstDetails hide
ShowUnInstDetails hide

!define MUI_ICON "${ICON}"
!define MUI_UNICON "${ICON}"
!define MUI_ABORTWARNING
!define MUI_FINISHPAGE_RUN "$INSTDIR\Benchtop.exe"
!define MUI_FINISHPAGE_RUN_TEXT "Open Benchtop now"
!define MUI_WELCOMEPAGE_TITLE "${NAME}"
!define MUI_WELCOMEPAGE_TEXT "Fifteen bench calculators in one app: molarity and dilutions, buffers, primer Tm and annealing temperature, PCR programs, the BCA protein assay, restriction digests, qPCR and timers.$\r$\n$\r$\nIt works with no internet connection and sends nothing anywhere.$\r$\n$\r$\nIt installs for you alone, so Windows will not ask for an administrator password."

!insertmacro MUI_PAGE_WELCOME
!insertmacro MUI_PAGE_DIRECTORY
!insertmacro MUI_PAGE_INSTFILES
!insertmacro MUI_PAGE_FINISH
!insertmacro MUI_UNPAGE_CONFIRM
!insertmacro MUI_UNPAGE_INSTFILES
!insertmacro MUI_LANGUAGE "English"

Section "Benchtop" SecApp
  SetOutPath "$INSTDIR"
  File /r "${SRC}\*"
  File "/oname=benchtop.ico" "${ICON}"

  CreateShortCut "$DESKTOP\Benchtop.lnk" "$INSTDIR\Benchtop.exe" "" "$INSTDIR\benchtop.ico" 0
  CreateDirectory "$SMPROGRAMS\Benchtop"
  CreateShortCut "$SMPROGRAMS\Benchtop\Benchtop.lnk" "$INSTDIR\Benchtop.exe" "" "$INSTDIR\benchtop.ico" 0
  CreateShortCut "$SMPROGRAMS\Benchtop\Uninstall Benchtop.lnk" "$INSTDIR\Uninstall.exe"

  WriteUninstaller "$INSTDIR\Uninstall.exe"
  WriteRegStr HKCU "Software\Benchtop" "InstallDir" "$INSTDIR"
  WriteRegStr HKCU "${KEY}" "DisplayName" "${NAME}"
  WriteRegStr HKCU "${KEY}" "DisplayVersion" "${VERSION}"
  WriteRegStr HKCU "${KEY}" "Publisher" "${PUBLISHER}"
  WriteRegStr HKCU "${KEY}" "DisplayIcon" "$INSTDIR\benchtop.ico"
  WriteRegStr HKCU "${KEY}" "UninstallString" '"$INSTDIR\Uninstall.exe"'
  WriteRegStr HKCU "${KEY}" "QuietUninstallString" '"$INSTDIR\Uninstall.exe" /S'
  WriteRegStr HKCU "${KEY}" "InstallLocation" "$INSTDIR"
  WriteRegDWORD HKCU "${KEY}" "NoModify" 1
  WriteRegDWORD HKCU "${KEY}" "NoRepair" 1
  ${GetSize} "$INSTDIR" "/S=0K" $0 $1 $2
  IntFmt $0 "0x%08X" $0
  WriteRegDWORD HKCU "${KEY}" "EstimatedSize" "$0"
SectionEnd

Section "Uninstall"
  Delete "$DESKTOP\Benchtop.lnk"
  Delete "$SMPROGRAMS\Benchtop\Benchtop.lnk"
  Delete "$SMPROGRAMS\Benchtop\Uninstall Benchtop.lnk"
  RMDir "$SMPROGRAMS\Benchtop"
  RMDir /r "$INSTDIR"
  DeleteRegKey HKCU "${KEY}"
  DeleteRegKey HKCU "Software\Benchtop"
SectionEnd
