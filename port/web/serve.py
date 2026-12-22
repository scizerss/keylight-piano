#!/usr/bin/env python3
"""Serve the static web preview, from a verified manifest (loopback by default)."""
import argparse
import hashlib
import json
import re
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from urllib.parse import unquote, urlsplit

ROOT = Path(__file__).resolve().parents[2]
MANIFEST = "asset-manifest.json"
MIMES = {
    ".html": "text/html; charset=utf-8", ".js": "text/javascript; charset=utf-8",
    ".mjs": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8",
    ".json": "application/json; charset=utf-8", ".xml": "application/xml",
    ".mid": "audio/midi", ".mp3": "audio/mpeg", ".woff2": "font/woff2",
    ".wasm": "application/wasm", ".bin": "application/octet-stream",
    ".task": "application/octet-stream", ".txt": "text/plain; charset=utf-8",
    ".md": "text/plain; charset=utf-8", ".png": "image/png",
    ".webmanifest": "application/manifest+json; charset=utf-8",
}


def safe_name(name):
    return (isinstance(name, str) and re.fullmatch(r"[A-Za-z0-9_.\-/]+", name)
            and all(p and not p.startswith(".") for p in name.split("/")))


def regular(root, name):
    if not safe_name(name):
        raise ValueError("Unsafe path")
    current = root
    for part in name.split("/"):
        current = current / part
        if current.is_symlink():
            raise ValueError("Symbolic link")
    if not current.is_file():
        raise ValueError("Not a file")
    return current


def load_artifact(directory):
    manifest = json.loads(regular(directory, MANIFEST).read_text(encoding="utf8"))
    if manifest.get("format") != 1 or manifest.get("preview") is not True:
        raise ValueError("Not a supported preview")
    seen = set()
    # Only exact reviewed build inputs and generated files may be served.
    runtime = json.loads((ROOT / "port/web/runtime-files.json").read_text(encoding="utf8"))
    expected = set(runtime) | {
        "LICENSE", "BRANDING.md", "THIRD_PARTY_NOTICES.md",
        "LICENSES/PartykeysProtocol-MIT.txt", "LICENSES/ROLILearn4All-MIT.txt",
        "LICENSES/blocksd-ISC.txt", "LICENSES/blocksd-dependencies.md",
        "LICENSES/mutopia-songs.md", "LICENSES/piano-samples-CC-BY-3.0.txt",
        "LICENSES/piano-samples-upstream.txt", "LICENSES/piano-samples.md",
        "preview-bootstrap.js", "_headers", "service-worker.js",
        "manifest.webmanifest", "icons/piano-192.png", "icons/piano-512.png",
    }
    for asset in manifest["assets"]:
        name = asset["path"]
        if name not in expected or name in seen:
            raise ValueError("Unexpected asset: " + name)
        data = regular(directory, name).read_bytes()
        if len(data) != asset["size"] or hashlib.sha256(data).hexdigest() != asset["sha256"]:
            raise ValueError("Asset integrity mismatch: " + name)
        if name.endswith(".wasm") and not data.startswith(b"\0asm"):
            raise ValueError("Invalid WASM: " + name)
        seen.add(name)
    if seen != expected:
        raise ValueError("Incomplete preview")
    return seen | {MANIFEST}


def make_handler(directory, base, allowed, policy):
    class Handler(BaseHTTPRequestHandler):
        def end_headers(self):
            for key, value in policy.items():
                self.send_header(key, value)
            super().end_headers()

        def do_GET(self):
            self.serve(False)

        def do_HEAD(self):
            self.serve(True)

        def serve(self, head):
            try:
                # Check raw request-target too: BaseHTTPRequestHandler normalises
                # a leading //, which must not become an alternate route.
                raw = self.requestline.split(" ")[1]
                if not raw.startswith("/") or raw.startswith("//"):
                    raise ValueError("Invalid target")
                url = urlsplit(raw)
                if url.netloc or url.scheme or url.fragment:
                    raise ValueError("Invalid target")
                if re.search(r"%(?![0-9a-fA-F]{2})|%2f|%5c", url.path, re.I):
                    raise ValueError("Invalid escape")
                name = unquote(url.path, errors="strict")
                if name == base:
                    relative = "index.html"
                elif name.startswith(base):
                    relative = name[len(base):]
                else:
                    raise ValueError("Outside base")
                if relative not in allowed:
                    raise ValueError("Unknown asset")
                file = regular(directory, relative)
                with file.open("rb") as stream:
                    self.send_response(200)
                    self.send_header("Content-Type", MIMES.get(file.suffix, "text/plain; charset=utf-8"))
                    self.send_header("Content-Length", str(file.stat().st_size))
                    self.end_headers()
                    if not head:
                        while chunk := stream.read(65536):
                            self.wfile.write(chunk)
            except (ValueError, UnicodeError, FileNotFoundError, IndexError):
                self.send_error(404)
            except (BrokenPipeError, ConnectionResetError):
                pass

    return Handler


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--host", choices=("127.0.0.1", "0.0.0.0"), default="127.0.0.1",
                        help="listen on all IPv4 interfaces only when explicitly requested")
    parser.add_argument("--port", type=int, default=8080)
    parser.add_argument("--base", default="/")
    parser.add_argument("--directory", default="dist/web")
    args = parser.parse_args()
    if not (args.base == "/" or (args.base.startswith("/") and args.base.endswith("/")
            and safe_name(args.base[1:-1]))):
        parser.error("--base must be / or a relative path such as /play/")
    if not 0 <= args.port <= 65535:
        parser.error("Invalid port")
    if not safe_name(args.directory) or not args.directory.startswith("dist/"):
        parser.error("Preview directory must be below dist/")
    directory = ROOT
    try:
        for part in args.directory.split("/"):
            directory = directory / part
            if directory.is_symlink() or not directory.is_dir():
                raise ValueError("Unsafe preview directory")
        allowed = load_artifact(directory)
        policy = json.loads((ROOT / "port/web/policy.json").read_text(encoding="utf8"))
        expected_headers = "/*\n" + "".join(f"  {k}: {v}\n" for k, v in policy.items())
        if regular(directory, "_headers").read_text(encoding="utf8") != expected_headers:
            raise ValueError("Preview headers differ from source policy; rebuild first")
    except (ValueError, OSError, KeyError, TypeError) as error:
        parser.error(str(error))
    with ThreadingHTTPServer((args.host, args.port), make_handler(directory, args.base, allowed, policy)) as server:
        print(f"Keylight web preview: http://{args.host}:{server.server_port}{args.base}", flush=True)
        try:
            server.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == "__main__":
    main()
