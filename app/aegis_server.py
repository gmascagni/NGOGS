#!/usr/bin/env python3
"""
AEGIS Air-Gapped Portal & Field Triage Server
Production Multi-Threaded HTTP Daemon
- Immune to USB external HDD spin-down latency (auto-retry on WinError 433)
- Background keep-alive heartbeat to prevent drive sleeping during active sessions
- HTTP Range request support (HTTP 206 Partial Content) for large PDF streaming & seeking
- Integrated Field Triage & Visual Diagnostic photo upload API (/api/triage/upload)
- Direct CORS support for local AI reasoning station (127.0.0.1:8081)
"""

import os
import io
import re
import sys
import json
import html
import time
import errno
import wave
import socket
import base64
import binascii
import sqlite3
import argparse
import ipaddress
import threading
import urllib.parse
import urllib.request
import urllib.error
from http import HTTPStatus
from http.server import ThreadingHTTPServer, SimpleHTTPRequestHandler

PORT = 8000
MAX_UPLOAD_BYTES = 10 * 1024 * 1024
MAX_IMAGE_BYTES = 8 * 1024 * 1024
MAX_PHOTOS_COUNT = 100
MAX_PHOTOS_TOTAL_BYTES = 100 * 1024 * 1024

LAN_MODE = False
LISTEN_PORT = PORT
ALLOWED_AI_HOSTS = set()

CASES_LOCK = threading.Lock()
TTS_LOCK = threading.Lock()
_KOKORO_INSTANCE = None
_PIPER_VOICE = None

# Determine drive root
DRIVE_ROOT = os.path.dirname(os.path.abspath(__file__))
if not os.path.exists(os.path.join(DRIVE_ROOT, "archives")):
    if os.path.exists("D:\\archives"):
        DRIVE_ROOT = "D:\\"

TRIAGE_DIR = os.path.join(DRIVE_ROOT, "archives", "triage")
PHOTOS_DIR = os.path.join(TRIAGE_DIR, "photos")
CASES_FILE = os.path.join(TRIAGE_DIR, "cases.json")
PREFS_FILE = os.path.join(TRIAGE_DIR, "user_prefs.json")
KEEPALIVE_FILE = os.path.join(DRIVE_ROOT, ".aegis_keepalive")
SEARCH_DB = os.path.join(DRIVE_ROOT, "archives", "search_index.db")
if not os.path.exists(SEARCH_DB) and os.path.exists("D:\\archives\\search_index.db"):
    SEARCH_DB = "D:\\archives\\search_index.db"

def _resolve_tts_path(*parts):
    cand = os.path.join(DRIVE_ROOT, *parts)
    if os.path.exists(cand):
        return cand
    d_cand = os.path.join("D:\\", *parts)
    if os.path.exists(d_cand):
        return d_cand
    return cand

KOKORO_MODEL = _resolve_tts_path("portable_apps", "tts", "kokoro", "kokoro-v1.0.onnx")
KOKORO_VOICES = _resolve_tts_path("portable_apps", "tts", "kokoro", "voices-v1.0.bin")
PIPER_MODEL = _resolve_tts_path("portable_apps", "tts", "piper", "en_US-lessac-medium.onnx")

TTS_VOICE_BLENDS = {
    "nurse_claire": [("af_heart", 0.55), ("af_bella", 0.30), ("af_sky", 0.15)],
    "nurse_nicole": [("af_heart", 0.50), ("af_nicole", 0.50)],
    "nurse_emma": [("bf_emma", 0.65), ("bf_lily", 0.35)],
}

TTS_VOICES = [
    {"id": "nurse_claire", "label": "Claire — Young Nurse (Warm & Calm)"},
    {"id": "nurse_nicole", "label": "Nicole — Gentle Nurse (Soft & Soothing)"},
    {"id": "af_heart", "label": "Heart (Natural Young Female)"},
    {"id": "af_bella", "label": "Bella (Clear Young Female)"},
    {"id": "af_sky", "label": "Sky (Youthful Friendly Female)"},
    {"id": "af_sarah", "label": "Sarah (Steady Clinical Female)"},
    {"id": "nurse_emma", "label": "Emma — Young Nurse (British Calm)"},
    {"id": "am_michael", "label": "Michael (Calm Male)"},
    {"id": "bm_george", "label": "George (British Male)"},
]

def _get_tts_status():
    kokoro_ok = False
    piper_ok = False
    try:
        import kokoro_onnx  # noqa: F401
        import numpy  # noqa: F401
        kokoro_ok = os.path.isfile(KOKORO_MODEL) and os.path.isfile(KOKORO_VOICES)
    except Exception:
        kokoro_ok = False

    try:
        import piper  # noqa: F401
        piper_ok = os.path.isfile(PIPER_MODEL)
    except Exception:
        piper_ok = False

    primary = "kokoro" if kokoro_ok else ("piper" if piper_ok else "browser")
    return {
        "engines": {"kokoro": kokoro_ok, "piper": piper_ok},
        "primary": primary,
        "voices": TTS_VOICES,
    }

def _clean_tts_text(raw_text):
    txt = str(raw_text or '')
    txt = txt.replace('°C', ' degrees Celsius').replace('°F', ' degrees Fahrenheit')
    txt = txt.replace('→', ', then ').replace('->', ', then ')
    txt = txt.replace('—', ', ').replace('–', ', ')
    txt = txt.replace('>=', ' at least ').replace('<=', ' at most ')
    txt = re.sub(r'\bmL\b', 'milliliters', txt)
    txt = re.sub(r'\bmg\b', 'milligrams', txt)
    txt = re.sub(r'\bmm\b', 'millimeters', txt)
    txt = re.sub(r'\bcm\b', 'centimeters', txt)
    txt = re.sub(r'[#*`>_]+', ' ', txt)
    txt = re.sub(r'\s+', ' ', txt).strip()
    return txt[:2500]

