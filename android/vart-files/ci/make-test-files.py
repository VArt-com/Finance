#!/usr/bin/env python3
"""Тестовые файлы для эмулятора: картинки PNG, музыка WAV, тексты, ZIP. Только стандартная библиотека."""
import math, os, struct, sys, wave, zipfile, zlib

out = sys.argv[1]
os.makedirs(out, exist_ok=True)


def png(path, w, h, f):
    raw = bytearray()
    for y in range(h):
        raw.append(0)
        for x in range(w):
            raw.extend(f(x, y))
    def chunk(t, d):
        c = struct.pack('>I', len(d)) + t + d
        return c + struct.pack('>I', zlib.crc32(t + d) & 0xffffffff)
    data = b'\x89PNG\r\n\x1a\n' + chunk(b'IHDR', struct.pack('>IIBBBBB', w, h, 8, 2, 0, 0, 0)) + chunk(b'IDAT', zlib.compress(bytes(raw), 6)) + chunk(b'IEND', b'')
    open(path, 'wb').write(data)


cols = [(255, 210, 63), (47, 75, 255), (255, 75, 43), (61, 220, 151), (255, 158, 199)]
os.makedirs(out + '/Фото', exist_ok=True)
for i, c in enumerate(cols):
    c2 = cols[(i + 2) % len(cols)]
    def f(x, y, c=c, c2=c2):
        k = (x + y) / 1120.0
        if ((x // 40) + (y // 40)) % 2 == 0 and (x - 320) ** 2 + (y - 240) ** 2 < 140 ** 2:
            return bytes((20, 20, 20))
        return bytes(int(c[j] * (1 - k) + c2[j] * k) for j in range(3))
    png(f'{out}/Фото/photo_{i + 1}.png', 640, 480, f)

os.makedirs(out + '/Музыка', exist_ok=True)
for i, fr in enumerate([440, 523, 659]):
    with wave.open(f'{out}/Музыка/melody_{i + 1}.wav', 'wb') as wv:
        wv.setnchannels(1); wv.setsampwidth(2); wv.setframerate(22050)
        frames = bytearray()
        for n in range(22050 * 4):
            v = int(9000 * math.sin(2 * math.pi * fr * n / 22050) * (0.6 + 0.4 * math.sin(n / 3000)))
            frames += struct.pack('<h', v)
        wv.writeframes(bytes(frames))

os.makedirs(out + '/Docs', exist_ok=True)
open(out + '/Docs/notes.txt', 'w', encoding='utf-8').write('VArt Files — тестовый текст.\nСтрока 2: привет!\nLine 3: hello\nשורה 4: שלום\n' + '\n'.join(f'Строка {i}' for i in range(5, 120)))
open(out + '/Docs/list.json', 'w').write('{"vart": "files", "ok": true}\n')
open(out + '/readme.md', 'w', encoding='utf-8').write('# VF test\nThis folder is for the emulator test.\n')
with zipfile.ZipFile(out + '/archive.zip', 'w', zipfile.ZIP_DEFLATED) as z:
    z.writestr('inside/hello.txt', 'Привет из архива\n')
    z.writestr('inside/data.csv', 'a,b\n1,2\n')
    z.writestr('top.txt', 'top level\n')
print('ok', out)
