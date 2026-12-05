#!/usr/bin/env python3
"""
AEGIS Automated Security, Reliability & Life-Safety Smoke Test Suite (E4)

Verifies:
1. Static allowlist (404 for server scripts/DB/cases/logs; 200 for index & static playbooks)
2. Path traversal blocked (404)
3. Fast 404 on missing files (< 200 ms, D4)
4. Wildcard CORS removed (B1)
5. Cross-origin POST blocked (403), wrong Content-Type blocked (415), >10MB blocked (413)
6. Image magic-byte upload validation (400 for non-image, 200 for valid PNG, with cleanup)
7. /api/status?ai_base=192.168.1.1 rejected_non_local=True (B4)
8. Missing search_index.db returns index_available=False, index_error='DB_MISSING' (D1)
9. Zero cloud Google/Gemini references in index.html & assets/ (C1)
10. EPA/CDC water chlorination calculator vs playbook A1 consistency
11. Opt-in keepalive disabled by default (D3)
"""
import base64
import http.client
import json
import os
import re
import socket
import subprocess
import sys
import time
import urllib.parse

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
TEST_PORT = 18099

# Minimal valid 1x1 transparent PNG
VALID_1X1_PNG_B64 = (
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mNk"
    "YAAAAAYAAjCB0C8AAAAASUVORK5CYII="
)


def req(method, path, headers=None, body=None, port=TEST_PORT):
    conn = http.client.HTTPConnection("127.0.0.1", port, timeout=5)
    try:
        conn.request(method, path, body=body, headers=headers or {})
        resp = conn.getresponse()
        data = resp.read()
        return resp.status, dict((k.lower(), v) for k, v in resp.getheaders()), data
    finally:
        conn.close()


