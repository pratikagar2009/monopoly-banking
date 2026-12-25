#!/usr/bin/env python3
"""Attacks a running server the way an outside script would, and checks that it holds.

    python3 scripts/abuse_check.py http://localhost:8080

Needs dev sign-in switched on. Creates a throwaway table. Standard library only.
"""
import base64
import concurrent.futures as cf
import json
import os
import socket
import sys
import time
import urllib.error
import urllib.parse
import urllib.request

BASE = (sys.argv[1] if len(sys.argv) > 1 else "http://localhost:8080").rstrip("/")
HOST = urllib.parse.urlparse(BASE)
RUN = str(int(time.time()))[-6:]
failed = 0


def check(label, ok, detail=""):
    global failed
    failed += not ok
    print(f"{'ok  ' if ok else 'FAIL'}: {label} {detail}".rstrip())


def call(path, body=None, token=None, method=None, forwarded=None):
    """Returns (status, json, headers)."""
    data = json.dumps(body).encode() if body is not None else (b"" if method == "POST" else None)
    req = urllib.request.Request(BASE + "/api" + path, data=data, method=method)
    req.add_header("Content-Type", "application/json")
    # What the host's proxy reports as the caller. Ignored unless the server is told to trust it.
    req.add_header("CF-Connecting-IP", "203.0.113.9")
    if forwarded:
        req.add_header("X-Forwarded-For", forwarded)
    if token:
        req.add_header("Authorization", "Bearer " + token)
    try:
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status, json.loads(r.read() or b"{}"), r.headers
    except urllib.error.HTTPError as e:
        raw = e.read()
        return e.code, json.loads(raw) if raw[:1] == b"{" else {}, e.headers


class Stomp:
    """Just enough websocket and STOMP to misbehave with."""

    def __init__(self, token=None):
        self.sock = socket.create_connection((HOST.hostname, HOST.port or 80), timeout=3)
        key = base64.b64encode(os.urandom(16)).decode()
        self.sock.sendall((f"GET /ws HTTP/1.1\r\nHost: {HOST.netloc}\r\nUpgrade: websocket\r\nConnection: Upgrade\r\n"
                           f"Sec-WebSocket-Key: {key}\r\nSec-WebSocket-Version: 13\r\n\r\n").encode())
        self.buf = b""
        while b"\r\n\r\n" not in self.buf:
            self.buf += self.sock.recv(4096)
        head, self.buf = self.buf.split(b"\r\n\r\n", 1)
        self.open = b" 101 " in head.split(b"\r\n")[0]
        headers = {"accept-version": "1.2", "host": "x", "heart-beat": "0,0"}
        if token:
            headers["Authorization"] = "Bearer " + token
        if self.open:
            self.send("CONNECT", headers)
            self.connected = "CONNECTED" in self.read(2)
        else:
            self.connected = False

    def send(self, command, headers, body=""):
        frame = (command + "\n" + "".join(f"{k}:{v}\n" for k, v in headers.items()) + "\n" + body + "\0").encode()
        mask = os.urandom(4)
        size = bytes([0x80 | len(frame)]) if len(frame) < 126 else bytes([0x80 | 126]) + len(frame).to_bytes(2, "big")
        try:
            self.sock.sendall(b"\x81" + size + mask + bytes(b ^ mask[i % 4] for i, b in enumerate(frame)))
        except OSError:
            pass

    def read(self, wait):
        """Everything that arrives within the wait; stops early once a frame lands."""
        self.sock.settimeout(wait)
        got = b""
        try:
            got = self.sock.recv(65536)
        except OSError:
            pass
        return got.decode("utf-8", "replace")


def total(state):
    game = state["game"]
    return sum(p["balance"] for p in state["players"]) + game["bankBalance"] + game["freeParkingPot"]


