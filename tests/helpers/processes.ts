/** The browsers that a test has started, or had started, told from all others by something that only their command line has. */
import { execFile } from "node:child_process";
import { promisify } from "node:util";

/** The browser processes with `text` in their command line. */
export async function processesWith(text: string): Promise<number[]> {
  const query = `Get-CimInstance Win32_Process -Filter "Name='msedge.exe' OR Name='chrome.exe'" | Where-Object { $_.CommandLine -like '*${text}*' } | ForEach-Object { $_.ProcessId }`;
  const { stdout } = await promisify(execFile)("powershell.exe", ["-NoProfile", "-NonInteractive", "-Command", query], { windowsHide: true });
  return stdout.split(/\s+/).filter(Boolean).map(Number);
}
