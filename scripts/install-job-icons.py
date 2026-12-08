#!/usr/bin/env python3
"""Install the reviewed owner-supplied pack, only for authorized use.
Run: sudo python3 scripts/install-job-icons.py /path/to/class-icons.zip
No network, no archive extraction to arbitrary paths, no public web root.
"""
import grp
import hashlib
import io
import os
from pathlib import Path
import sys
import tempfile
import zipfile

EXPECTED_SHA = "35566c8cace6d59f386f78b06c429307c7f69262fbff748d67dd4aff6fddbacf"
EXPECTED = set("""acolyte alchemist alithea archer assassin assassincross bard blacksmith champion clown creator crusader dancer druid gunslinger highpriest highwizard hunter kanos knight lordknight mage merchant monk nightwatch paladin priest rebel rogue sage scholar sniper stalker swordman thief whitesmith wizard""".split())
EXPECTED = {name + ".webp" for name in EXPECTED}
ROOT = Path("/etc/aeter-tnw")
DEST = ROOT / "job-icons"

def main():
    if len(sys.argv) != 2 or os.geteuid() != 0:
        raise SystemExit("Run as root with the reviewed class-icons.zip path.")
    with open(sys.argv[1], "rb") as source:
        pack = source.read(1024 * 1024 + 1)
    if hashlib.sha256(pack).hexdigest() != EXPECTED_SHA:
        raise SystemExit("Archive hash mismatch; no files installed.")
    with zipfile.ZipFile(io.BytesIO(pack)) as archive:
        infos = archive.infolist()
        if len(infos) != len(EXPECTED) or {i.filename for i in infos} != EXPECTED:
            raise SystemExit("Unexpected archive entries.")
        files = {}
        for info in infos:
            if not 12 <= info.file_size <= 16384:
                raise SystemExit("Invalid icon size.")
            data = archive.read(info)
            if data[:4] != b"RIFF" or data[8:12] != b"WEBP":
                raise SystemExit("Invalid WebP signature.")
            files[info.filename] = data
    if ROOT.is_symlink() or not ROOT.is_dir() or ROOT.stat().st_uid != 0 or ROOT.stat().st_mode & 0o022:
        raise SystemExit("Service directory must be root-owned and not writable by other users.")
    group = grp.getgrnam("aeter").gr_gid
    if DEST.is_symlink():
        raise SystemExit("Refusing symlink destination.")
    DEST.mkdir(mode=0o750, exist_ok=True)
    if DEST.stat().st_uid != 0 or DEST.stat().st_mode & 0o022:
        raise SystemExit("Icon directory must be root-owned and not writable by other users.")
    os.chown(DEST, 0, group)
    os.chmod(DEST, 0o750)
    for name, data in files.items():
        fd, tmp = tempfile.mkstemp(prefix=".icon-", dir=DEST)
        try:
            with os.fdopen(fd, "wb") as out:
                out.write(data)
                os.fchown(out.fileno(), 0, group)
                os.fchmod(out.fileno(), 0o640)
            os.replace(tmp, DEST / name)
        finally:
            if os.path.exists(tmp):
                os.unlink(tmp)
    print(f"Installed {len(files)} reviewed WebP assets ({sum(map(len, files.values()))} bytes) at {DEST}")

if __name__ == "__main__":
    main()
