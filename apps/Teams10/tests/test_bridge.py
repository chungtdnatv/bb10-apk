"""Run with Python 3.13+ on the bridge host, without an active Teams account."""
import io
import socket
import ssl
import sys
import threading
import types
import unittest
from pathlib import Path

sys.path.insert(0, str(Path(__file__).resolve().parents[1]))
from scripts import teams_bridge as bridge

URL = b'https://teams.microsoft.com/l/call/0/0?users=a%2Bb%40example.org'


class ChannelTests(unittest.TestCase):
    def test_reject_malformed_requests(self):
        for request in (b'V '+URL, b'A '+URL+b'&withVideo=true', b'A '+URL+b'&users=other',
                        b'A '+URL.replace(b'teams.microsoft.com',b'example.org'),
                        b'V '+URL+b'&withVideo=true',b'A '+URL+b'%0a'):
            with self.subTest(request=request), self.assertRaises(ValueError):
                bridge.call_request(types.SimpleNamespace(recv=io.BytesIO(request+b'\n').read),False)

    def transfer(self, video, bad_key=False):
        key = bytes(range(16))
        client, server = socket.socketpair()
        client.settimeout(4)
        server.settimeout(4)
        url = URL + (b'&withVideo=true' if video else b'')
        devices = types.SimpleNamespace(audio=io.BytesIO(),camera=io.BytesIO(),
            speaker=types.SimpleNamespace(take=lambda:b'S'*bridge.PCM),
            window=types.SimpleNamespace(take=lambda:b'W'*bridge.RGB))
        errors = []
        def serve():
            try:
                with bridge.tls_context(key).wrap_socket(server,server_side=True) as stream:
                    self.assertEqual(bridge.call_request(stream,video),(url.decode(),video))
                    stream.sendall(b'K')
                    bridge.exchange(stream,devices,video)
                    stream.unwrap().close()
            except EOFError:
                pass
            except Exception as ex:
                errors.append(ex)
        worker = threading.Thread(target=serve)
        worker.start()
        ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_CLIENT)
        # PSK authentication uses a shared key in place of an X.509 identity.
        ctx.check_hostname = False
        ctx.verify_mode = ssl.CERT_NONE
        ctx.minimum_version = ctx.maximum_version = ssl.TLSVersion.TLSv1_2
        ctx.set_ciphers('PSK-AES128-CBC-SHA')
        ctx.set_psk_client_callback(lambda hint: ('Teams10',bytes(16) if bad_key else key))
        if bad_key:
            with self.assertRaises(ssl.SSLError):
                ctx.wrap_socket(client)
            worker.join(5)
            self.assertIsInstance(errors[0],ssl.SSLError)
            self.assertEqual(devices.audio.getvalue(),b'')
            return
        with ctx.wrap_socket(client) as stream:
            stream.sendall((b'V ' if video else b'A ')+url+b'\n')
            self.assertEqual(stream.recv(1),b'K')
            stream.sendall(bytes([video])+b'M'*bridge.PCM)
            if video:
                stream.sendall(b'C'*bridge.NV12)
            self.assertEqual(bridge.read_exact(stream,641),bytes([video])+b'S'*640)
            if video:
                self.assertEqual(bridge.read_exact(stream,bridge.RGB),b'W'*bridge.RGB)
            stream.sendall(b"X"+bytes(bridge.PCM))
            stream.unwrap().close()
        worker.join(5)
        self.assertFalse(worker.is_alive())
        self.assertEqual(errors,[])
        self.assertEqual(devices.audio.getvalue(),b'M'*bridge.PCM)
        self.assertEqual(devices.camera.getvalue(),b'C'*bridge.NV12 if video else b'')

    def test_voice(self):
        self.transfer(False)

    def test_video(self):
        self.transfer(True)

    def test_wrong_pairing_code(self):
        self.transfer(False,True)


if __name__ == '__main__':
    unittest.main()
