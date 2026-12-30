#!/usr/bin/env python3
"""Verify the normal desktop app, including the two nested helper executables."""
import hashlib
import json
from pathlib import Path
import plistlib
import subprocess
import sys

ROOT = Path(__file__).resolve().parents[1]


def require(condition, reason):
    if not condition:
        raise ValueError(reason)


def run(*items):
    return subprocess.check_output([str(x) for x in items], timeout=60)


def checksum(path):
    with path.open('rb') as source:
        digest = hashlib.sha256()
        for chunk in iter(lambda: source.read(1024 * 1024), b''):
            digest.update(chunk)
    return digest.digest()


def check_developer_id(binary):
    # Without the leading equals sign, codesign reads a requirement file.
    # TN3127 describes the Developer ID CA and leaf certificate extensions.
    run('codesign', '--verify', '--strict', '-R', '=anchor apple generic and '
        'certificate 1[field.1.2.840.113635.100.6.2.6] exists and '
        'certificate leaf[field.1.2.840.113635.100.6.1.13] exists', binary)


def check_credits(resources):
    notice = resources / 'THIRD_PARTY_NOTICES.md'
    require(notice.is_file() and not notice.is_symlink() and checksum(ROOT / notice.name) == checksum(notice),
            'Third-party notices differ')
    heading, copyright_line, _ = notice.read_text().split('\n\n', 2)
    require(heading == '# Third-party notices' and 'Copyright (C) 2026 scizerss' in copyright_line
            and 'GPL-3.0-or-later' in copyright_line, 'Expected the desktop licence notice')
    for source in (ROOT / 'LICENSES').glob('*'):
        if source.name.startswith('.') or not source.is_file():
            continue
        bundled = resources / 'LICENSES' / source.name
        require(bundled.is_file() and not bundled.is_symlink() and checksum(source) == checksum(bundled),
                'Missing or changed credit: ' + source.name)


def check_renderer(package):
    # Include lazy-loaded lessons and language files, even if the build worker
    # starts in English. A missing catalog can otherwise fall back unnoticed.
    def files(directory):
        require(directory.is_dir() and not directory.is_symlink(), 'Missing or linked renderer')
        paths = set()
        for path in directory.rglob('*'):
            require(not path.is_symlink(), 'Unexpected renderer link: ' + path.name)
            if path.is_file() and path.name != '.DS_Store':
                paths.add(path.relative_to(directory))
        return paths

    source = ROOT / 'renderer'
    bundled = package / 'renderer'
    expected = files(source)
    difference = expected ^ files(bundled)
    if difference:
        raise ValueError('Renderer file list differs at ' + str(min(difference)))
    for rel in sorted(expected):
        require(checksum(source / rel) == checksum(bundled / rel), 'Different renderer file: ' + str(rel))
    print('Matched', len(expected), 'renderer files, including language catalogs.')


def inspect(app, signed):
    app = app.resolve(strict=True)
    contents = app / 'Contents'
    link = contents / 'Helpers/Keylight Link.app'
    resources = contents / 'Resources'
    leap = resources / 'native/darwin-arm64/keylight-leap-helper'
    package = resources / 'app'
    version = json.loads((ROOT / 'package.json').read_text())['version']
    packaged = json.loads((package / 'package.json').read_text())
    require(packaged['version'] == version and packaged['productName'] == 'Keylight'
            and 'keylightBuild' not in packaged, 'Version or production profile mismatch')
    for location, identifier, executable in (
        (app, 'app.keylight.desktop', 'Keylight'),
        (link, 'app.keylight.desktop.keyboard-link', 'Keylight Link'),
    ):
        info = plistlib.loads((location / 'Contents/Info.plist').read_bytes())
        require(info.get('CFBundleIdentifier') == identifier and info.get('CFBundleExecutable') == executable
                and info.get('CFBundleShortVersionString') == version and info.get('CFBundleVersion') == version,
                'Unexpected app identity ' + executable)
        require(bool(info.get('NSBluetoothAlwaysUsageDescription', '').strip()), 'Missing Bluetooth purpose')
        if location == app:
            require(info.get('NSHumanReadableCopyright') == 'Copyright (C) 2026 scizerss',
                    'Unexpected desktop copyright')
        if location == link:
            require(info.get('LSUIElement') is True, 'Keyboard Link must stay in the background')
        binary = location / 'Contents/MacOS' / executable
        run('lipo', '-verify_arch', 'arm64', binary)
    for binary, name in ((link, 'link'), (leap, 'airwave')):
        require(not binary.is_symlink() and app in binary.resolve().parents, 'Helper outside app')
        run('codesign', '--verify', '--strict', binary)
        entitlements = plistlib.loads(run('codesign', '--display', '--entitlements', '-', '--xml', binary))
        expected = plistlib.loads((ROOT / 'scripts' / ('mac-' + name + '-entitlements.plist')).read_bytes())
        require(entitlements == expected, 'Unexpected ' + name + ' entitlements')
    run('codesign', '--verify', '--deep', '--strict', app)
    if signed:
        run('xcrun', 'stapler', 'validate', app)
        run('spctl', '--assess', '--type', 'execute', '--verbose=2', app)
        for binary in (app, link, leap):
            check_developer_id(binary)
        entitlements = plistlib.loads(run('codesign', '--display', '--entitlements', '-', '--xml', app))
        require(entitlements == plistlib.loads((ROOT / 'scripts/mac-entitlements.plist').read_bytes()),
                'Distribution entitlements do not match')
    require(not any(p.name in ('libLeapC-fixture.dylib', 'keylight-leap-helper-test', 'fake-leapc.c')
                    for p in contents.rglob('*')), 'Test runtime present')
    require(not any(p.name == 'music2midi-models' or p.suffix.lower() in {'.onnx', '.ckpt', '.mlmodelc', '.mlpackage'}
                    for p in contents.rglob('*')),
            'Unexpected cover weights')
    service = resources / 'blocksd'
    require(not service.exists() and not service.is_symlink(), 'Unexpected diagnostic service')
    check_credits(resources)
    # Public and private manifests have different test scripts.
    require(checksum(ROOT / 'main.js') == checksum(package / 'main.js'), 'Different source for main.js')
    check_renderer(package)
    abi = json.loads(run(leap, '--abi'))
    require([abi[k] for k in ('hand', 'digit', 'bone', 'trackingEvent', 'message', 'deviceInfo')]
            == [1084, 184, 44, 48, 20, 60], 'Unexpected LeapC layout')
    result = run(link / 'Contents/MacOS/Keylight Link', '--self-check')
    require(b'protocol and virtual ports OK' in result, 'Could not create Core MIDI ports')
    print('Keylight', version, 'distribution' if signed else 'ad hoc',
          'verified. Both helpers, permissions, source match, LeapC ABI and virtual ports passed.')


if __name__ == '__main__':
    if sys.platform != 'darwin' or len(sys.argv) != 3 or sys.argv[2] not in ('--distribution', '--ad-hoc'):
        sys.exit('usage on macOS: verify-bundled-mac.py /path/Keylight.app --distribution|--ad-hoc')
    inspect(Path(sys.argv[1]), sys.argv[2] == '--distribution')
