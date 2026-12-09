param(
  [string]$Action = "shot",
  [int]$X = 0,
  [int]$Y = 0,
  [string]$Text = "",
  [string]$Out = "$env:TEMP\cx_shot.png"
)

Add-Type -AssemblyName System.Windows.Forms, System.Drawing

if (-not ("W32" -as [type])) {
Add-Type @"
using System;
using System.Runtime.InteropServices;
public class W32 {
  [DllImport("user32.dll")] public static extern bool SetCursorPos(int X, int Y);
  [DllImport("user32.dll")] public static extern void mouse_event(uint dwFlags, uint dx, uint dy, uint cButtons, uint dwExtraInfo);
  [DllImport("user32.dll")] public static extern bool SetForegroundWindow(IntPtr hWnd);
  [DllImport("user32.dll")] public static extern bool ShowWindow(IntPtr hWnd, int nCmdShow);
  [DllImport("user32.dll")] public static extern IntPtr GetForegroundWindow();
  [DllImport("user32.dll")] public static extern bool GetCursorPos(out POINT lpPoint);
  [DllImport("user32.dll", CharSet=CharSet.Auto)] public static extern int GetWindowText(IntPtr hWnd, System.Text.StringBuilder text, int count);
  public struct POINT { public int X; public int Y; }
  public const uint LEFTDOWN = 0x0002;
  public const uint LEFTUP = 0x0004;
}
"@
}

function Get-Shot {
  $b = [System.Windows.Forms.SystemInformation]::VirtualScreen
  $bmp = New-Object System.Drawing.Bitmap $b.Width, $b.Height
  $g = [System.Drawing.Graphics]::FromImage($bmp)
  $g.CopyFromScreen($b.X, $b.Y, 0, 0, $bmp.Size)
  $bmp.Save($Out, [System.Drawing.Imaging.ImageFormat]::Png)
  $g.Dispose(); $bmp.Dispose()
  return "$Out $($b.Width)x$($b.Height)"
}

switch ($Action) {
  "shot" { Get-Shot }
  "click" {
    [W32]::SetCursorPos($X, $Y) | Out-Null
    Start-Sleep -Milliseconds 120
    [W32]::mouse_event([W32]::LEFTDOWN, 0, 0, 0, 0)
    Start-Sleep -Milliseconds 60
    [W32]::mouse_event([W32]::LEFTUP, 0, 0, 0, 0)
    "clicked $X,$Y"
  }
  "dclick" {
    [W32]::SetCursorPos($X, $Y) | Out-Null
    Start-Sleep -Milliseconds 120
    [W32]::mouse_event([W32]::LEFTDOWN, 0, 0, 0, 0)
    [W32]::mouse_event([W32]::LEFTUP, 0, 0, 0, 0)
    Start-Sleep -Milliseconds 80
    [W32]::mouse_event([W32]::LEFTDOWN, 0, 0, 0, 0)
    [W32]::mouse_event([W32]::LEFTUP, 0, 0, 0, 0)
    "dclicked $X,$Y"
  }
  "text" {
    $old = [System.Windows.Forms.Clipboard]::GetText()
    [System.Windows.Forms.Clipboard]::SetText($Text)
    Start-Sleep -Milliseconds 100
    [System.Windows.Forms.SendKeys]::SendWait("^v")
    Start-Sleep -Milliseconds 200
    "pasted len=$($Text.Length)"
  }
  "key" {
    [System.Windows.Forms.SendKeys]::SendWait($Text)
    "key $Text"
  }
  "cursor" {
    $p = New-Object W32+POINT
    [W32]::GetCursorPos([ref]$p) | Out-Null
    "$($p.X),$($p.Y)"
  }
}