def _synthesize_tts(text, voice="nurse_claire", speed=1.0, engine="auto"):
    global _KOKORO_INSTANCE, _PIPER_VOICE
    clean_text = _clean_tts_text(text)
    if not clean_text:
        raise ValueError("Empty TTS text")

    try:
        spd = max(0.6, min(1.6, float(speed)))
    except Exception:
        spd = 1.0

    valid_voices = {v["id"] for v in TTS_VOICES}
    if voice == "bf_emma":
        voice = "nurse_emma"
    if voice not in valid_voices:
        voice = "nurse_claire"

    status = _get_tts_status()

    if engine in ("auto", "kokoro") and status["engines"]["kokoro"]:
        try:
            import numpy as np
            from kokoro_onnx import Kokoro
            with TTS_LOCK:
                if _KOKORO_INSTANCE is None:
                    _KOKORO_INSTANCE = Kokoro(KOKORO_MODEL, KOKORO_VOICES)
                if voice in TTS_VOICE_BLENDS:
                    voice_arg = sum(
                        w * _KOKORO_INSTANCE.get_voice_style(v)
                        for v, w in TTS_VOICE_BLENDS[voice]
                    ).astype(np.float32)
                else:
                    voice_arg = voice
                kokoro_lang = "en-gb" if (voice == "nurse_emma" or voice.startswith(("bf_", "bm_"))) else "en-us"
                if voice.startswith("nurse_"):
                    eff_speed = round(max(0.6, min(1.6, spd * 0.96)), 3)
                    sent_pause, cl_pause = 0.30, 0.12
                else:
                    eff_speed = spd
                    sent_pause, cl_pause = 0.25, 0.10
                samples, sample_rate = _KOKORO_INSTANCE.create(
                    clean_text,
                    voice=voice_arg,
                    speed=eff_speed,
                    lang=kokoro_lang,
                    sentence_pause=sent_pause,
                    clause_pause=cl_pause,
                )
            pcm = (np.clip(samples, -1.0, 1.0) * 32767.0).astype(np.int16)
            buf = io.BytesIO()
            with wave.open(buf, "wb") as wf:
                wf.setnchannels(1)
                wf.setsampwidth(2)
                wf.setframerate(int(sample_rate))
                wf.writeframes(pcm.tobytes())
            return buf.getvalue(), "kokoro", voice
        except Exception as e:
            sys.stderr.write(f"[TTS_KOKORO_FALLBACK] {e}\n")
            sys.stderr.flush()
            if engine == "kokoro":
                raise RuntimeError(f"Kokoro synthesis failed: {e}") from e

    if engine in ("auto", "piper") and status["engines"]["piper"]:
        try:
            from piper import PiperVoice, SynthesisConfig
            with TTS_LOCK:
                if _PIPER_VOICE is None:
                    _PIPER_VOICE = PiperVoice.load(PIPER_MODEL)
                buf = io.BytesIO()
                with wave.open(buf, "wb") as wf:
                    syn_cfg = SynthesisConfig(length_scale=round(1.0 / spd, 3))
                    _PIPER_VOICE.synthesize_wav(clean_text, wf, syn_config=syn_cfg)
            return buf.getvalue(), "piper", "piper_lessac"
        except Exception as e:
            raise RuntimeError(f"Piper synthesis failed: {e}") from e

    raise RuntimeError("No local neural TTS engine available")

# Startup wake-up retry loop for external USB HDD
for _ in range(10):
    try:
        os.makedirs(PHOTOS_DIR, exist_ok=True)
        break
    except OSError:
        time.sleep(0.5)

def drive_keepalive_worker():
    """Periodically touches and reads an opt-in marker file outside content dirs to keep spinning HDDs active."""
    while True:
        try:
            with open(KEEPALIVE_FILE, 'w') as f:
                f.write(str(time.time()))
                f.flush()
                os.fsync(f.fileno())
            with open(KEEPALIVE_FILE, 'rb') as f:
                _ = f.read(16)
        except Exception:
            pass
        time.sleep(15)


def _is_allowed_hostname(hostname):
    if not hostname:
        return False
    host = hostname.strip().lower().strip('[]')
    if host in ('localhost', '127.0.0.1', '::1'):
        return True
    try:
        ip_obj = ipaddress.ip_address(host)
        if ip_obj.is_loopback:
            return True
        if LAN_MODE and (ip_obj.is_private or ip_obj.is_link_local):
            return True
        return False
    except ValueError:
        if LAN_MODE and re.match(r'^[a-z0-9-]+(\.[a-z0-9-]+)*\.local$', host):
            return True
        return False


def _enforce_photos_quota(incoming_bytes=0):
    """Prune oldest triage photos if count or total bytes exceed caps (call under CASES_LOCK)."""
    if not os.path.isdir(PHOTOS_DIR):
        return
    entries = []
    total_size = 0
    for fn in os.listdir(PHOTOS_DIR):
        full = os.path.join(PHOTOS_DIR, fn)
        if os.path.isfile(full):
            try:
                st = os.stat(full)
                entries.append((st.st_mtime, st.st_size, full))
                total_size += st.st_size
            except OSError:
                pass
    entries.sort(key=lambda x: x[0])
    while entries and (len(entries) >= MAX_PHOTOS_COUNT or (total_size + incoming_bytes) > MAX_PHOTOS_TOTAL_BYTES):
        _, sz, old_path = entries.pop(0)
        try:
            os.remove(old_path)
            total_size -= sz
        except OSError:
            pass


def _validate_and_decode_image(image_data):
    """Validate base64 data URI, size limit, and binary magic bytes for JPEG/PNG/WebP."""
    m = re.match(r'^data:image/(jpeg|jpg|png|webp);base64,', str(image_data), re.IGNORECASE)
    if not m:
        raise ValueError("Unsupported image data URI header (must be JPEG, PNG, or WebP base64)")
    b64_str = image_data.split(',', 1)[1].strip()
    try:
        raw_bytes = base64.b64decode(b64_str, validate=True)
    except (binascii.Error, ValueError) as e:
        raise ValueError(f"Invalid base64 image payload: {e}") from e
    if not raw_bytes or len(raw_bytes) > MAX_IMAGE_BYTES:
        raise ValueError("Image size empty or exceeds 8 MB limit")

    if raw_bytes.startswith(b'\xff\xd8\xff'):
        ext = 'jpg'
    elif raw_bytes.startswith(b'\x89PNG\r\n\x1a\n'):
        ext = 'png'
    elif len(raw_bytes) >= 12 and raw_bytes[:4] == b'RIFF' and raw_bytes[8:12] == b'WEBP':
        ext = 'webp'
    else:
        raise ValueError("Uploaded payload does not match JPEG, PNG, or WebP magic bytes")
    return raw_bytes, ext


TRIAGE_CASE_ID_RE = re.compile(r'^/api/triage/cases/([A-Za-z0-9_-]{1,80})$')


