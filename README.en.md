# SCMCU IDE for VS Code (SC8 Series MCUs)

**English** | [简体中文](README.md)

[![License: MIT](https://img.shields.io/badge/license-MIT-blue.svg)](LICENSE)
[![Version](https://img.shields.io/badge/version-0.9.13-orange.svg)](https://github.com/wanguyouy/SCMCU_IDE-VSCODE-Plugin/releases)

**Repository (Gitee mirror is faster inside mainland China):**

| Platform | URL |
|---|---|
| GitHub | https://github.com/wanguyouy/SCMCU_IDE-VSCODE-Plugin |
| Gitee (China mirror) | https://gitee.com/wangzhengyangsb/zhongweiscmcuidevscodecha |

Compile SC8F/SC8P series MCU projects inside VS Code using the SCMCU_IDE toolchain
(MPLAB XC8 / PICC). Supports hardware option editing, chip switching, automatic compiler
detection and click-to-source error navigation, and produces `.scx` programming files whose
**checksums match the official programmer byte for byte**.

It also bundles **SCMCU programmer detection** (live model name in the status bar),
**Build and Flash**, and **Flash Without Building**. Both flashing paths are verified
end-to-end on real hardware, covering the SCMCU Writer programmer and the CMS-ICE6 emulator.

## Features

| Command | Description |
|---|---|
| `SCMCU: Build (Generate .hex + .scx)` | Compile the project (reads Device / source order / config words from `.scw`), emit `.hex` + `.scx`, print **CfgCRC / CfgSum** |
| `SCMCU: Build and Flash` | Build, then connect the programmer and flash automatically (Writer takes `.scx`, CMS-ICE6 takes `.hex`) |
| `SCMCU: Flash (Without Building)` | **Skip compilation** and flash the last firmware in `build/` — handy after changing hardware options |
| `SCMCU: Hardware Options` | GUI for WDT / PROTECT / LVR_SEL / FCPU_DIV etc.; writes back to `.scw` **and** the config-word area of an existing `.scx` (singleton window) |
| `SCMCU: Select Chip Model` | Pick a device from the IDE chip library, update `Device=` in `.scw` |
| `SCMCU: Source File Manager` | List / add / remove / reorder `SourceFile=` entries (buttons or **drag and drop**; order is compile order), written back immediately |
| `SCMCU: Configure Compiler Directory` | Point the extension at an SCMCU_IDE installation |
| `SCMCU: Detect Compiler Automatically` | Scan common install paths, drive letters and the `SCMCU_IDE_HOME` environment variable |
| `SCMCU: Set Chip Model (Without .scw)` / `Set Configuration Words (Without .scw)` | Write workspace settings directly from an input box (scw-less mode) |
| `SCMCU: Startup` | Manual activation — if you answered "don't load" in the `.scw`-missing prompt, run this later |
| `SCMCU: Normalize Configuration Words` | Repair the "borrowed chip width" bug in scw-less mode (normally runs automatically on load) |

**Status bar:**

- **Left** button group (single click): `$(chip)` chip (click to switch) · `$(settings-gear)` hardware options · `$(debug-start)` build · `$(cloud-download)` flash only · `$(zap)` build and flash · `$(files)` sources
- **Right** side: programmer detection (`$(circuit-board) WRITER8 LITE` / `CMS-ICE6 (emulator)`). Click to refresh; polls every 5 s while the window is focused
- When no `.scw` is found, a "Load" notification appears (single button; ignored after ~20 s = don't load this time). `scmcu.noScwBehavior` can force load / never load

## Getting Started

1. Open a project folder or its parent in VS Code. If prompted, choose the `.scw` to use.
2. On first use run `SCMCU: Detect Compiler Automatically` (or `Configure Compiler Directory`)
3. Run `SCMCU: Build (Generate .hex + .scx)` — output lands in `build/`:
   - `<name>.hex`: Intel HEX program file
   - `<name>.scx`: programming file (config words + program, directly usable by SCMCU_Writer)
4. Change hardware options (LVR, WDT, ...) → `SCMCU: Hardware Options` → select → save
5. Switch chip → click the chip name in the status bar → select
6. Manage sources → click "Sources" in the status bar, or run `SCMCU: Source File Manager` → add / remove / move up and down (order is compile order; do not shuffle it)

## Multi-project workspaces

The extension searches all workspace folders recursively for `.scw` files, including uppercase extensions. A single project is selected automatically. With multiple projects, the picker shows paths and remembers the last selection. Click the project name on the left of the status bar, run **SCMCU: Select Project**, or right-click a file and choose **Set as Current Project**. Opening a source file leaves the selection unchanged.

- Creation, deletion and renames trigger a rescan. Use **SCMCU: Refresh Projects** to rescan manually. `scmcu.projectSearchExclude` skips `.git`, `.svn`, `node_modules` and `.scmcu` by default.
- Selection is locked during builds and flashing. Switching closes the old chip and source panels. If the project disappears, select another one. With no projects, the existing source-only mode lets you choose a workspace folder.
- Relative paths start at the selected file's directory. The `.scw` owns the device, configuration words and source order. Toolchain and programmer settings are shared.
- Run **SCMCU: Open Current Project Configuration** and save as `.scmcu/<name>.json` beside the project, e.g. `.scmcu/app.json` for `app.scw`. JSON completion and type hints are provided. Omitted fields inherit VS Code settings.

```json
{
  "sourceDirs": ["src", "drivers"],
  "includeDirs": ["inc", "drivers/include"],
  "outputName": "app"
}
```

The default output is `build/`. Projects sharing a directory get separate subdirectories such as `build/app/`. An explicit relative `buildDir` in the project JSON takes precedence; choose distinct output paths. Rebuild before flashing after changing the project count or output settings.

## Building Without a `.scw` File

For projects that only have `.c/.asm/.s` sources and no official `.scw`. The extension no
longer requires a `.scw`; it reads the device and config words from settings and scans the
sources itself.

Prerequisites (in `settings.json`, the extension settings page, **or** the command palette):

- `scmcu.device` (**required**): device name, e.g. `"SC8F052A04"`. Empty = build fails with a hint.
- `scmcu.configWords` (**recommended**): 4 config words as hex strings, e.g. `["0x1FFF","0x3FFF","0x3FFF","0x3FFF"]`.
  **Empty means the chip's unprogrammed default**, and the build prints a ⚠️ warning — check the
  hardware options (oscillator / watchdog / LVR) before flashing, or the firmware may not run.
- `scmcu.sourceFiles` (**optional**): source list relative to the project root, order-sensitive.
  `[]` (default) = scan every `.c/.asm/.s`; non-empty = compile in that exact order. **Takes priority over scanning.**

Behavior:

- As soon as `scmcu.device` is set, the status bar shows **chip** (click to change), **hardware options**, **build** and **sources**. With a `.scw` present the panels write to the `.scw`; without one they write to the workspace settings.
- Sources: `scmcu.sourceFiles` if non-empty, otherwise every `.c/.asm/.s` outside `build/`, `node_modules/`, `.git/`, in alphabetical order.
  **Note:** XC8 psect allocation depends on compile order. If alphabetical order breaks linking, maintain an ordered list through the Source File Manager (which writes `scmcu.sourceFiles`), or keep using `.scw`'s `SourceFile=` lines.
- Output is the same `build/<name>.hex` + `build/<name>.scx`, with identical compiler flags and CfgCRC/CfgSum as `.scw` mode.

## Configuration Word Normalization (Anti Cross-Chip Contamination)

On 14-bit parts (SC8F052 and friends, unprogrammed value `0x3FFF`), a `scmcu.configWords`
array copied wholesale from a 16-bit part (SC8F072, `0xFFFF`) produces **wrong high bits**
(typically `FFFB,FAEF,FFFF,FFFF` where `3FFB,3FEF,3FFF,3FFF` is correct) — the chip then runs
with scrambled hardware options. Two layers of protection:

- **Automatic:** on project load, when "no `.scw` + `scmcu.device` set + `scmcu.configWords` filled by hand" all hold, normalization runs once. It writes back **only if something changed** (and best-effort syncs the `.scx` in `build/`), printing `before → after`. Correct or blank projects are skipped silently. Once per workspace; re-run with the command below.
- **Manual:** `SCMCU: Normalize Configuration Words`.

Rules (`normalizeConfigWordsCore`, `src/chip.ts`):

- Bits **defined** by the chip template `mcu/config/<chip>.cfg` (hardware-option bits) keep their current value
- **Undefined** fixed bits are reset to the unprogrammed value for that width (**idempotent**: running twice changes nothing)
- High bits are cleared against the chip width (`& hexmcu`)
- Pure 16-bit parts (`hexmcu = 0xFFFF`) get **only the width mask, no undefined-bit reset**, so SC8F072's
  `FAEF` (hidden bits 4/8/10 = 0) is not silently flipped to all ones

Chip width comes from `HEXMCU` in the `.ini`, falling back per model (`resolveHexmcu`:
SC8F05x / SC8F070 and similar 14-bit → `0x3FFF`; SC8F072+, FC*/SC8P* → `0xFFFF`).

## Sample Build Output

```
[SCMCU] chip: SC8P052B  ROM: 1024 words
[SCMCU] sources(8): main.c interrupt.c motor.c key.c LED.c battery.c CMP.c sleep.c
[SCMCU] include: src | inc | data/include
[SCMCU] config words: 3FF3,3FAB,3FFF,FFFF
[SCMCU] options: WDT=DISABLE  PROTECT=ENABLE  LVR_SEL=2.0V  FCPU_DIV=4T  ICSPPORT_SEL=NORMAL  EXT_RESET=DISABLE
[SCMCU] programming file: ...\build\SCMCU_Project.scx (2304 bytes)
[SCMCU] CfgCRC(Hex) -- 0x9202  CfgSum(Hex) -- 0x156D
[SCMCU] build succeeded
```

> **You no longer have to decode hex config words in your head.** The `options:` line right after
> the config words is a reverse lookup through the chip template `mcu/config/<chip>.cfg` — the very
> same definition the IDE's hardware-options panel uses — in the same order (WDT / PROTECT / LVR_SEL /
> FCPU_DIV / ICSPPORT_SEL / EXT_RESET ...). A section whose bits match nothing prints `= ?`. The line
> is omitted when the template is missing or the chip is unknown to the IDE.

## Matching the Programmer Checksum (CfgSum / CfgCRC)

Open the generated `.scx` in the official SCMCU_Writer and the displayed **CfgSum / CfgCRC match
exactly**. The algorithm mirrors `GetCheckSum` / `GetDataCRC16` decompiled from `Writer.Core.dll`:

```csharp
// GetDataCRC16:  GetCRC16L_1021_FFFF_0000(0xFFFF, romDatas + bootRom + GetConfigByteDatas())
// GetCheckSum:   num2 += ConfigDatas[i] & 0xFF;  if (McuType==CMSCore) num2 += ConfigDatas[i] >> 8;
```

```
CfgSum = (Σ program bytes [0x100,end) + Σ first N config words [low byte + (CMSCore ? high byte : 0)]) & 0xFFFF
CfgCRC = CRC-16/CCITT-FALSE (poly=0x1021, init=0xFFFF, xorout=0) over [program bytes + low & high bytes of the first N config slots]
N      = number of config words for that part (slots that participate in the checksum)
```

> The `.scx` config area is a **fixed 4 slots** (`buildScx` writes 8 bytes), but the programmer only
> consumes the first N slots according to the **chip database**: SC8F052 = 2, SC8F072 = 4. **N comes from
> the measured `CFG_WORD_COUNT` table**, not from how many words `.scw` lists — `.scw`'s `config=` pads with
> `FFFF` up to 4 (e.g. SC8F052's `3FFB,3FEF,FFFF,FFFF` is really 2 words). Unknown parts are derived from
> the chip template `mcu/config/<chip>.cfg` (max word index + 1), defaulting to 4.
> An early "count only contiguous non-0xFFFF slots" rule counted 0 for SC8F072 (slot 0 = `FFFF`), while a
> hardcoded 4 broke SC8F052. Both were wrong.

Measured samples (verified digit by digit against the official SCMCU_Writer display):

| Project | Chip | Config words | N | CfgSum | CfgCRC | Note |
|---|---|---|---|---|---|---|
| test1 | SC8F052 | 3FFB,3FEF | 2 | A5AE | 20CD | ✓ matches the programmer (2 slots) |
| test2 | SC8F052 | 7FFF,FFEF | 2 | AA75 | 9665 | older-algorithm sample (also 2 slots, same rule) |
| test3 | SC8F072 | FFFF,FAEF,FFFF,FFFF | 4 | 4619 | EC0D | ✓ matches the programmer (4 slots) |

> Adding a new part: if CfgSum/CfgCRC disagree with the programmer, first confirm the config-word count
> and whether it is CMSCore (non-CMS cores add only the low byte). Then add the part to `CFG_WORD_COUNT` /
> `NON_CMS_CORE` in `src/scx.ts`.

## Programmer Detection (status bar, right side)

Detects connected SCMCU devices on Windows and shows the model live. Two families:

**Writer programmers** (USB HID, **VID 0x1209**; device table decompiled from `Writer.Core.dll`),
normal vs. bootloader mode:

| Model | Normal PID | Bootloader PID |
|---|---|---|
| WRITER8 LITE | 0x0201 | 0x0101 |
| WRITER V8 | 0x0032 | 0x0011 |
| WRITER V8 PRO | 0x0023 | 0x0021 |
| ICE8 PRO | 0x1502 | 0x1102 |

**ICE emulators** (a different VID):

| Model | VID | PID | Note |
|---|---|---|---|
| CMS-ICE6 | 0x0925 | 0x0283 | Manufacturer string `CMS ICE`; enumerates as a "USB input device"; status bar shows `CMS-ICE6 (emulator)` |

> ✅ CMS-ICE6 is an **emulator** (VID `0x0925`) using the IDE's private download channel.
> **Both "Build and Flash" and "Flash Without Building" support it**: the download session of the
> official IDE V2.00.17 is replicated frame by frame (captured with a Frida hook on `WriteFile`,
> 2026-11-26) by `flash/ice6_flash.py` — pure Python standard library via ctypes, zero pip dependencies.
> When an ICE6 is detected the extension flashes the `.hex` through that script, with
> **no SCMCU Writer and no official IDE required**.
>
> 📦 **The runtime ships inside the extension** (`flash/py/`, official embeddable Python 3.11.9, trimmed to
> ctypes / unicodedata and friends): install the vsix and you can flash — **no separate Python needed**.
> `SCMCU_BUILD_PY` overrides it with your own interpreter (useful when hacking on the script).
>
> ⚠️ Two preconditions:
> - **The target board must be powered**: VDD is supplied by the debugger, and the IDE offers only
>   **5 V / 3.3 V / external supply** — there is no higher setting. With power removed or a bad contact,
>   frames still go out but nothing is written.
> - **Close SCMCU IDE before flashing** — it grabs the HID device and cuts target power (symptom: every
>   subsequent block reads back `0xFF`).
>
> 💡 Don't confuse **target VDD** with **programming high voltage**: the VPP needed to erase and write the
> die is generated by the ICE6's **internal charge pump**, controlled by parameters such as `VPPMODE`
> (measured `0x0089`) in the `0x17` frame — the host only sends the parameters. It is neither the VDD
> setting in the IDE nor something you wire up externally; injecting external high voltage will destroy
> the chip.

- Detected once on load; polled **every 5 seconds while the window is focused** (USB enumeration costs ~1 s per pass; the timer stops on blur)
- Clicking the status bar refreshes and pops the result; the tooltip carries VID / PID / mode; bootloader mode shows `(Boot)` and suggests the Writer firmware update
- Not connected → `Programmer: not connected`; detection failure → `Programmer: detection failed`; unknown PID → "unknown programmer" (ready for future hardware)
- Implementation (`src/programmer.ts`, pure Node and unit-testable): tries `pnputil /enum-devices /connected /deviceids`, falls back to `Get-PnpDevice`; VID allow-list `1209` / `0925`; Windows only

## Build and Flash / Flash Only

Both commands share one flashing path; the only difference is whether they compile first:

| Command | Status bar | Behavior |
|---|---|---|
| `SCMCU: Build and Flash` | `$(zap)` | build → flash `build/<name>.hex` (+`.scx`) |
| `SCMCU: Flash (Without Building)` | `$(cloud-download)` | flash the **previous** firmware in `build/`, no rebuild |

"Flash only" is for: re-flashing after a hardware-option change, moving to a fresh target board,
or simply burning an already-built image once more.

Prerequisite: a programmer over USB (Writer **or** CMS-ICE6), chip seated, target powered.

> **If you have used the official SCMCU IDE, close it and replug the ICE6 USB once before flashing.**
> After the IDE exits, the ICE6 can be left in a state where every command answers `03`, erase works,
> but not a single data bit lands (pitfall ⑩ below). Software cannot clear it. The script detects and
> warns, but a replug beats a wasted run.

**Channel selection is automatic** (`detectProgrammers()` keys off USB VID):

| Channel | VID | Dependency | Flashing input |
|---|---|---|---|
| Writer programmer | `0x1209` | official `SCMCU_Writer` installed locally (its chip library is reused) | `.scx` + bundled helper |
| CMS-ICE6 emulator | `0x0925` | none (runtime bundled) | `.hex` + bundled `flash/ice6_flash.py` |

### Writer Channel (VID 0x1209)

After building the `.scx`, the extension spawns the bundled helper `flash/ScmcuFlashHelper.exe` —
**no Writer GUI involved**. The helper loads `Writer.Core.dll` from the Writer installation through
`AssemblyResolve` (so the install directory stays untouched) and reuses its encrypted chip library
(SQLite, passphrase `cmsxc`) and USB HID protocol, with timing identical to the Writer GUI:

```
build → .scx → connect programmer (version handshake / WriterID check)
     → 0x61 info frame 1 (Series/Type/segment sizes/WriterCount/CRC32) → 0x21 chip name + note
     → ROM/Config/EE segments (57 B per block, ACK each) → 0x60 whole-image CRC → 0x50 finish (run)
```

| Item | Detail |
|---|---|
| Entry points | `SCMCU: Build and Flash` / `SCMCU: Flash (Without Building)`; status bar `$(cloud-download)` / `$(zap)` |
| `scmcu.writerPath` | Writer install directory; **empty = auto-scan** (drive roots / `Work` / `Program Files` / `gat/sheet/中微` for an `SCMCU_Writer*` containing `library` + `data`) |
| `scmcu.flashCount` | Maximum offline programming count (WriterCount); **`0` = unlimited (default)**, a positive integer caps how many times the programmer may flash this firmware (production anti-overrun). It is *not* the number of chips |
| Errors | programmer not connected / unsupported model / part missing from chip library / file parse failure — all with explanatory messages |
| Troubleshooting | helper `--probe` verifies the chain only (connect → chip library → `.scx` parse), no flashing |
| Dependency | x86 / .NET Framework 4.x (ships with Win7+); without the .NET SDK, rebuild via `npm run build:helper` |

### CMS-ICE6 Channel (VID 0x0925)

Uses the compiled `.hex` plus the bundled script — **no SCMCU Writer, no official IDE**. The script
reproduces the complete download session of official IDE V2.00.17 segment by segment
(Frida hook on `WriteFile` + end-to-end verification on real hardware, 2026-11-26), in pure Python
standard library (ctypes), zero pip dependencies.

> **Runtime is bundled**: `flash/py/python.exe` (trimmed official embeddable 3.11.9). Install the vsix
> and flash — **no system Python required**. `SCMCU_BUILD_PY` overrides the interpreter.

**Frame sequence:**

| # | Frame | Purpose |
|---|---|---|
| ① | `0x50 0x53` / `0x1A` | PS self-test + target link; if not ready, `0xA6 0x78` → `0x52` to reconnect the target |
| ② | `FC` → `18` → `1B` | Session handshake |
| ③ | `0x17` | Chip ID / ROM size / high-voltage params (ERASE · PROGTIME · **VPPMODE=0x89**); VPP is generated by the ICE6 hardware itself; must ACK `03` |
| ④ | `0C 02 10` | Enter programming state |
| ⑤ | `0x01` × N | Program block by block, **word address** stepping `0x18`, 48 B per frame (24 words), one ACK per frame for flow control |
| ⑥ | `03` (config = FF) → `0C 01 04` | Clear the config area → leave programming state |
| ⑦ | `0x06` × 64 | Whole-image read-back verify |
| ⑧ | `03` (config = actual) → `0C 01 04` | Write config words (read from the `0xA0` slots of the sibling `.scx`, so a different project cannot miswrite) |
| ⑨ | `0D` → `0B` → `04` → `0F` → `13` → `11`×8 → `09`×4 | Teardown sequence (see pitfall ⑨) |

**Output**: one line per step; raw protocol frames are muted by default (`--debug` to unmute) and
in-flight percentages go to the **VS Code status bar**, not the output panel.

```
[SCMCU] detected CMS-ICE6 (VID 0x0925/PID 0x0283)
──── CMS-ICE6 download ────
firmware    c:/.../build/SCMCU_Project.hex  (4096 bytes, 14 blocks to program)
config      FFF7 FAEF FFFF FFFF   (from SCMCU_Project.scx)
options     WDT=DISABLE  PROTECT=ENABLE  LVR_SEL=1.8V  FCPU_DIV=4T  ICSPPORT_SEL=NORMAL  EXT_RESET=DISABLE
erasing
erase done
programming
program done  14/14 frames, ACK 14 (0.1s)
verifying
verify done   64/64 pages, 0 word differences (3.7s)
result        ✅ verified · 5.6s
*** download succeeded ***
```

| Displayed | Underlying action |
|---|---|
| firmware | the `.hex` to flash and how many blocks are non-blank (blank blocks are skipped) |
| erase | `0x17`: full-chip erase + high voltage ready (there is no separate erase command) |
| program | `0x01` × N frames |
| verify | `0x06` whole-image read-back compare |

`reflash` / `re-verify` rows appear only when the first verify pass found differences; the `result`
row appends `reflash N rounds / reconnected N times / N pages unreadable` only when non-zero.

#### Pitfalls (look up by symptom)

| # | Symptom | Root cause | Handling today |
|---|---|---|---|
| ① | Every command answers only `03 31 34`; communication works but nothing is written | The captured wire bytes already contain a leading ReportID (`0x00`), shifting the whole frame by one byte | Strip the first byte before writing |
| ② | Only the model query `50 53` answers; everything else returns `14` | The target link is down (the IDE reconnects it on startup) | Replicate `A6 78` → `52` (answers `[CMSC] OPTION_REG=…`) → `1A` warm-up; refuse to flash if the probe fails |
| ③ | Whole-image verify reports thousands of false mismatches | Right after programming the ICE6 answers slowly; a short timeout looks like corrupt data | Wait after programming; use a generous timeout for verify and retry unreadable blocks individually |
| ④ | After frame ~40 the whole image reads `FF`; the process hangs at 0 % CPU | Interleaving reads with programming frames wedges the programming state machine; `GetOverlappedResult(..., bWait=True)` waits unbounded | No reads during programming; every overlapped wait is bounded and raises `IOError` on timeout, then reconnects |
| ⑤ | The first pass misses several blocks; later frames are rejected | Programming ACKs pile up and fill the HID input queue (23 blocks lost, measured) | Read exactly one ACK per frame, doubling as flow control (~1 s for 86 frames) |
| ⑥ | Read-back is garbage like `11 1B 11 1B …` | No session handshake before reading (`FC` `18` `1B` + `52`) | Handshake before reading; the ±8-word offset read remains only as a fallback (once misdiagnosed as an `0x560` address quirk) |
| ⑦ | Used to believe "the old firmware wasn't erased" | `0x17` performs the full-chip erase by itself; the IDE has no separate erase command | Program only non-blank blocks: an 82-block image became 13 blocks, everything past `0x0200` reads `FF`, zero residue |
| ⑧ | The top 6 bits of instruction words never verify | `0x06` returns only the low byte of each word; the second byte is always `0x00` (the IDE behaves the same) | Verify at 8-bit granularity; this is a protocol/hardware limit, not a script bug |
| ⑨ | **The debugger must be power-cycled after every flash before flashing again** | The teardown sequence `0D/0B/04/0F/13 + 11×8 + 09×4` was missing, leaving the device in a "erase works, write never lands" state | Teardown lives in `finally` and runs even when verify fails; teardown frames cannot be replayed out of context (the device falls into the data-stream state) |
| ⑩ | After using the official IDE nothing writes again: every command answers `03`, ACKs arrive, erase works, but not one data bit lands | A state the IDE leaves behind on connect; no software release command exists (`A6 78` returns `14`; the state frame changes from `09 01 00 00` to `09 F6 01 01`) | If the first verify reads back almost all `FF` with differences all `FF`, report immediately and tell the user to **replug the ICE6 USB** instead of burning 6 pointless reflash rounds |

## Settings (`settings.json`)

| Key | Description |
|---|---|
| `scmcu.compilerPath` | SCMCU_IDE `data\bin` directory (contains picc.exe); empty = auto-detect |
| `scmcu.idePath` | SCMCU_IDE installation root (contains `mcu\config`); empty = auto-detect |
| `scmcu.buildDir` | Build output directory, default `build` |
| `scmcu.outputName` | Output base name, default `SCMCU_Project` |
| `scmcu.sourceDirs` | **C source directories** relative to the project root (empty string = root), default `["src"]` |
| `scmcu.includeDirs` | **Header include directories** relative to the project root (empty string = root), default `["inc"]`, passed as `-I` |
| `scmcu.device` | **Required in scw-less mode**: chip model, e.g. `"SC8F052A04"`; empty makes that mode fail with a hint |
| `scmcu.configWords` | **Recommended in scw-less mode**: 4 config words as hex strings, e.g. `["0x1FFF","0x3FFF","0x3FFF","0x3FFF"]`; empty uses the chip default (with a build warning) |
| `scmcu.sourceFiles` | **Optional in scw-less mode**: source list relative to the project root, order = compile order; `[]` = auto-scan (maintain via the Source File Manager) |
| `scmcu.noScwBehavior` | Behavior when no `.scw` is found: `prompt` (default, asks in the corner) / `load` (load anyway) / `skip` (don't load; `SCMCU: Startup` re-enables) |
| `scmcu.writerPath` | SCMCU_Writer installation directory (for Build and Flash); empty = auto-scan |
| `scmcu.flashCount` | Maximum offline programming count (WriterCount), default `0` = unlimited; a positive value caps how many times this firmware may be flashed |

## Error Navigation (Problems Panel)

Compiler errors and warnings are parsed into the VS Code **Problems** panel (`--errformat` makes
picc emit machine-readable diagnostics); clicking an entry jumps to the source line. The raw build
log stays in the "SCMCU" output channel.

## How It Works (and why it matches the IDE)

- **Source order**: compiled in `.scw` `SourceFile=` order — XC8 psect allocation depends on compile order, and a different order yields a different binary (measured: alphabetical vs. IDE order differed in 504 places).
- **Compiler flags**: identical to the IDE (extracted from the header of the IDE-generated `startup.as`):

  ```
  --fill=0xFFFF --output=intel -D__DEBUG=1 -g --asmlist --warn=-9 --runtime=default,
  --opt=-local,-asmfile,-speed,+space,-debug --stack=compiled:auto:auto:auto
  --addrqual=request --mode=pro
  ```
- **Config words**: read from the `.scw` `config=` line (the IDE's authoritative values, including hidden-bit rules) and written into the 4 16-bit slots at `0xA0` in the `.scx`.
- **Chip parameters**: `ROMSIZE` (program area) and `HEXMCU` (unprogrammed word value) from the IDE's `mcu/ini/<chip>.ini`. When `HEXMCU` is missing, a per-model fallback applies (14-bit SC8F05x/SC8F070 → `0x3FFF`, other 16-bit → `0xFFFF`), and config-word math ends with `& hexmcu` to clear the high bits.
- **`.scx` header**: chip name + `!` (the programmer identifies firmware by `!`; 8-character names such as SC8P052B do not truncate it).

## Project Layout

```
src/
├── extension.ts         # entry: command registration + status bar + auto-normalize / programmer / flash wiring
├── build.ts             # build orchestration + diagnostic parsing + CfgCRC/CfgSum output
├── chip.ts              # .scw parsing, chip list, cfg templates, config-word math (normalizeConfigWordsCore)
├── compiler.ts          # compiler directory discovery (settings / common paths / drives / env var)
├── scx.ts               # .scx generation + checksum computation
├── programmer.ts        # programmer/emulator detection (USB HID VID 0x1209 Writer + 0x0925 CMS-ICE6; pure Node, testable)
├── flash.ts             # one-click flash: detect device -> Writer via helper / CMS-ICE6 via bundled Python
└── webview/
    ├── hardwareOptions.ts  # hardware options panel (singleton)
    └── sourceManager.ts    # source file manager (buttons / drag reorder)
flash/
├── ScmcuFlashHelper.cs   # Writer channel helper source (net40/x86, references Writer.Core.dll, AssemblyResolve)
├── ScmcuFlashHelper.exe  # helper binary (rebuild with build_helper.py)
├── build_helper.py       # one-shot helper rebuild on machines without .NET SDK (pulls Roslyn from NuGet)
├── ice6_flash.py         # CMS-ICE6 download orchestration: handshake -> erase -> program -> verify -> teardown
├── ice6_flash_core.py    # ICE6 protocol primitives (HID I/O, control frames, block codec)
└── py/                   # bundled embeddable Python 3.11.9 runtime (zero environment dependencies)
test/
├── configWords.regression.js  # config-word regression (15 assertions against out/chip.js)
├── programmer.regression.js   # programmer detection regression (22 assertions incl. CMS-ICE6, pure functions)
└── fixtures/ide/mcu/          # chip templates .cfg/.ini copied from SCMCU_IDE (stand-in for <idePath>)
images/icon.png            # extension icon
```

## Development

```bash
npm install          # install dependencies
npm run compile      # TypeScript build
npm test             # regressions (15 config-word + 22 programmer assertions against out/chip.js,
                     #   using test/fixtures to emulate the IDE chip data; no SCMCU_IDE install needed)
npm run package      # package the .vsix (scmcu-vscode-<version>.vsix, bundles flash/py, ~7 MB)
```

F5 debugging: open this folder and press F5 to launch the extension development host.

Rebuilding the flash helper (no .NET SDK needed, the script pulls the Roslyn Toolset 4.8 from NuGet):

```bash
npm run build:helper           # or: python flash/build_helper.py
# output: flash/ScmcuFlashHelper.exe (x86 / .NET Framework 4.x)
```

> `npm run package` no longer rebuilds the helper automatically (that used to abort when fetching
> Roslyn failed behind a proxy). Run `npm run build:helper` separately after touching the helper source.

> Test fixtures under `test/fixtures` are copied from the official SCMCU_IDE `mcu/{config,ini}`
> (SC8F052 / SC8F072 templates); see `test/fixtures/README.md` for provenance and refresh steps.

## FAQ

### Why does every command show an extra English line underneath in the Command Palette?

It isn't a duplicate registration — it's **two lines of the same entry**: the localized label on the
first line, `title.original` on the second. VS Code only does this when the **display language is not
English** (`isDefaultVariant()` returns true only for `en` / `en-*`), so that a command can still be
found by its English name.

- Press `↓` once and the highlight **skips over** the English line to the next command — proof that it is one entry with two lines;
- There is no setting to turn it off; the keyboard shortcuts list (`Ctrl+K Ctrl+S`) shows the same extra English column;
- Commands whose title has no English original (not localized) never show a second line.

Nothing breaks: command IDs are unique, handlers register once, and clicking either line runs the same command.

## Version History

| Version | Highlights |
|---|---|
| **v0.9.13** | Recursive `.scw` discovery + project switching and per-project settings; fixed 64-bit Windows HID enumeration and improved CMS-ICE8 PRO detection |
| **v0.9.12** | English docs `README.en.md` (1:1 with the Chinese edition) + English TL;DR at the top of `README.md`; corrected the `flashCount` description |
| **v0.9.11** | Chinese/English localization (`l10n`): command titles, setting descriptions, webviews and logs follow the VS Code display language |
| **v0.9.10** | Bundled Python runtime (vsix ~7 MB), works right after install, no system Python needed |
| **v0.9.9** | Download log reduced to plain text: `erasing/done`, `programming/done`, `verifying/done` |
| **v0.9.8** | One result line per step; in-flight percentage moved to the status bar; removed "replicating the IDE" wording |
| **v0.9.7** | Config words decoded into hardware options (`WDT=DISABLE …`); download stages made visible |
| **v0.9.6** | CMS-ICE6 one-click download completed; added "Flash Without Building" and status bar buttons |
| **v0.9.5** | Config slot count read from `CONFIGLENTH`; CfgCRC/CfgSum now fully match Writer (up to 16 slots) |
| **v0.9.4** | Helper output decoded as UTF-8, fixing garbled `[STEP]/[INFO]` Chinese text |
| **v0.9.3** | Build/flash output decoded as GBK; warnings support Ctrl+click navigation |
| **v0.9.2** | Status bar buttons reduced to icons; wafer trim data download added |
| **v0.9.1** | Fixed standalone-programming options/count; fixed source manager infinite loop |
| **v0.9.0** | Config-word normalization, programmer detection, Build and Flash (Writer channel) |
| **v0.8.x** | Source file manager; hardware options and source panels usable in scw-less mode |
| **v0.7.0** | Extension icon; earlier features described above |
| **v0.6.x** | Configurable source/include dirs, error navigation, CfgCRC/CfgSum alignment, 8-character chip name fix |
| **v0.3.x** | Singleton hardware-options window, status bar chip switch and build button |
| **v0.1.x** | Basic build + hardware options + automatic compiler detection |

### v0.9.13 details

- **Multi-project workspaces**: recursively discover `.scw` files across workspace folders, switch via the status bar or context menu, and remember the last selection.
- Override settings in `.scmcu/<name>.json`. Projects sharing a folder get separate build directories by default.
- Fixed HID enumeration handle truncation on 64-bit Windows that caused `HID device 0925:0283 not found`.
- Use USB product descriptions to distinguish CMS-ICE6 and CMS-ICE8 PRO devices sharing `0925:0283`. ICE8 PRO detection was verified; flashing remains untested.

### v0.9.12 details

- Added `README.en.md`, structurally 1:1 with the Chinese edition (23 headings, every table section by section),
  keeping the measured protocol details: the three VDD settings (5 V / 3.3 V / external supply), VPP generated
  by the ICE6's internal charge pump with `VPPMODE=0x0089` in the `0x17` frame, the session frame sequence
  `FC → 18 → 1B → 17 → 0C 02 10`, the Frida `WriteFile` capture method, and all ten pitfalls.
- Added an **English TL;DR** at the top of the Chinese `README.md` (what it is / what you need / three steps):
  the VS Code Marketplace renders only `README.md` and has no README localization, so that block is the only
  part a non-Chinese reader sees in the extension store.
- Corrected the stale `scmcu.flashCount` description: it is the **maximum offline programming count, `0` = unlimited
  (default)**, not a number of chips (matches `default: 0` in `package.json` and `cfg.get('flashCount', 0)` in
  `src/extension.ts`).
- The vsix now ships both `README.md` and `README.en.md` (`!README.en.md` added to `.vscodeignore`).

### v0.9.11 details

- Adopted the localization skeleton from community PR #3: `package.nls.json` / `package.nls.zh-cn.json`
  (30 manifest keys) plus `l10n/bundle.l10n.json` / `l10n/bundle.l10n.zh-cn.json` (173 runtime strings);
  every UI string in `src/` now goes through `vscode.l10n.t()` — 179/179 calls resolve in the Chinese bundle.
- Added `"l10n": "./l10n"` to `package.json`: without it the bundle is never loaded and the UI silently falls back to English.
- Kept the `@@P` progress marker protocol; `src/flash.ts` gained a `progressLabels` map so the status bar reads `Erasing / Programming / Verifying` in English.
- The Chinese README remains the default document (it carries measured protocol details such as VPP and `0x0089`); PR #3's rewrite that made English the default was not taken. English docs now live in `README.en.md`.

### v0.9.10 details

- Added `flash/py/` to the vsix: official embeddable **Python 3.11.9** (Win x64) keeping `python.exe`,
  `python311.dll`, the stdlib zip, `_ctypes.pyd`, `unicodedata.pyd` and vcruntime, dropping ssl, sqlite,
  crypto, lzma and friends (11.2 MB unpacked, ~7 MB in the vsix).
- `src/flash.ts` gained `resolvePython()`: `SCMCU_BUILD_PY` → bundled `flash/py/python.exe` → `python` on PATH; startup failures distinguish "bundled runtime blocked" from "no Python installed".
- Verified on hardware with the bundled runtime: 14 frames / 64 pages verified / 0 differences / 5.3 s.

### v0.9.6 details (CMS-ICE6 channel)

- The ICE branch of `flashScx()` moved **before** the Writer installation check: IDE-only machines can flash too.
- The download session and the ten pitfalls are documented above under "Build and Flash / Flash Only → CMS-ICE6 Channel".
- Config words are now read from the `0xA0` slots of the sibling `.scx`, so switching projects or oscillator options cannot miswrite them.
