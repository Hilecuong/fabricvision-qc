"""Run from the research workspace containing fv80.py and its trained weights."""
from http.server import BaseHTTPRequestHandler, HTTPServer
import json
import re
import time
import numpy as np
from fv80 import Stream
from pattern_inspection import inspect

engine = Stream()
origin = 'https://hilecuong.github.io'
address = '127.0.0.1:8765'


class Live(BaseHTTPRequestHandler):
    def valid(self):
        return (self.headers.get('Host') == address and
                self.headers.get('Origin') == origin and
                re.fullmatch(r'/(?:hole|pattern)/[a-f0-9]{32}', self.path))

    def reply(self, status, result=None):
        self.send_response(status)
        self.send_header('Access-Control-Allow-Origin', origin)
        self.send_header('Access-Control-Allow-Methods', 'POST')
        self.send_header('Access-Control-Allow-Headers', 'Content-Type')
        self.send_header('Access-Control-Allow-Private-Network', 'true')
        self.send_header('Cache-Control', 'no-store')
        self.send_header('Content-Type', 'application/json')
        self.end_headers()
        if result is not None:
            self.wfile.write(json.dumps(result).encode())

    def do_OPTIONS(self):
        if not self.valid():
            return self.send_error(403)
        self.reply(204)

    def do_POST(self):
        if not self.valid() or self.headers.get('Content-Type') != 'application/octet-stream':
            return self.send_error(403)
        pattern = self.path.startswith('/pattern/')
        size = 65536 if pattern else 512000
        if self.headers.get('Content-Length') != str(size):
            return self.reply(400)
        body = self.rfile.read(size)
        if len(body) != size:
            return self.reply(400)
        if pattern:
            boxes = inspect(np.frombuffer(body, dtype=np.uint8).reshape(256,256))
            return self.reply(200, {'boxes':boxes})
        if self.server.clip != self.path:
            engine.reset()
            self.server.clip = self.path
        self.server.last = time.monotonic()
        a = np.frombuffer(body, dtype=np.uint8).reshape(640,800)
        results = engine.push(a)
        self.reply(200, [{'id':int(i),'boxes':[[int(v) for v in z] for k,p,z in boxes if k=='Hole']}
                         for i,_,boxes in results])

    def log_message(self, *args):
        pass


class Loopback(HTTPServer):
    clip = None
    last = 0

    def get_request(self):
        client, addr = super().get_request()
        client.settimeout(5)
        return client, addr

    def service_actions(self):
        if self.clip and time.monotonic()-self.last > 15:
            engine.reset()
            self.clip = None


if __name__ == '__main__':
    with Loopback(('127.0.0.1',8765), Live) as server:
        print('V80 ready on this computer. Ctrl+C to stop.', flush=True)
        server.serve_forever()
