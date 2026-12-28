"""Builds the app icons from design/icon-source.png: the lens is centred, with matching brackets around it."""
from PIL import Image, ImageDraw
import os
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
SRC = Image.open(os.path.join(HERE, 'icon-source.png')).convert('L')
BOX = (72, 102, 617, 655)                     # outside edge of the white ring in the source
HALF, ARM, THICK, LENS = 293, 99, 18, 274     # sizes in source pixels, from the middle

def mark(size, half):
    """White artwork as an alpha layer on a square, half = distance from the middle to the bracket edge."""
    n = size * 2; k = half * 2 / HALF; c = n / 2; r = LENS * k
    lens = SRC.crop(BOX).resize((round(2 * r),) * 2, Image.LANCZOS)
    disc = Image.new('L', lens.size, 0); ImageDraw.Draw(disc).ellipse((0, 0, lens.width - 1, lens.height - 1), fill=255)
    a = Image.new('L', (n, n), 0); a.paste(lens, (round(c - r),) * 2, disc); d = ImageDraw.Draw(a)
    d.ellipse((c - r, c - r, c + r, c + r), outline=255, width=round(24 * k))
    h, arm, t = HALF * k, ARM * k, THICK * k
    for sx in (-1, 1):
        for sy in (-1, 1):
            for w, v in ((arm, t), (t, arm)):
                xs, ys = sorted((c + sx * h, c + sx * (h - w))), sorted((c + sy * h, c + sy * (h - v)))
                d.rectangle((xs[0], ys[0], xs[1] - 1, ys[1] - 1), fill=255)
    return a.point(lambda v: 0 if v < 8 else v).resize((size, size), Image.LANCZOS)

if __name__ == '__main__':
    # Android: 108 dp layer; phones crop it to a 72 dp shape, so the bracket corners stay inside a 72 dp circle.
    a = mark(432, 432 * 24.6 / 108); fg = Image.new('RGBA', a.size, 'white'); fg.putalpha(a)
    out = os.path.join(ROOT, 'android/app/src/main/res/drawable-xxxhdpi'); os.makedirs(out, exist_ok=True); fg.save(os.path.join(out, 'ic_fg.png'))
    a = mark(1024, 385); Image.merge('RGB', (a, a, a)).save(os.path.join(ROOT, 'ios/Resources/Assets.xcassets/AppIcon.appiconset/icon.png'))
