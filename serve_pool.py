"""AquaTrack static server with HTTP Range support.

Usage:
    python serve_pool.py                 # http://127.0.0.1:8080/
    python serve_pool.py 8080            # positional port still works
    python serve_pool.py --port 8080 --host 0.0.0.0   # allow phone on same Wi-Fi
"""
import argparse
import http.server
import os
import socketserver

DIR = os.path.dirname(os.path.abspath(__file__))

MIME_EXTRA = {
    '.wasm': 'application/wasm',
    '.glb': 'model/gltf-binary',
    '.gltf': 'model/gltf+json',
    '.js': 'text/javascript',
    '.mjs': 'text/javascript',
    '.webm': 'video/webm',
    '.mp4': 'video/mp4',
    '.json': 'application/json',
    '.svg': 'image/svg+xml',
}


class RangeHandler(http.server.SimpleHTTPRequestHandler):
    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=DIR, **kwargs)

    def guess_type(self, path):
        ext = os.path.splitext(str(path))[1].lower()
        if ext in MIME_EXTRA:
            return MIME_EXTRA[ext]
        return super().guess_type(path)

    def end_headers(self):
        self.send_header('Accept-Ranges', 'bytes')
        self.send_header('Cache-Control', 'no-cache')
        super().end_headers()

    def _parse_range(self, header, size):
        if size <= 0 or not header:
            return None
        unit, _, spec = header.strip().partition('=')
        if unit.lower() != 'bytes' or ',' in spec:
            return None
        start_s, sep, end_s = spec.strip().partition('-')
        if not sep:
            return None
        try:
            if start_s == '':
                # suffix range: last N bytes
                n = int(end_s)
                if n <= 0:
                    return None
                start = max(0, size - n)
                end = size - 1
            else:
                start = int(start_s)
                end = int(end_s) if end_s else size - 1
                end = min(end, size - 1)
        except ValueError:
            return None
        if start >= size or start < 0 or start > end:
            return 'invalid'
        return (start, end)

    def _serve_range(self, send_body):
        rng = self.headers.get('Range')
        if not rng:
            return False
        fp = self.translate_path(self.path)
        if not os.path.isfile(fp):
            return False
        size = os.path.getsize(fp)
        parsed = self._parse_range(rng, size)
        if parsed is None:
            return False
        if parsed == 'invalid':
            self.send_response(416)
            self.send_header('Content-Range', 'bytes */%d' % size)
            self.send_header('Content-Length', '0')
            self.end_headers()
            return True
        start, end = parsed
        length = end - start + 1
        self.send_response(206)
        self.send_header('Content-Range', 'bytes %d-%d/%d' % (start, end, size))
        self.send_header('Content-Length', str(length))
        self.send_header('Content-Type', self.guess_type(fp))
        self.end_headers()
        if send_body:
            with open(fp, 'rb') as f:
                f.seek(start)
                left = length
                while left > 0:
                    chunk = f.read(min(65536, left))
                    if not chunk:
                        break
                    self.wfile.write(chunk)
                    left -= len(chunk)
        return True

    def do_GET(self):
        if self._serve_range(send_body=True):
            return
        super().do_GET()

    def do_HEAD(self):
        if self._serve_range(send_body=False):
            return
        super().do_HEAD()

    def log_message(self, fmt, *args):
        pass


class Server(socketserver.ThreadingTCPServer):
    allow_reuse_address = True
    daemon_threads = True


def main():
    p = argparse.ArgumentParser(description='Serve AquaTrack locally with HTTP Range support.')
    p.add_argument('pos_port', nargs='?', type=int, help='Port number (positional, legacy usage)')
    p.add_argument('--port', '-p', type=int, default=None, help='Port number (default 8080)')
    p.add_argument('--host', default=os.environ.get('HOST', '127.0.0.1'), help='Bind address (use 0.0.0.0 for phone access)')
    args = p.parse_args()
    port = args.port or args.pos_port or int(os.environ.get('PORT', '8080'))
    with Server((args.host, port), RangeHandler) as httpd:
        shown_host = '127.0.0.1' if args.host in ('0.0.0.0', '::') else args.host
        print('AquaTrack server running at http://%s:%d/' % (shown_host, port))
        if args.host == '0.0.0.0':
            print('Phone on same Wi-Fi: use http://<your-LAN-IP>:%d/' % port)
        print('Keep this window open. Press Ctrl+C to stop.')
        try:
            httpd.serve_forever()
        except KeyboardInterrupt:
            pass


if __name__ == '__main__':
    main()