class AegisHandler(SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DRIVE_ROOT, **kwargs)

    def log_message(self, format, *args):
        # Clean timestamped stderr logging
        sys.stderr.write(f"[{time.strftime('%Y-%m-%d %H:%M:%S')}] {format % args}\n")
        sys.stderr.flush()

    def end_headers(self):
        # Same-origin only: never emit Access-Control-Allow-Origin: *
        self.send_header('X-Content-Type-Options', 'nosniff')
        self.send_header('Accept-Ranges', 'bytes')
        super().end_headers()

    def _is_valid_host(self):
        host_hdr = (self.headers.get('Host') or '').strip()
        if not host_hdr:
            return False
        try:
            u = urllib.parse.urlsplit(f'http://{host_hdr}')
            return _is_allowed_hostname(u.hostname)
        except Exception:
            return False

    def _is_same_origin_request(self):
        if not self._is_valid_host():
            return False
        sfs = (self.headers.get('Sec-Fetch-Site') or '').strip().lower()
        if sfs and sfs not in ('same-origin', 'same-site', 'none'):
            return False
        origin = (self.headers.get('Origin') or '').strip()
        if origin:
            if origin.lower() == 'null':
                return False
            try:
                u = urllib.parse.urlsplit(origin)
                if u.scheme not in ('http', 'https') or not _is_allowed_hostname(u.hostname):
                    return False
                host_hdr = (self.headers.get('Host') or '').strip()
                hu = urllib.parse.urlsplit(f'http://{host_hdr}')
                o_port = u.port or (443 if u.scheme == 'https' else 80)
                h_port = hu.port or LISTEN_PORT
                if int(o_port) != int(h_port):
                    return False
                o_host = (u.hostname or '').lower().strip('[]')
                h_host = (hu.hostname or '').lower().strip('[]')
                loopbacks = {'localhost', '127.0.0.1', '::1'}
                if o_host != h_host and not (o_host in loopbacks and h_host in loopbacks):
                    return False
            except Exception:
                return False
        return True

    @staticmethod
    def _is_allowed_static_path(rel_posix, is_dir):
        if rel_posix in ('index.html', 'PLAYBOOKS_OFFLINE.html', 'archives/catalog_status.js', 'archives/checksums.sha256'):
            return not is_dir
        if rel_posix.startswith('assets/') or rel_posix.startswith('dashboard/'):
            return not is_dir
        if rel_posix == 'archives/library' or rel_posix.startswith('archives/library/'):
            return True
        if rel_posix.startswith('archives/triage/photos/'):
            return not is_dir
        return False

    def do_OPTIONS(self):
        self.send_response(HTTPStatus.METHOD_NOT_ALLOWED)
        self.send_header('Content-Length', '0')
        self.end_headers()

    def send_head(self):
        """
        Hardened send_head:
        - Strictly enforces static path allowlist & same-origin triage photo access
        - Fast 404 on FileNotFoundError; retries only on drive-wake OSError (WinError 433/21, EIO/ENXIO)
        - Supports Range requests (HTTP 206 Partial Content) for PDF page seeking
        """
        self._range_length = None
        if not self._is_valid_host():
            self.send_error(HTTPStatus.FORBIDDEN, "Invalid Host header")
            return None

        path = self.translate_path(self.path)
        drive_abs = os.path.abspath(DRIVE_ROOT)
        path_abs = os.path.abspath(path)
        try:
            if os.path.commonpath([drive_abs, path_abs]) != drive_abs:
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return None
        except ValueError:
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return None

        rel_posix = os.path.relpath(path_abs, drive_abs).replace('\\', '/')
        if rel_posix == '.':
            rel_posix = 'index.html'
            path = os.path.join(drive_abs, 'index.html')

        f = None
        if os.path.isdir(path):
            parts = urllib.parse.urlsplit(self.path)
            if not parts.path.endswith('/'):
                if not (rel_posix == 'archives/library' or rel_posix.startswith('archives/library/') or rel_posix in ('', 'dashboard')):
                    self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                    return None
                self.send_response(HTTPStatus.MOVED_PERMANENTLY)
                new_parts = (parts[0], parts[1], parts[2] + '/', parts[3], parts[4])
                new_url = urllib.parse.urlunsplit(new_parts)
                self.send_header("Location", new_url)
                self.send_header("Content-Length", "0")
                self.end_headers()
                return None
            for index in "index.html", "index.htm":
                index_path = os.path.join(path, index)
                if os.path.exists(index_path):
                    path = index_path
                    rel_posix = os.path.relpath(os.path.abspath(path), drive_abs).replace('\\', '/')
                    break
            else:
                if self._is_allowed_static_path(rel_posix, is_dir=True):
                    return self.list_directory(path)
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return None

        if not self._is_allowed_static_path(rel_posix, is_dir=False):
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return None

        if rel_posix.startswith('archives/triage/photos/') and not self._is_same_origin_request():
            self.send_error(HTTPStatus.FORBIDDEN, "Cross-origin access to triage photos is forbidden")
            return None

        ctype = self.guess_type(path)
        if path.endswith("/"):
            self.send_error(HTTPStatus.NOT_FOUND, "File not found")
            return None

        # Fast 404 on missing files; retry only on HDD spin-up / wake errors
        fs = None
        for attempt in range(5):
            try:
                f = open(path, 'rb')
                fs = os.fstat(f.fileno())
                break
            except FileNotFoundError:
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return None
            except OSError as e:
                win_err = getattr(e, 'winerror', None)
                retryable = (win_err in (433, 21)) or (e.errno in (errno.EIO, errno.ENXIO))
                if retryable and attempt < 4:
                    time.sleep(0.4)
                    continue
                self.send_error(HTTPStatus.NOT_FOUND, "File not found")
                return None

        # Check for Range header (HTTP 206) for PDF streaming
        range_header = self.headers.get('Range')
        total_len = fs[6]

        if range_header and range_header.startswith('bytes='):
            spec = range_header[6:].split(',', 1)[0].strip()
            if '-' in spec:
                start_str, end_str = spec.split('-', 1)
                try:
                    if not start_str and end_str:
                        # Suffix-byte-range-spec: bytes=-N
                        suffix_len = int(end_str)
                        if suffix_len <= 0 or total_len == 0:
                            raise ValueError("Invalid suffix length")
                        start = max(0, total_len - suffix_len)
                        end = total_len - 1
                    elif start_str:
                        start = int(start_str)
                        end = int(end_str) if end_str else total_len - 1
                        if end >= total_len:
                            end = total_len - 1
                    else:
                        raise ValueError("Empty range")

                    if start < 0 or start >= total_len or start > end:
                        self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                        self.send_header("Content-Range", f"bytes */{total_len}")
                        self.send_header("Content-Length", "0")
                        self.end_headers()
                        f.close()
                        return None

                    content_len = end - start + 1
                    self._range_length = content_len
                    f.seek(start)

                    self.send_response(HTTPStatus.PARTIAL_CONTENT)
                    self.send_header("Content-type", ctype)
                    self.send_header("Content-Range", f"bytes {start}-{end}/{total_len}")
                    self.send_header("Content-Length", str(content_len))
                    self.send_header("Last-Modified", self.date_time_string(fs.st_mtime))
                    self.end_headers()
                    return f
                except ValueError:
                    self.send_response(HTTPStatus.REQUESTED_RANGE_NOT_SATISFIABLE)
                    self.send_header("Content-Range", f"bytes */{total_len}")
                    self.send_header("Content-Length", "0")
                    self.end_headers()
                    f.close()
                    return None
                except Exception:
                    self._range_length = None
                    f.seek(0)

        self.send_response(HTTPStatus.OK)
        self.send_header("Content-type", ctype)
        if path.lower().endswith((".html", ".js", ".css")):
            self.send_header("Cache-Control", "no-cache")
        self.send_header("Content-Length", str(total_len))
        self.send_header("Last-Modified", self.date_time_string(fs.st_mtime))
        self.end_headers()
        return f

    def copyfile(self, source, outputfile):
        """Stream bounded byte range when serving HTTP 206 Partial Content."""
        remaining = getattr(self, '_range_length', None)
        if remaining is None:
            return super().copyfile(source, outputfile)
        self._range_length = None
        chunk_size = 65536
        while remaining > 0:
            buf = source.read(min(chunk_size, remaining))
            if not buf:
                break
            outputfile.write(buf)
            remaining -= len(buf)

    @staticmethod
    def _validate_local_ai_base(raw_base):
        """Restrict probed AI base URL strictly to loopback (or explicitly --allow-ai-host)."""
        default_base = 'http://127.0.0.1:8081'
        if not raw_base:
            return default_base, False
        try:
            u = urllib.parse.urlsplit(raw_base.strip())
            if u.scheme not in ('http', 'https') or not u.hostname:
                return default_base, True
            host = u.hostname.lower().strip('[]')
            allowed = host in ('localhost', '127.0.0.1', '::1') or host in ALLOWED_AI_HOSTS
            if not allowed:
                try:
                    ip_obj = ipaddress.ip_address(host)
                    allowed = ip_obj.is_loopback
                except ValueError:
                    allowed = False
            if not allowed:
                return default_base, True
            port_part = f':{u.port}' if u.port else ''
            path_part = re.sub(r'/v1/?$', '', u.path or '').rstrip('/')
            fmt_host = f'[{u.hostname}]' if ':' in u.hostname and not u.hostname.startswith('[') else u.hostname
            return f'{u.scheme}://{fmt_host}{port_part}{path_part}', False
        except Exception:
            return default_base, True

    def _probe_daemons(self, raw_ai_base=None):
        """Probe local Kiwix (:8080), configured AI Engine, and offline TTS status."""
        kiwix_info = {'status': 'standby', 'port': 8080}
        try:
            req = urllib.request.Request('http://127.0.0.1:8080/', method='HEAD')
            with urllib.request.urlopen(req, timeout=1.5) as resp:
                if resp.status < 500:
                    kiwix_info['status'] = 'online'
        except urllib.error.HTTPError as e:
            if e.code < 500:
                kiwix_info['status'] = 'online'
        except Exception:
            pass

        ai_base, rejected = self._validate_local_ai_base(raw_ai_base)
        ai_port = urllib.parse.urlsplit(ai_base).port or 80
        ai_info = {'status': 'standby', 'port': ai_port, 'base_url': ai_base, 'models': [], 'rejected_non_local': rejected}

        try:
            with urllib.request.urlopen(f'{ai_base}/health', timeout=1.2) as resp:
                if resp.status == 200:
                    ai_info['status'] = 'online'
        except urllib.error.HTTPError as e:
            if e.code == 503:
                ai_info['status'] = 'loading'
            elif e.code < 500:
                ai_info['status'] = 'online'
        except Exception:
            pass

        if ai_info['status'] in ('online', 'standby'):
            try:
                with urllib.request.urlopen(f'{ai_base}/v1/models', timeout=1.5) as resp:
                    if resp.status == 200:
                        ai_info['status'] = 'online'
                        mdata = json.loads(resp.read().decode('utf-8'))
                        models = [m.get('id') for m in mdata.get('data', []) if m.get('id')]
                        if models:
                            ai_info['models'] = models
            except Exception:
                pass

        return {
            'server': 'online',
            'lan_mode': LAN_MODE,
            'kiwix': kiwix_info,
            'ai': ai_info,
            'tts': _get_tts_status()
        }

    def _send_json(self, status_code, data):
        payload = json.dumps(data).encode('utf-8')
        self.send_response(status_code)
        self.send_header('Content-Type', 'application/json; charset=utf-8')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Length', str(len(payload)))
        self.end_headers()
        self.wfile.write(payload)

    @staticmethod
    def _build_fts_query(raw_q):
        """Build safe FTS5 MATCH expressions (AND query, plus OR fallback) from arbitrary input."""
        tokens = re.findall(r'[A-Za-z0-9]+', raw_q or '')
        if not tokens:
            return None, None, []
        long_tokens = [t for t in tokens if len(t) >= 2]
        use_tokens = long_tokens if long_tokens else tokens
        use_tokens = use_tokens[:10]
        quoted = [f'"{t}"*' for t in use_tokens]
        and_q = ' AND '.join(quoted)
        or_q = ' OR '.join(quoted)
        return and_q, or_q, use_tokens

    def _query_pdf_fts(self, raw_q, limit=12, fetch_content=False, db_override=None):
        db_path = db_override or SEARCH_DB
        if not os.path.exists(db_path):
            return [], {}, {'index_available': False, 'index_error': 'DB_MISSING', 'used_or_fallback': False}

        and_q, or_q, tokens = self._build_fts_query(raw_q)
        conn = None
        try:
            conn = sqlite3.connect(f'file:{db_path}?mode=ro', uri=True, timeout=2.0)
            conn.row_factory = sqlite3.Row
            cur = conn.cursor()

            tables = {r[0] for r in cur.execute("SELECT name FROM sqlite_master WHERE type IN ('table','view')").fetchall()}
            if 'meta' not in tables or 'pdf_pages' not in tables:
                return [], {}, {'index_available': False, 'index_error': 'SCHEMA_INVALID', 'used_or_fallback': False}

            meta_rows = cur.execute('SELECT key, value FROM meta').fetchall()
            stats = {r['key']: r['value'] for r in meta_rows}
            if not and_q:
                return [], stats, {'index_available': True, 'index_error': None, 'used_or_fallback': False}

            if fetch_content:
                sql = '''
                    SELECT title, category, rel_path, page_num, content,
                           bm25(pdf_pages, 5.0, 1.0, 1.0) AS score
                    FROM pdf_pages
                    WHERE pdf_pages MATCH ?
                    ORDER BY score
                    LIMIT ?
                '''
            else:
                sql = '''
                    SELECT title, category, rel_path, page_num,
                           snippet(pdf_pages, 4, '<mark>', '</mark>', ' … ', 26) AS snippet,
                           bm25(pdf_pages, 5.0, 1.0, 1.0) AS score
                    FROM pdf_pages
                    WHERE pdf_pages MATCH ?
                    ORDER BY score
                    LIMIT ?
                '''

            used_or_fallback = False
            rows = cur.execute(sql, (and_q, limit)).fetchall()
            if not rows and or_q and or_q != and_q:
                rows = cur.execute(sql, (or_q, limit)).fetchall()
                if rows:
                    used_or_fallback = True

            results = []
            for r in rows:
                item = {
                    'title': r['title'],
                    'category': r['category'],
                    'rel_path': r['rel_path'],
                    'page_num': r['page_num'],
                    'url': f"./{r['rel_path']}#page={r['page_num']}",
                }
                if fetch_content:
                    content = r['content'] or ''
                    excerpt = content[:650]
                    if len(content) > 650:
                        low = content.lower()
                        best_pos = -1
                        for tok in tokens:
                            pos = low.find(tok.lower())
                            if pos != -1:
                                best_pos = pos
                                break
                        if best_pos > 160:
                            start = max(0, best_pos - 160)
                            excerpt = ('… ' if start > 0 else '') + content[start:start + 650]
                    item['excerpt'] = excerpt + (' …' if len(content) > 650 else '')
                else:
                    raw_snip = r['snippet'] or ''
                    # Escape HTML while preserving FTS5 <mark>...</mark> tags
                    safe_snip = html.escape(raw_snip).replace('&lt;mark&gt;', '<mark>').replace('&lt;/mark&gt;', '</mark>')
                    item['snippet'] = safe_snip
                results.append(item)
            return results, stats, {'index_available': True, 'index_error': None, 'used_or_fallback': used_or_fallback}
        except Exception as e:
            sys.stderr.write(f"[SEARCH_INDEX_ERROR] {e}\n")
            sys.stderr.flush()
            return [], {}, {'index_available': False, 'index_error': 'DB_ERROR', 'used_or_fallback': False}
        finally:
            if conn is not None:
                try:
                    conn.close()
                except Exception:
                    pass

    def _query_kiwix(self, raw_q, limit=8):
        """Proxy search query to local Kiwix server on :8080 and parse article hits."""
        if not raw_q:
            return False, []
        encoded = urllib.parse.quote(raw_q)
        url = f'http://127.0.0.1:8080/search?pattern={encoded}&pageLength={int(limit)}'
        try:
            with urllib.request.urlopen(url, timeout=1.5) as resp:
                if resp.status >= 400:
                    return False, []
                body = resp.read().decode('utf-8', errors='replace')
        except Exception:
            return False, []

        results = []
        seen = set()
        # Match links inside Kiwix HTML search result list items
        for m in re.finditer(r'<li[^>]*>(.*?)</li>', body, re.DOTALL | re.IGNORECASE):
            block = m.group(1)
            link_m = re.search(r'<a[^>]+href=["\']([^"\']+)["\'][^>]*>(.*?)</a>', block, re.DOTALL | re.IGNORECASE)
            if not link_m:
                continue
            href, raw_title = link_m.group(1), link_m.group(2)
            if '/content/' not in href and not href.startswith('/'):
                continue
            if href.startswith('/search'):
                continue
            title = html.unescape(re.sub(r'<[^>]+>', '', raw_title)).strip()
            if not title or href in seen:
                continue
            seen.add(href)
            cite_m = re.search(r'<cite[^>]*>(.*?)</cite>', block, re.DOTALL | re.IGNORECASE)
            raw_text = re.sub(r'<[^>]+>', ' ', block.replace(link_m.group(0), ''))
            snippet = html.unescape(re.sub(r'\s+', ' ', raw_text)).strip()[:220]
            source = html.unescape(re.sub(r'<[^>]+>', '', cite_m.group(1))).strip() if cite_m else ''
            full_url = f"http://127.0.0.1:8080{href}" if href.startswith('/') else href
            results.append({
                'title': title,
                'url': full_url,
                'source': source,
                'snippet': snippet
            })
            if len(results) >= limit:
                break
        return True, results

    def do_GET(self):
        parsed = urllib.parse.urlsplit(self.path)
        req_path = parsed.path
        query_params = urllib.parse.parse_qs(parsed.query)

        if req_path.startswith('/api/'):
            if not self._is_valid_host():
                self._send_json(403, {'success': False, 'error': 'Invalid Host header'})
                return

        if req_path == '/api/status':
            ai_base_param = query_params.get('ai_base', [None])[0]
            self._send_json(200, self._probe_daemons(ai_base_param))
            return

        if req_path == '/api/tts/status':
            self._send_json(200, _get_tts_status())
            return

        if req_path == '/api/search':
            q = (query_params.get('q', [''])[0]).strip()
            scope = (query_params.get('scope', ['all'])[0]).lower()
            try:
                limit = max(1, min(30, int(query_params.get('limit', ['12'])[0])))
            except ValueError:
                limit = 12

            pdf_results, stats, pdf_meta = ([], {}, {'index_available': True, 'index_error': None, 'used_or_fallback': False})
            if scope in ('all', 'pdf'):
                pdf_results, stats, pdf_meta = self._query_pdf_fts(q, limit=limit, fetch_content=False)

            kiwix_online, kiwix_results = (False, [])
            if scope in ('all', 'kiwix'):
                kiwix_online, kiwix_results = self._query_kiwix(q, limit=min(8, limit))

            self._send_json(200, {
                'query': q,
                'pdf_results': pdf_results,
                'kiwix_results': kiwix_results,
                'kiwix_online': kiwix_online,
                'index_stats': stats,
                'index_available': pdf_meta['index_available'],
                'index_error': pdf_meta['index_error'],
                'used_or_fallback': pdf_meta['used_or_fallback'],
            })
            return

        if req_path == '/api/rag':
            q = (query_params.get('q', [''])[0]).strip()
            try:
                k = max(1, min(6, int(query_params.get('k', ['3'])[0])))
            except ValueError:
                k = 3
            raw_hits, _, rag_meta = self._query_pdf_fts(q, limit=k * 4, fetch_content=True)
            passages = []
            per_manual = {}
            for hit in raw_hits:
                rp = hit['rel_path']
                if per_manual.get(rp, 0) >= 2:
                    continue
                per_manual[rp] = per_manual.get(rp, 0) + 1
                passages.append(hit)
                if len(passages) >= k:
                    break
            self._send_json(200, {
                'query': q,
                'passages': passages,
                'index_available': rag_meta['index_available'],
                'index_error': rag_meta['index_error'],
                'used_or_fallback': rag_meta['used_or_fallback'],
            })
            return

        if req_path == '/api/triage/cases':
            with CASES_LOCK:
                cases = self._read_cases_unlocked()
            self._send_json(200, {'success': True, 'cases': cases})
            return

        if req_path == '/api/prefs':
            with CASES_LOCK:
                prefs = self._read_prefs_unlocked()
            self._send_json(200, {'success': True, 'prefs': prefs})
            return

        try:
            return super().do_GET()
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass

    def do_HEAD(self):
        try:
            return super().do_HEAD()
        except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            pass

    def do_POST(self):
        req_path = self.path.split('?', 1)[0]
        if not self._is_same_origin_request():
            self._send_json(403, {'success': False, 'error': 'Cross-origin or invalid-host POST forbidden'})
            return

        ctype = (self.headers.get('Content-Type') or '').split(';', 1)[0].strip().lower()
        if ctype != 'application/json':
            self._send_json(415, {'success': False, 'error': 'Content-Type must be application/json'})
            return

        if req_path == '/api/prefs':
            try:
                try:
                    content_len = int(self.headers.get('Content-Length', 0))
                except ValueError:
                    content_len = 0
                if content_len <= 0:
                    self._send_json(400, {'success': False, 'error': 'Invalid payload size'})
                    return
                if content_len > 16 * 1024:
                    self._send_json(413, {'success': False, 'error': 'Payload exceeds 16 KB limit'})
                    return
                raw_body = self.rfile.read(content_len)
                data = json.loads(raw_body.decode('utf-8'))
                if not isinstance(data, dict):
                    self._send_json(400, {'success': False, 'error': 'JSON object expected'})
                    return
                with CASES_LOCK:
                    prefs = self._read_prefs_unlocked()
                    if 'hideSafetyNotices' in data:
                        prefs['hideSafetyNotices'] = bool(data['hideSafetyNotices'])
                    self._write_prefs_unlocked(prefs)
                self._send_json(200, {'success': True, 'prefs': prefs})
                return
            except Exception as e:
                self._send_json(400, {'success': False, 'error': str(e)})
                return

        if req_path == '/api/tts':
            try:
                content_len = int(self.headers.get('Content-Length', 0))
                if content_len <= 0:
                    self._send_json(400, {'success': False, 'error': 'Invalid TTS payload size'})
                    return
                if content_len > 1024 * 1024:
                    self._send_json(413, {'success': False, 'error': 'TTS payload exceeds 1 MB limit'})
                    return
                raw_body = self.rfile.read(content_len)
                data = json.loads(raw_body.decode('utf-8'))
                if not isinstance(data, dict):
                    self._send_json(400, {'success': False, 'error': 'JSON object expected'})
                    return
                req_v = data.get('voice', 'nurse_claire')
                req_e = data.get('engine', 'auto')
                wav_bytes, used_engine, resolved_voice = _synthesize_tts(
                    data.get('text', ''),
                    voice=req_v,
                    speed=data.get('speed', 1.0),
                    engine=req_e
                )
                sys.stderr.write(f"[TTS] req_voice={req_v} req_engine={req_e} -> used={used_engine} voice={resolved_voice} bytes={len(wav_bytes)}\n")
                sys.stderr.flush()
                self.send_response(200)
                self.send_header('Content-Type', 'audio/wav')
                self.send_header('X-AEGIS-TTS-Engine', used_engine)
                self.send_header('X-AEGIS-TTS-Voice', resolved_voice)
                self.send_header('Cache-Control', 'no-store')
                self.send_header('Content-Length', str(len(wav_bytes)))
                self.end_headers()
                self.wfile.write(wav_bytes)
                return
            except ValueError as e:
                self._send_json(400, {'success': False, 'error': str(e)})
                return
            except Exception as e:
                self._send_json(503, {'success': False, 'error': str(e)})
                return

        if req_path == '/api/triage/upload':
            try:
                try:
                    content_len = int(self.headers.get('Content-Length', 0))
                except ValueError:
                    content_len = 0
                if content_len <= 0:
                    self._send_json(400, {'success': False, 'error': 'Invalid payload size'})
                    return
                if content_len > MAX_UPLOAD_BYTES:
                    self._send_json(413, {'success': False, 'error': 'Payload exceeds 10 MB limit'})
                    return

                raw_body = self.rfile.read(content_len)
                data = json.loads(raw_body.decode('utf-8'))
                if not isinstance(data, dict):
                    self._send_json(400, {'success': False, 'error': 'JSON object expected'})
                    return

                category = re.sub(r'[^a-z0-9_-]', '', str(data.get('category', 'general')).lower())[:32] or 'general'
                image_data = data.get('imageData', '')
                if image_data is None:
                    image_data = ''
                if not isinstance(image_data, str):
                    self._send_json(400, {'success': False, 'error': 'imageData must be a string'})
                    return

                raw_fn = os.path.basename(str(data.get('filename') or 'capture.jpg'))
                filename = re.sub(r'[^A-Za-z0-9._-]', '_', raw_fn)[:80] or 'capture.jpg'

                raw_symptoms = data.get('symptoms', [])
                if raw_symptoms is None:
                    raw_symptoms = []
                if not isinstance(raw_symptoms, list):
                    self._send_json(400, {'success': False, 'error': 'symptoms must be a list'})
                    return
                symptoms = [str(s).strip()[:64] for s in raw_symptoms[:20] if str(s).strip()]

                raw_notes = data.get('notes', '')
                if raw_notes is None:
                    raw_notes = ''
                notes = str(raw_notes)[:2000]

                raw_urgency = str(data.get('urgency', 'routine')).strip().lower()
                urgency = raw_urgency if raw_urgency in ('normal', 'routine', 'urgent', 'emergency') else 'routine'

                img_bytes = None
                img_ext = 'jpg'
                if image_data.strip():
                    try:
                        img_bytes, img_ext = _validate_and_decode_image(image_data)
                    except ValueError as e:
                        msg = str(e)
                        status_code = 413 if 'exceeds' in msg else 400
                        self._send_json(status_code, {'success': False, 'error': msg})
                        return

                with CASES_LOCK:
                    saved_photo_rel = None
                    if img_bytes is not None:
                        os.makedirs(PHOTOS_DIR, exist_ok=True)
                        _enforce_photos_quota(len(img_bytes))
                        ts = int(time.time())
                        safe_fn = f"triage_{category}_{ts}_{os.urandom(3).hex()}.{img_ext}"
                        disk_path = os.path.join(PHOTOS_DIR, safe_fn)
                        with open(disk_path, 'wb') as f:
                            f.write(img_bytes)
                        saved_photo_rel = f"/archives/triage/photos/{safe_fn}"

                    case_entry = {
                        'id': f"case-{int(time.time()*1000)}",
                        'timestamp': time.strftime("%Y-%m-%d %H:%M:%S"),
                        'category': category,
                        'photoUrl': saved_photo_rel,
                        'filename': filename,
                        'symptoms': symptoms,
                        'notes': notes,
                        'urgency': urgency
                    }

                    cases = self._read_cases_unlocked()
                    cases.insert(0, case_entry)
                    cases = cases[:100]
                    self._write_cases_unlocked(cases)

                self._send_json(200, {'success': True, 'case': case_entry})
                return

            except (UnicodeDecodeError, json.JSONDecodeError) as e:
                self._send_json(400, {'success': False, 'error': f'Invalid JSON body: {e}'})
                return
            except Exception as e:
                self._send_json(500, {'success': False, 'error': str(e)})
                return

        self._send_json(404, {'success': False, 'error': 'Endpoint not found'})

    @staticmethod
    def _read_cases_unlocked():
        """Load persisted triage cases from JSON (must be called under CASES_LOCK)."""
        if not os.path.exists(CASES_FILE):
            return []
        try:
            with open(CASES_FILE, 'r', encoding='utf-8') as f:
                data = json.load(f)
            return data if isinstance(data, list) else []
        except Exception:
            return []

    @staticmethod
    def _write_cases_unlocked(cases):
        """Atomically persist triage cases JSON (must be called under CASES_LOCK)."""
        os.makedirs(TRIAGE_DIR, exist_ok=True)
        tmp_file = CASES_FILE + '.tmp'
        with open(tmp_file, 'w', encoding='utf-8') as f:
            json.dump(cases, f, indent=2)
        os.replace(tmp_file, CASES_FILE)

    @staticmethod
    def _read_prefs_unlocked():
        """Load persisted UI preferences from drive (must be called under CASES_LOCK)."""
        defaults = {'hideSafetyNotices': False}
        if not os.path.exists(PREFS_FILE):
            return defaults
        try:
            with open(PREFS_FILE, 'r', encoding='utf-8') as f:
                data = json.load(f)
            if isinstance(data, dict):
                return {'hideSafetyNotices': bool(data.get('hideSafetyNotices', False))}
        except Exception:
            pass
        return defaults

    @staticmethod
    def _write_prefs_unlocked(prefs):
        """Atomically persist UI preferences JSON (must be called under CASES_LOCK)."""
        os.makedirs(TRIAGE_DIR, exist_ok=True)
        tmp_file = PREFS_FILE + '.tmp'
        with open(tmp_file, 'w', encoding='utf-8') as f:
            json.dump(prefs, f, indent=2)
        os.replace(tmp_file, PREFS_FILE)

    def do_PATCH(self):
        req_path = self.path.split('?', 1)[0]
        if not self._is_same_origin_request():
            self._send_json(403, {'success': False, 'error': 'Cross-origin or invalid-host PATCH forbidden'})
            return

        m = TRIAGE_CASE_ID_RE.match(req_path)
        if not m:
            self._send_json(404, {'success': False, 'error': 'Endpoint not found'})
            return
        case_id = m.group(1)

        ctype = (self.headers.get('Content-Type') or '').split(';', 1)[0].strip().lower()
        if ctype != 'application/json':
            self._send_json(415, {'success': False, 'error': 'Content-Type must be application/json'})
            return

        try:
            try:
                content_len = int(self.headers.get('Content-Length', 0))
            except ValueError:
                content_len = 0
            if content_len <= 0:
                self._send_json(400, {'success': False, 'error': 'Invalid payload size'})
                return
            if content_len > 256 * 1024:
                self._send_json(413, {'success': False, 'error': 'Payload exceeds 256 KB limit'})
                return

            raw_body = self.rfile.read(content_len)
            data = json.loads(raw_body.decode('utf-8'))
            if not isinstance(data, dict):
                self._send_json(400, {'success': False, 'error': 'JSON object expected'})
                return

            with CASES_LOCK:
                cases = self._read_cases_unlocked()
                target_case = next((c for c in cases if isinstance(c, dict) and c.get('id') == case_id), None)
                if target_case is None:
                    self._send_json(404, {'success': False, 'error': 'Case not found'})
                    return

                if 'urgency' in data:
                    raw_urg = str(data['urgency'] or '').strip().lower()
                    if raw_urg not in ('normal', 'routine', 'urgent', 'emergency'):
                        self._send_json(400, {'success': False, 'error': 'Invalid urgency value'})
                        return
                    target_case['urgency'] = raw_urg

                if 'symptoms' in data:
                    raw_sym = data['symptoms']
                    if not isinstance(raw_sym, list):
                        self._send_json(400, {'success': False, 'error': 'symptoms must be a list'})
                        return
                    target_case['symptoms'] = [str(s).strip()[:64] for s in raw_sym[:20] if str(s).strip()]

                if 'category' in data:
                    target_case['category'] = re.sub(r'[^a-z0-9_-]', '', str(data['category'] or '').lower())[:32] or 'general'

                if 'notes' in data:
                    raw_notes = '' if data['notes'] is None else data['notes']
                    target_case['notes'] = str(raw_notes)[:2000]

                target_case['updatedAt'] = time.strftime("%Y-%m-%d %H:%M:%S")
                self._write_cases_unlocked(cases)

            self._send_json(200, {'success': True, 'case': target_case})
            return
        except (UnicodeDecodeError, json.JSONDecodeError) as e:
            self._send_json(400, {'success': False, 'error': f'Invalid JSON body: {e}'})
            return
        except Exception as e:
            self._send_json(500, {'success': False, 'error': str(e)})
            return

    do_PUT = do_PATCH

    def do_DELETE(self):
        req_path = self.path.split('?', 1)[0]
        if not self._is_same_origin_request():
            self._send_json(403, {'success': False, 'error': 'Cross-origin or invalid-host DELETE forbidden'})
            return

        m = TRIAGE_CASE_ID_RE.match(req_path)
        if not m:
            self._send_json(404, {'success': False, 'error': 'Endpoint not found'})
            return
        case_id = m.group(1)

        try:
            photo_deleted = False
            with CASES_LOCK:
                cases = self._read_cases_unlocked()
                idx = next((i for i, c in enumerate(cases) if isinstance(c, dict) and c.get('id') == case_id), None)
                if idx is None:
                    self._send_json(404, {'success': False, 'error': 'Case not found'})
                    return

                deleted = cases.pop(idx)
                self._write_cases_unlocked(cases)

                photo_url = deleted.get('photoUrl') if isinstance(deleted, dict) else None
                if isinstance(photo_url, str) and photo_url.startswith('/archives/triage/photos/'):
                    still_referenced = any(
                        isinstance(c, dict) and c.get('photoUrl') == photo_url
                        for c in cases
                    )
                    if not still_referenced:
                        fname = os.path.basename(photo_url)
                        photos_abs = os.path.abspath(PHOTOS_DIR)
                        target_abs = os.path.abspath(os.path.join(photos_abs, fname))
                        try:
                            if os.path.commonpath([photos_abs, target_abs]) == photos_abs and os.path.isfile(target_abs):
                                os.remove(target_abs)
                                photo_deleted = True
                        except (OSError, ValueError):
                            pass

            self._send_json(200, {'success': True, 'deletedId': case_id, 'photoDeleted': photo_deleted})
            return
        except Exception as e:
            self._send_json(500, {'success': False, 'error': str(e)})
            return

