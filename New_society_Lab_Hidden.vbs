Set shell = CreateObject("WScript.Shell")
Set fso = CreateObject("Scripting.FileSystemObject")

repoPath = fso.GetParentFolderName(WScript.ScriptFullName)
launcherPath = repoPath & "\New_society_Lab.bat"

If Not fso.FileExists(launcherPath) Then
  MsgBox "Launcher not found:" & vbCrLf & launcherPath, vbCritical, "Society Lab"
  WScript.Quit 1
End If

shell.CurrentDirectory = repoPath
shell.Run Chr(34) & launcherPath & Chr(34), 0, False
