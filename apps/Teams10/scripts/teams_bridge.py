"""One BB10 session per run. Python 3.13+ with OpenSSL PSK support, Linux."""
import argparse
import contextlib
import ipaddress
import os
import queue
import re
import secrets
import socket
import ssl
import subprocess
import threading
import webbrowser
from urllib.parse import unquote

PCM = 640
NV12 = 320 * 240 * 3 // 2
RGB = 320 * 240 * 3


def tls_context(key):
    ctx = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    ctx.minimum_version = ctx.maximum_version = ssl.TLSVersion.TLSv1_2
    ctx.set_ciphers("PSK-AES128-CBC-SHA")
    ctx.set_psk_server_callback(lambda identity: key if identity == "Teams10" else b"")
    return ctx


def read_exact(stream, count):
    data = bytearray()
    while len(data) < count:
        chunk = stream.recv(count - len(data))
        if not chunk:
            raise EOFError
        data.extend(chunk)
    return bytes(data)


def call_request(stream, allow_video):
    line = bytearray()
    while len(line) < 844:
        ch = read_exact(stream, 1)
        if ch == b'\n':
            break
        line.extend(ch)
    else:
        raise ValueError("Request too long")
    mode, url = line.decode('ascii').split(' ', 1)
    match = re.fullmatch(r'https://teams\.microsoft\.com/l/call/0/0\?users=([\w.%+-]+)(&withVideo=true)?', url)
    if not match or mode not in ('A','V') or bool(match[2]) != (mode == 'V'):
        raise ValueError("Invalid Teams call URL")
    if not re.fullmatch(r'[A-Za-z0-9._+#-]+@[A-Za-z0-9-]+(?:\.[A-Za-z0-9-]+)+', unquote(match[1])):
        raise ValueError("Invalid account")
    if mode == 'V' and not allow_video:
        raise ValueError("Video requires an explicit loopback device and Teams window")
    return url, mode == 'V'


def exchange(stream, devices, video):
    while True:
        packet = read_exact(stream, PCM+1)
        if packet == b"X" + bytes(PCM):
            return
        if packet[0] not in (0,1) or (packet[0] and not video):
            raise ValueError("Invalid media flag")
        devices.audio.write(packet[1:])
        devices.audio.flush()
        if packet[0]:
            devices.camera.write(read_exact(stream, NV12))
            devices.camera.flush()
        image = devices.window.take() if video else b''
        stream.sendall(bytes([bool(image)]) + (devices.speaker.take() or bytes(PCM)) + image)


class Latest:
    """Bound latency when the network is slower than the capture device."""
    def __init__(self, source, size, depth):
        self.frames = queue.Queue(depth)
        def receive():
            while True:
                frame = source.read(size)
                if len(frame) != size:
                    return
                if self.frames.full():
                    self.take()
                self.frames.put_nowait(frame)
        threading.Thread(target=receive, daemon=True).start()

    def take(self):
        try:
            return self.frames.get_nowait()
        except queue.Empty:
            return b''


class Devices:
    def __init__(self, stack, args):
        def module(kind, *params):
            index = subprocess.check_output(['pactl','load-module',kind,*params], text=True).strip()
            stack.callback(subprocess.run, ['pactl','unload-module',index])

        def start(command, capture=False):
            process = subprocess.Popen(command, stdin=subprocess.DEVNULL if capture else subprocess.PIPE,
                                       stdout=subprocess.PIPE if capture else subprocess.DEVNULL)
            stack.callback(process.wait)
            stack.callback(process.terminate)
            return process.stdout if capture else process.stdin

        for name in ('Teams10Input','Teams10Speaker'):
            module('module-null-sink','sink_name='+name,'sink_properties=device.description='+name)
        module('module-remap-source','master=Teams10Input.monitor','source_name=Teams10Mic',
               'source_properties=device.description=Teams10Mic')
        options = ['--raw','--rate=16000','--channels=1','--format=s16le','--latency-msec=40']
        self.audio = start(['pacat','--playback','--device=Teams10Input',*options])
        self.speaker = Latest(start(['pacat','--record','--device=Teams10Speaker.monitor',*options], True), PCM, 3)
        self.video = bool(args.camera)
        if self.video:
            ff = ['ffmpeg','-nostdin','-loglevel','error']
            self.camera = start([*ff,'-f','rawvideo','-pixel_format','nv12','-video_size','320x240',
                                 '-framerate','8','-i','pipe:0','-pix_fmt','yuyv422','-f','v4l2',args.camera])
            self.window = Latest(start([*ff,'-f','x11grab','-window_id',str(args.window),
                                        '-framerate','6','-i',os.environ['DISPLAY'],
                                        '-vf','scale=320:240:force_original_aspect_ratio=decrease,pad=320:240:(ow-iw)/2:(oh-ih)/2',
                                        '-pix_fmt','rgb24','-f','rawvideo','pipe:1'],True), RGB, 1)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--bind', required=True, type=ipaddress.IPv4Address)
    parser.add_argument('--camera', help='v4l2loopback output, e.g. /dev/video10')
    parser.add_argument('--window', type=lambda s:int(s,0), help='X11 ID of dedicated Teams window')
    args = parser.parse_args()
    if not args.bind.is_private or args.bind.is_unspecified:
        parser.error('Choose the PC LAN address')
    if args.camera is not None or args.window is not None:
        if not (args.window and 0 < args.window <= 0xffffffff and re.fullmatch('/dev/video[0-9]+',args.camera or '')):
            parser.error('Specify both the virtual camera and the Teams window ID')
    with contextlib.ExitStack() as stack:
        devices = Devices(stack, args)
        listener = stack.enter_context(socket.create_server((str(args.bind),49310)))
        listener.settimeout(180)
        key = secrets.token_bytes(16)
        ctx = tls_context(key)
        print('Teams10Mic / Teams10Speaker. Pair within 180 seconds:',key.hex(),flush=True)
        peer, _ = listener.accept()
        listener.close()
        with peer:
            peer.settimeout(5)
            peer.setsockopt(socket.IPPROTO_TCP,socket.TCP_NODELAY,1)
            with ctx.wrap_socket(peer,server_side=True) as stream:
                url, video = call_request(stream, devices.video)
                stream.sendall(b'K')
                print('Confirm the recipient and devices in Teams. Ctrl+C disconnects the bridge.')
                threading.Thread(target=webbrowser.open,args=(url,),daemon=True).start()
                try:
                    exchange(stream, devices, video)
                    stream.unwrap().close()
                except (EOFError, BrokenPipeError, ConnectionResetError):
                    pass


if __name__ == '__main__':
    main()