class ReusableThreadingServer(ThreadingHTTPServer):
    allow_reuse_address = True
    daemon_threads = True

    def handle_error(self, request, client_address):
        err_type = sys.exc_info()[0]
        if err_type in (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
            return
        super().handle_error(request, client_address)

def main():
    global LAN_MODE, LISTEN_PORT, ALLOWED_AI_HOSTS
    parser = argparse.ArgumentParser(description="AEGIS Air-Gapped Portal & Field Triage Server")
    parser.add_argument('--host', default='127.0.0.1', help='Bind address (default: 127.0.0.1)')
    parser.add_argument('--port', type=int, default=PORT, help=f'Port to listen on (default: {PORT})')
    parser.add_argument('--lan', action='store_true', help='Bind to 0.0.0.0 for local Wi-Fi/LAN access')
    parser.add_argument('--keepalive', action='store_true', help='Enable periodic drive keepalive writes for spinning USB HDDs (off by default on SSD/NVMe)')
    parser.add_argument('--allow-ai-host', action='append', default=[], help='Explicitly permit non-loopback AI host/IP in /api/status')
    args = parser.parse_args()

    LAN_MODE = bool(args.lan)
    LISTEN_PORT = int(args.port)
    ALLOWED_AI_HOSTS = {str(h).strip().lower().strip('[]') for h in (args.allow_ai_host or []) if str(h).strip()}

    bind_host = '0.0.0.0' if args.lan else args.host
    bind_port = args.port

    if args.keepalive:
        t = threading.Thread(target=drive_keepalive_worker, daemon=True)
        t.start()

    print(f"[*] Starting Production Multi-Threaded AEGIS Portal on {bind_host}:{bind_port}...")
    print(f"[*] Document Root: {DRIVE_ROOT}")
    print(f"[*] Photos Repository: {PHOTOS_DIR}")
    print(f"[*] Drive Spin-Up Sleep Defense: {'ACTIVE (--keepalive)' if args.keepalive else 'PASSIVE (SSD/NVMe friendly)'}")

    with ReusableThreadingServer((bind_host, bind_port), AegisHandler) as httpd:
        print(f"[OK] AEGIS Server active at http://localhost:{bind_port}/")
        if LAN_MODE:
            lan_ip = '127.0.0.1'
            for probe_dst in ('10.255.255.255', '192.168.1.1'):
                sock = socket.socket(socket.AF_INET, socket.SOCK_DGRAM)
                try:
                    sock.connect((probe_dst, 1))
                    ip_cand = sock.getsockname()[0]
                    if ip_cand and not ip_cand.startswith('127.'):
                        lan_ip = ip_cand
                        break
                except Exception:
                    pass
                finally:
                    sock.close()
            print(f"[!] LAN / HOTSPOT MODE ACTIVE: http://{lan_ip}:{bind_port}/")
            print("[!] SECURITY WARNING: Devices on your local Wi-Fi/hotspot can read manuals, query local AI, and view saved triage photos/cases.")
        while True:
            try:
                httpd.serve_forever()
            except (ConnectionResetError, BrokenPipeError, ConnectionAbortedError):
                continue
            except KeyboardInterrupt:
                print("\n[*] Shutting down AEGIS server safely.")
                break
            except Exception as e:
                sys.stderr.write(f"Server loop recovered from exception: {e}\n")
                sys.stderr.flush()
                time.sleep(0.5)
                continue

if __name__ == "__main__":
    main()