# --- set the table ------------------------------------------------------------
banker, player, outsider = (call("/auth/dev", {"name": f"{n} {RUN}"})[1]["token"] for n in ("Banker", "Player", "Outsider"))
_, state, _ = call("/games", {"name": "Abuse check", "startingBalance": 1000, "bankBalance": 10000, "passGoAmount": 200}, banker)
code = state["game"]["code"]
_, state, _ = call("/games/join", {"code": code}, player)
ids = {("banker" if p["banker"] else "player"): p["id"] for p in state["players"]}
before = total(state)

# --- live updates -------------------------------------------------------------
check("live updates refuse a visitor with no sign-in", not Stomp().connected)
check("live updates refuse a forged token", not Stomp("not.a.token").connected)

seated = Stomp(player)
check("a seated player gets live updates", seated.connected)
seated.send("SUBSCRIBE", {"id": "s", "destination": f"/topic/game/{code}"})
time.sleep(0.4)

snoop = Stomp(outsider)
snoop.send("SUBSCRIBE", {"id": "s", "destination": f"/topic/game/{code}"})
wild = Stomp(outsider)
wild.send("SUBSCRIBE", {"id": "s", "destination": "/topic/game/*"})
time.sleep(0.4)

forger = Stomp(outsider)
forger.send("SEND", {"destination": f"/topic/game/{code}"}, '{"forged":true}')
check("nobody can push a fake game to other screens", "forged" not in seated.read(1.5))

call(f"/games/{code}/transfers", {"from": ids["player"], "to": ids["banker"], "amount": 1}, player)
check("a real payment reaches the seated player", "MESSAGE" in seated.read(3))
check("an outsider cannot listen in", "MESSAGE" not in snoop.read(1))
check("a wildcard cannot listen to every table", "MESSAGE" not in wild.read(1))

# --- rules a script might bend --------------------------------------------------
check("players cannot award themselves GO money", call(f"/games/{code}/players/{ids['player']}/pass-go", None, player, "POST")[0] == 403)
check("absurd amounts are refused", call("/games", {"startingBalance": 9 * 10**18}, outsider)[0] == 400)
check("an overlong name is a 400, not a crash", call("/games", {"name": "x" * 500}, outsider)[0] == 400)

# --- simultaneous payments --------------------------------------------------------
with cf.ThreadPoolExecutor(10) as pool:
    jobs = [pool.submit(call, f"/games/{code}/transfers", {"from": a, "to": b, "amount": 7}, t)
            for _ in range(10) for a, b, t in ((ids["player"], "BANK", player), ("BANK", ids["banker"], banker))]
    results = [j.result()[0] for j in jobs]
_, state, _ = call(f"/games/{code}", token=banker)
check("no money appears or vanishes under simultaneous payments", total(state) == before,
      f"({total(state)} of {before}, {results.count(200)} of {len(results)} accepted)")

# --- floods -------------------------------------------------------------------------
def flood(n, *args):
    with cf.ThreadPoolExecutor(10) as pool:
        got = [j.result() for j in [pool.submit(call, *args) for _ in range(n)]]
    limited = [h for s, _, h in got if s == 429]
    return len(limited), bool(limited) and all(int(h.get("Retry-After", 0)) > 0 for h in limited)


hit, polite = flood(80, f"/games/{code}/transfers", {"from": ids["player"], "to": ids["banker"], "amount": 1}, player)
check("a payment flood is throttled", hit > 0, f"({hit} of 80 refused)")
check("refusals say when to retry", polite)
check("one player's flood does not block another", call(f"/games/{code}", token=banker)[0] == 200)
hit, _ = flood(60, "/games/join", {"code": "ZZZZ"}, outsider)
check("guessing room codes is throttled", hit > 0, f"({hit} of 60 refused)")
hit, _ = flood(60, "/auth/dev", {"name": f"Flood {RUN}"})
check("a sign-in flood is throttled", hit > 0, f"({hit} of 60 refused)")
faked = [call("/auth/dev", {"name": f"Flood {RUN}"}, forwarded=f"198.51.100.{i}")[0] for i in range(12)]
check("a faked address does not reset the limit", 429 in faked)

sys.exit(1 if failed else 0)
