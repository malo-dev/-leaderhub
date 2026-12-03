// FFI (Foreign Function Interface) — call functions of an existing native
// library (.dll on Windows) directly, without writing an addon.
// Experimental API. Run this file with:  bun scripts/ffi.ts
//
// Here we call Windows itself: kernel32.dll and user32.dll are part of the
// system. For each function we must describe its arguments and return type,
// exactly as in the Windows documentation: a wrong type can crash the process.

import { dlopen } from "bun:ffi";

if (process.platform !== "win32") {
  console.error("Cet exemple appelle des DLL de Windows.");
  process.exit(1);
}

const kernel32 = dlopen("kernel32.dll", {
  // DWORD GetCurrentProcessId(void)
  GetCurrentProcessId: { args: [], returns: "u32" },
  // ULONGLONG GetTickCount64(void) — milliseconds since Windows started
  GetTickCount64: { args: [], returns: "u64" },
  // DWORD GetCurrentDirectoryA(DWORD bufferLength, char* buffer)
  GetCurrentDirectoryA: { args: ["u32", "buffer"], returns: "u32" },
});

const user32 = dlopen("user32.dll", {
  // int GetSystemMetrics(int index) — 0 = screen width, 1 = screen height
  GetSystemMetrics: { args: ["i32"], returns: "i32" },
});

// 1. No argument, a number comes back.
const pid = kernel32.symbols.GetCurrentProcessId();
console.log("PID (kernel32)  :", pid, "| process.pid :", process.pid);

// 2. A 64-bit result arrives as a BigInt.
const uptimeMs = Number(kernel32.symbols.GetTickCount64());
console.log("Windows allumé  :", (uptimeMs / 3_600_000).toFixed(1), "heures");

// 3. Arguments.
const width = user32.symbols.GetSystemMetrics(0);
const height = user32.symbols.GetSystemMetrics(1);
console.log("Écran           :", `${width} x ${height}`);

// 4. Getting text back: we give the function a buffer (a block of memory),
//    it writes the text in it and returns how many bytes it wrote.
const buffer = new Uint8Array(1024);
const length = kernel32.symbols.GetCurrentDirectoryA(buffer.length, buffer);
// The "A" functions answer in the Windows code page; latin1 is close enough here.
console.log("Dossier courant :", new TextDecoder("latin1").decode(buffer.subarray(0, length)));

// Unload the libraries when finished.
kernel32.close();
user32.close();