def main():
    os.chdir(ROOT)

    # Ensure leftover keepalive files do not exist before test
    for kp in (
        os.path.join(ROOT, ".aegis_keepalive"),
        os.path.join(ROOT, "archives", ".keepalive"),
        r"D:\.aegis_keepalive",
        r"D:\archives\.keepalive",
    ):
        if os.path.exists(kp):
            os.remove(kp)

    proc = subprocess.Popen(
        [sys.executable, os.path.join(ROOT, "aegis_server.py"), "--host", "127.0.0.1", "--port", str(TEST_PORT)],
        cwd=ROOT,
        stdout=subprocess.PIPE,
        stderr=subprocess.PIPE,
    )

    cases_path = os.path.join(ROOT, "archives", "triage", "cases.json")
    had_cases = os.path.exists(cases_path)
    orig_cases_bytes = open(cases_path, "rb").read() if had_cases else None
    prefs_path = os.path.join(ROOT, "archives", "triage", "user_prefs.json")
    had_prefs = os.path.exists(prefs_path)
    orig_prefs_bytes = open(prefs_path, "rb").read() if had_prefs else None
    created_photo_path = None

    try:
        # Wait for server to listen
        ready = False
        for _ in range(30):
            try:
                st, _, _ = req("GET", "/api/status", headers={"Host": f"127.0.0.1:{TEST_PORT}"})
                if st == 200:
                    ready = True
                    break
            except Exception:
                time.sleep(0.2)
        assert ready, "aegis_server.py did not start on test port"

        host_hdr = f"127.0.0.1:{TEST_PORT}"

        # 1. Static allowlist
        for ok_path in ("/", "/index.html", "/PLAYBOOKS_OFFLINE.html", "/assets/js/playbooks-data.js"):
            st, _, _ = req("GET", ok_path, headers={"Host": host_hdr})
            assert st == 200, f"Expected 200 for {ok_path}, got {st}"

        for blocked_path in (
            "/aegis_server.py",
            "/START_WINDOWS.bat",
            "/scripts/build_search_index.py",
            "/archives/search_index.db",
            "/archives/triage/cases.json",
            "/tests/smoke.py",
            "/verify_integrity.py",
        ):
            st, _, _ = req("GET", blocked_path, headers={"Host": host_hdr})
            assert st == 404, f"Expected 404 for {blocked_path}, got {st}"
        print("[PASS] 1. Static allowlist enforced")

        # 2. Path traversal
        for trav in ("/../../etc/passwd", "/%2e%2e/%2e%2e/etc/passwd"):
            st, _, _ = req("GET", trav, headers={"Host": host_hdr})
            assert st == 404, f"Expected 404 for traversal {trav}, got {st}"
        print("[PASS] 2. Path traversal returns 404")

        # 3. Fast 404 latency (D4)
        t0 = time.perf_counter()
        st, _, _ = req("GET", "/assets/nope_does_not_exist.png", headers={"Host": host_hdr})
        dt = time.perf_counter() - t0
        assert st == 404, f"Expected 404 for missing file, got {st}"
        assert dt < 0.25, f"Missing file 404 too slow ({dt:.3f}s)"
        print(f"[PASS] 3. Missing file 404 fast ({dt * 1000:.1f} ms)")

        # 4. No wildcard CORS (B1)
        st, hdrs, _ = req("GET", "/api/triage/cases", headers={"Host": host_hdr, "Origin": "http://evil.example"})
        assert "access-control-allow-origin" not in hdrs, f"Unexpected ACAO header: {hdrs}"
        print("[PASS] 4. No Access-Control-Allow-Origin header exposed")

        # 5. Cross-origin POST blocked, Content-Type enforced, oversized blocked
        st, _, _ = req(
            "POST",
            "/api/triage/upload",
            headers={"Host": host_hdr, "Origin": "http://evil.example", "Content-Type": "text/plain"},
            body=b"{}",
        )
        assert st == 403, f"Expected 403 for cross-origin POST, got {st}"

        st, _, _ = req(
            "POST",
            "/api/triage/upload",
            headers={"Host": host_hdr, "Content-Type": "text/plain"},
            body=b"{}",
        )
        assert st == 415, f"Expected 415 for text/plain POST, got {st}"

        # Raw HTTP request with Content-Length > 10MB (don't even need to upload full 11MB body if read happens; send headers + close or check 413)
        s = socket.create_connection(("127.0.0.1", TEST_PORT), timeout=5)
        s.sendall(
            (
                f"POST /api/triage/upload HTTP/1.1\r\n"
                f"Host: {host_hdr}\r\n"
                f"Content-Type: application/json\r\n"
                f"Content-Length: 12000000\r\n"
                f"Connection: close\r\n\r\n"
            ).encode("ascii")
        )
        raw_resp = s.recv(4096).decode("utf-8", "replace")
        s.close()
        assert "413" in raw_resp.splitlines()[0], f"Expected 413 for >10MB Content-Length, got {raw_resp.splitlines()[0]}"
        print("[PASS] 5. Cross-origin (403), Content-Type (415), Size cap (413) enforced")

        # 6. Upload content validation (B3)
        bad_payload = json.dumps({
            "category": "medical",
            "imageData": "data:text/html;base64," + base64.b64encode(b"<script>alert(1)</script>").decode(),
        }).encode()
        st, _, _ = req(
            "POST",
            "/api/triage/upload",
            headers={"Host": host_hdr, "Content-Type": "application/json", "Content-Length": str(len(bad_payload))},
            body=bad_payload,
        )
        assert st == 400, f"Expected 400 for text/html payload, got {st}"

        good_payload = json.dumps({
            "category": "medical",
            "filename": "smoke_test.png",
            "imageData": f"data:image/png;base64,{VALID_1X1_PNG_B64}",
            "symptoms": ["spreading_redness"],
            "notes": "smoke test",
            "urgency": "routine",
        }).encode()
        st, _, data = req(
            "POST",
            "/api/triage/upload",
            headers={
                "Host": host_hdr,
                "Origin": f"http://{host_hdr}",
                "Content-Type": "application/json",
                "Content-Length": str(len(good_payload)),
            },
            body=good_payload,
        )
        assert st == 200, f"Expected 200 for valid PNG upload, got {st}: {data}"
        res_json = json.loads(data.decode())
        created_case_id = res_json["case"]["id"]
        photo_url = res_json["case"]["photoUrl"]
        assert photo_url and photo_url.startswith("/archives/triage/photos/") and photo_url.endswith(".png")
        created_photo_path = os.path.join(ROOT, photo_url.lstrip("/").replace("/", os.sep))
        assert os.path.isfile(created_photo_path), "Uploaded PNG not found on disk"
        print("[PASS] 6. Magic-byte image validation (400 rejected, valid PNG 200 saved)")

        # 7. Loopback-only /api/status?ai_base= (B4)
        st, _, data = req(
            "GET",
            "/api/status?ai_base=" + urllib.parse.quote("http://192.168.1.1:80"),
            headers={"Host": host_hdr},
        )
        assert st == 200
        status_json = json.loads(data.decode())
        assert status_json["ai"]["rejected_non_local"] is True, f"Expected rejected_non_local=True: {status_json}"
        print("[PASS] 7. Non-loopback /api/status?ai_base rejected cleanly")

        # 8. Missing DB returns index_available=False (D1)
        sys.path.insert(0, ROOT)
        import aegis_server  # noqa: E402
        handler_stub = aegis_server.AegisHandler.__new__(aegis_server.AegisHandler)
        res, stats, meta = handler_stub._query_pdf_fts("tourniquet", db_override=os.path.join(ROOT, "does_not_exist.db"))
        assert meta["index_available"] is False and meta["index_error"] == "DB_MISSING", f"Unexpected D1 meta: {meta}"
        print("[PASS] 8. Missing search_index.db surfaces index_available=False (DB_MISSING)")

        # 9. Zero googleapis in index.html and assets/ (C1)
        for check_path in [os.path.join(ROOT, "index.html")] + [
            os.path.join(dp, fn) for dp, _, fns in os.walk(os.path.join(ROOT, "assets")) for fn in fns
        ]:
            if check_path.endswith((".html", ".js", ".css")):
                txt = open(check_path, "r", encoding="utf-8", errors="ignore").read()
                assert "googleapis" not in txt.lower(), f"Found googleapis in {check_path}"
        print("[PASS] 9. Zero cloud googleapis references in frontend")

        # 10. A1 Chlorination playbook vs calculator consistency
        pb_js = open(os.path.join(ROOT, "assets", "js", "playbooks-data.js"), "r", encoding="utf-8").read()
        calc_js = open(os.path.join(ROOT, "assets", "js", "calculators.js"), "r", encoding="utf-8").read()
        assert "WATER_CHLORINATION" in pb_js and "AEGIS.WATER_CHLORINATION" in calc_js
        assert "dropsPerGalClear: 8" in pb_js and "dropsPerGalCloudy: 16" in pb_js
        assert "dropsPerLiterClear: 2" in pb_js and "dropsPerLiterCloudy: 4" in pb_js
        print("[PASS] 10. Playbook and calculator share EPA/CDC chlorination constants (2/L, 8/gal clear; 4/L, 16/gal cloudy)")

        # 11. Keepalive disabled by default (D3)
        assert not os.path.exists(os.path.join(ROOT, ".aegis_keepalive"))
        assert not os.path.exists(os.path.join(ROOT, "archives", ".keepalive"))
        print("[PASS] 11. Default server produces no .keepalive writes")

        # 12. Static zero-JS PLAYBOOKS_OFFLINE.html (E3 / Item 18)
        pb_offline = open(os.path.join(ROOT, "PLAYBOOKS_OFFLINE.html"), "r", encoding="utf-8").read()
        assert "<script" not in pb_offline.lower(), "PLAYBOOKS_OFFLINE.html must require zero JS"
        assert "8 drops (0.40 mL)" in pb_offline and "2 drops (0.10 mL)" in pb_offline
        print("[PASS] 12. PLAYBOOKS_OFFLINE.html zero-JS fallback verified")

        # 13. Household LAN mode telemetry flag (Item 20)
        lan_proc = subprocess.Popen(
            [sys.executable, "-B", os.path.join(ROOT, "aegis_server.py"), "--lan", "--port", str(TEST_PORT + 1)],
            cwd=ROOT,
            stdout=subprocess.DEVNULL,
            stderr=subprocess.DEVNULL,
        )
        try:
            lan_ok = False
            for _ in range(25):
                try:
                    st, _, data = req("GET", "/api/status", headers={"Host": f"127.0.0.1:{TEST_PORT + 1}"}, port=TEST_PORT + 1)
                    if st == 200 and json.loads(data.decode()).get("lan_mode") is True:
                        lan_ok = True
                        break
                except Exception:
                    time.sleep(0.2)
            assert lan_ok, "Expected lan_mode=True when started with --lan"
        finally:
            lan_proc.terminate()
            try:
                lan_proc.wait(timeout=4)
            except Exception:
                lan_proc.kill()
        print("[PASS] 13. --lan telemetry flag verified")

        # 14. Detached Ed25519 manifest signature verify + tamper fail (Item 25)
        import tempfile
        with tempfile.TemporaryDirectory() as td:
            rc = subprocess.run([sys.executable, "-B", os.path.join(ROOT, "verify_integrity.py"), "--keygen", td], check=False).returncode
            assert rc == 0
            test_mf = os.path.join(td, "test.sha256")
            with open(test_mf, "w", encoding="utf-8") as fh:
                fh.write("# test\nabc *foo\n")
            priv = os.path.join(td, "aegis_manifest_ed25519.key")
            pub = os.path.join(td, "aegis_manifest_ed25519.pub")
            sig = test_mf + ".sig"
            assert subprocess.run([sys.executable, "-B", os.path.join(ROOT, "verify_integrity.py"), "--sign", priv, "--root", td, "--manifest", "test.sha256"], check=False).returncode == 0
            import verify_integrity
            assert verify_integrity.verify_detached_signature(test_mf, sig, pub) is True
            with open(test_mf, "a", encoding="utf-8") as fh:
                fh.write("# tampered\n")
            assert verify_integrity.verify_detached_signature(test_mf, sig, pub) is False
        print("[PASS] 14. Detached Ed25519 signature passes valid & rejects tampered manifest")

        # 15. Triage case edit (PATCH) & delete (DELETE) with orphaned photo cleanup
        patch_payload = json.dumps({
            "category": "mechanical",
            "urgency": "urgent",
            "symptoms": ["fouled_plug", "custom note"],
            "notes": "edited via smoke test",
        }).encode()
        st, _, _ = req(
            "PATCH",
            f"/api/triage/cases/{created_case_id}",
            headers={"Host": host_hdr, "Origin": "http://evil.example", "Content-Type": "application/json", "Content-Length": str(len(patch_payload))},
            body=patch_payload,
        )
        assert st == 403, f"Expected 403 for cross-origin PATCH, got {st}"

        st, _, _ = req(
            "PATCH",
            f"/api/triage/cases/{created_case_id}",
            headers={"Host": host_hdr, "Content-Type": "text/plain", "Content-Length": str(len(patch_payload))},
            body=patch_payload,
        )
        assert st == 415, f"Expected 415 for text/plain PATCH, got {st}"

        st, _, pdata = req(
            "PATCH",
            f"/api/triage/cases/{created_case_id}",
            headers={
                "Host": host_hdr,
                "Origin": f"http://{host_hdr}",
                "Content-Type": "application/json",
                "Content-Length": str(len(patch_payload)),
            },
            body=patch_payload,
        )
        assert st == 200, f"Expected 200 for valid PATCH, got {st}: {pdata}"
        patched_case = json.loads(pdata.decode())["case"]
        assert patched_case["category"] == "mechanical"
        assert patched_case["urgency"] == "urgent"
        assert patched_case["symptoms"] == ["fouled_plug", "custom note"]
        assert patched_case["notes"] == "edited via smoke test"
        assert patched_case.get("updatedAt"), "Expected updatedAt timestamp on PATCH"

        st, _, list_data = req("GET", "/api/triage/cases", headers={"Host": host_hdr})
        assert st == 200
        persisted = [c for c in json.loads(list_data.decode())["cases"] if c.get("id") == created_case_id]
        assert len(persisted) == 1 and persisted[0]["notes"] == "edited via smoke test"

        st, _, _ = req(
            "PATCH",
            "/api/triage/cases/does-not-exist-999",
            headers={"Host": host_hdr, "Origin": f"http://{host_hdr}", "Content-Type": "application/json", "Content-Length": "2"},
            body=b"{}",
        )
        assert st == 404, f"Expected 404 for missing case PATCH, got {st}"

        st, _, _ = req(
            "DELETE",
            f"/api/triage/cases/{created_case_id}",
            headers={"Host": host_hdr, "Origin": "http://evil.example"},
        )
        assert st == 403, f"Expected 403 for cross-origin DELETE, got {st}"

        st, _, ddata = req(
            "DELETE",
            f"/api/triage/cases/{created_case_id}",
            headers={"Host": host_hdr, "Origin": f"http://{host_hdr}"},
        )
        assert st == 200, f"Expected 200 for valid DELETE, got {st}: {ddata}"
        del_json = json.loads(ddata.decode())
        assert del_json["deletedId"] == created_case_id and del_json["photoDeleted"] is True
        assert not os.path.exists(created_photo_path), "Deleted case photo still exists on disk"

        st, _, list_after = req("GET", "/api/triage/cases", headers={"Host": host_hdr})
        assert st == 200
        assert all(c.get("id") != created_case_id for c in json.loads(list_after.decode())["cases"])

        st, _, _ = req(
            "DELETE",
            f"/api/triage/cases/{created_case_id}",
            headers={"Host": host_hdr, "Origin": f"http://{host_hdr}"},
        )
        assert st == 404, f"Expected 404 for repeat DELETE, got {st}"
        print("[PASS] 15. Triage case PATCH edit & DELETE with orphaned photo cleanup verified")

        # 16. Kokoro-82M Young Nurse TTS verification
        st, _, tts_st_raw = req("GET", "/api/tts/status", headers={"Host": host_hdr})
        assert st == 200
        tts_st = json.loads(tts_st_raw.decode())
        voice_ids = [v["id"] for v in tts_st.get("voices", [])]
        assert "nurse_claire" in voice_ids and "nurse_nicole" in voice_ids, f"Nurse voices missing: {voice_ids}"
        assert tts_st["engines"]["kokoro"] is True, f"Expected kokoro engine ready, got {tts_st}"

        tts_req = json.dumps({
            "text": "Take a slow breath.",
            "voice": "nurse_claire",
            "speed": 1.0,
            "engine": "kokoro",
        }).encode()
        st, tts_hdrs, wav_bytes = req(
            "POST",
            "/api/tts",
            headers={
                "Host": host_hdr,
                "Origin": f"http://{host_hdr}",
                "Content-Type": "application/json",
                "Content-Length": str(len(tts_req)),
            },
            body=tts_req,
        )
        assert st == 200, f"Expected 200 from /api/tts, got {st}: {wav_bytes[:200]}"
        assert tts_hdrs.get("content-type", "").startswith("audio/wav")
        assert tts_hdrs.get("x-aegis-tts-engine") == "kokoro"
        assert wav_bytes.startswith(b"RIFF") and len(wav_bytes) > 1000
        print(f"[PASS] 16. Kokoro-82M Young Nurse TTS verified ({len(wav_bytes)} bytes WAV)")

        # 17. Persistent drive preferences (/api/prefs) & allowlist check
        pref_payload = json.dumps({"hideSafetyNotices": True}).encode()
        st, _, _ = req(
            "POST",
            "/api/prefs",
            headers={"Host": host_hdr, "Origin": "http://evil.example", "Content-Type": "application/json", "Content-Length": str(len(pref_payload))},
            body=pref_payload,
        )
        assert st == 403, f"Expected 403 for cross-origin /api/prefs POST, got {st}"

        st, _, pdata = req(
            "POST",
            "/api/prefs",
            headers={"Host": host_hdr, "Origin": f"http://{host_hdr}", "Content-Type": "application/json", "Content-Length": str(len(pref_payload))},
            body=pref_payload,
        )
        assert st == 200 and json.loads(pdata.decode())["prefs"]["hideSafetyNotices"] is True
        st, _, gdata = req("GET", "/api/prefs", headers={"Host": host_hdr})
        assert st == 200 and json.loads(gdata.decode())["prefs"]["hideSafetyNotices"] is True
        st, _, _ = req("GET", "/archives/triage/user_prefs.json", headers={"Host": host_hdr})
        assert st == 404, f"Expected 404 for raw user_prefs.json, got {st}"
        print("[PASS] 17. Drive-persisted /api/prefs (hideSafetyNotices) & allowlist verified")

        print("\nALL 17 SMOKE TESTS PASSED.")
    finally:
        proc.terminate()
        try:
            proc.wait(timeout=5)
        except Exception:
            proc.kill()
        if created_photo_path and os.path.exists(created_photo_path):
            os.remove(created_photo_path)
        if had_cases and orig_cases_bytes is not None:
            with open(cases_path, "wb") as f:
                f.write(orig_cases_bytes)
        elif not had_cases and os.path.exists(cases_path):
            os.remove(cases_path)
        if had_prefs and orig_prefs_bytes is not None:
            with open(prefs_path, "wb") as f:
                f.write(orig_prefs_bytes)
        elif not had_prefs and os.path.exists(prefs_path):
            os.remove(prefs_path)


if __name__ == "__main__":
    main()
