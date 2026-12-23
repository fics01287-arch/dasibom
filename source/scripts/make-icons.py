# 앱 아이콘 자체 제작(외부 소재 없음). 둥근 배경 + 되돌아오는 화살 고리 + 재생 삼각형.
from PIL import Image, ImageDraw
import math
for size in (192, 512):
    S = size * 4
    im = Image.new('RGBA', (S, S), (63, 111, 91, 255))
    d = ImageDraw.Draw(im)
    c, r, w = S / 2, S * 0.29, int(S * 0.065)
    d.arc([c - r, c - r, c + r, c + r], start=-40, end=260, fill=(255, 255, 255, 255), width=w)
    a = math.radians(260); rr = r - w / 2
    x, y = c + rr * math.cos(a), c + rr * math.sin(a); h = S * 0.085
    d.polygon([(x + h, y), (x - h * 0.3, y - h), (x - h * 0.3, y + h)], fill=(255, 255, 255, 255))
    t = S * 0.12
    d.polygon([(c - t * 0.65, c - t), (c - t * 0.65, c + t), (c + t, c)], fill=(255, 214, 112, 255))
    im.resize((size, size), Image.LANCZOS).save(f'public/icons/icon-{size}.png')
