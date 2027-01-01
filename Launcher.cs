using System;
using System.Diagnostics;
using System.IO;
class Launcher {
 [STAThread] static void Main() {
   var dir = AppDomain.CurrentDomain.BaseDirectory;
   Process.Start(new ProcessStartInfo(Path.Combine(dir, @"runtime\electron.exe"), "\"" + Path.Combine(dir, "main.js") + "\"") { WorkingDirectory = dir, UseShellExecute = false });
 }
}
