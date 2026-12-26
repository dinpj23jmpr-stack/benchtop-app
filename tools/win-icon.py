#!/usr/bin/env python3
"""Puts Benchtop's icon into a Windows .exe, from Linux, with no wine and no rcedit.

The icon images already in the file are replaced in place (each new image is written over
the old one and the resource's length is corrected), so no section has to move.

    python3 tools/win-icon.py <exe> <png>
"""
import struct, sys
import pefile
from PIL import Image

def dib(img):
    """One icon image in the old BMP/DIB form: a header, the pixels bottom-up, then an AND mask."""
    w, h = img.size
    px = img.convert('RGBA').load()
    rows = []
    for y in range(h - 1, -1, -1):
        row = bytearray()
        for x in range(w):
            r, g, b, a = px[x, y]
            row += bytes((b, g, r, a))
        rows.append(bytes(row))
    pixels = b''.join(rows)
    mask_row = ((w + 31) // 32) * 4                 # 1 bit per pixel, each row padded to 4 bytes
    mask = b'\x00' * (mask_row * h)                 # fully opaque: the alpha channel does the work
    header = struct.pack('<IiiHHIIiiII', 40, w, h * 2, 1, 32, 0, len(pixels) + len(mask), 0, 0, 0, 0)
    return header + pixels + mask

def png_within(img, limit):
    """A PNG of this image that fits in `limit` bytes: full colour first, fewer colours if it must."""
    from io import BytesIO
    tries = [lambda im: im]
    tries += [lambda im, n=n: im.quantize(colors=n, method=Image.FASTOCTREE).convert('RGBA') for n in (256, 128, 64, 32)]
    smallest = None
    for make in tries:
        buf = BytesIO(); make(img).save(buf, 'PNG', optimize=True, compress_level=9)
        data = buf.getvalue()
        if len(data) <= limit:
            return data
        smallest = data if smallest is None or len(data) < len(smallest) else smallest
    raise SystemExit(f'the new {img.size[0]}x{img.size[1]} image is {len(smallest)} bytes, '
                     f'more than the {limit} it must fit in')


def main(exe, png):
    src = Image.open(png).convert('RGBA')
    pe = pefile.PE(exe)
    pe.parse_data_directories(directories=[pefile.DIRECTORY_ENTRY['IMAGE_DIRECTORY_ENTRY_RESOURCE']])
    done = []
    for entry in pe.DIRECTORY_ENTRY_RESOURCE.entries:
        if pefile.RESOURCE_TYPE.get(entry.struct.Id) != 'RT_ICON':
            continue
        for res in entry.directory.entries:
            d = res.directory.entries[0].data.struct
            old = pe.get_data(d.OffsetToData, d.Size)
            if old[:8] == b'\x89PNG\r\n\x1a\n':
                w, h = struct.unpack('>II', old[16:24])
                new = png_within(src.resize((w, h), Image.LANCZOS), d.Size)
            else:
                w = struct.unpack('<i', old[4:8])[0]
                h = struct.unpack('<i', old[8:12])[0] // 2
                new = dib(src.resize((w, h), Image.LANCZOS))
            if len(new) > d.Size:
                raise SystemExit(f'the new {w}x{h} image is {len(new)} bytes, more than the {d.Size} it must fit in')
            pe.set_bytes_at_rva(d.OffsetToData, new + b'\x00' * (d.Size - len(new)))
            d.Size = len(new)                        # the directory says how long the image is
            done.append(f'{w}x{h}')
    if not done:
        raise SystemExit('no icon found in that .exe')
    pe.write(exe)
    print('icon written into', exe, '-', ', '.join(done))

if __name__ == '__main__':
    if len(sys.argv) != 3:
        raise SystemExit(__doc__)
    main(sys.argv[1], sys.argv[2])
