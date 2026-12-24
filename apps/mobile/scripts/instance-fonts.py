"""
Static faces of the brand fonts for the Android app, cut from the variable
latin files of @fontsource-variable that the site loads (SIL OFL 1.1, no
Reserved Font Name). Android matches `fontWeight` on static files only,
and the app ships the weights it uses.

Needs fontTools and brotli, outside the app:

  python3 -m venv /tmp/fonts && /tmp/fonts/bin/pip install fonttools brotli
  /tmp/fonts/bin/python apps/mobile/scripts/instance-fonts.py
"""
from pathlib import Path

from fontTools.ttLib import TTFont
from fontTools.varLib import instancer

root = Path(__file__).resolve().parents[3]
fonts = root / 'apps/mobile/assets/fonts'
store = root / 'node_modules/.pnpm'

# Family, fontsource package and file, then each face: weight, style name.
faces = [
    ('Manrope', 'manrope', [(700, 'Bold'), (800, 'ExtraBold')]),
    ('Inter', 'inter', [(400, 'Regular'), (600, 'SemiBold'), (700, 'Bold')]),
    ('JetBrains Mono', 'jetbrains-mono', [(500, 'Medium')]),
]

for family, package, weights in faces:
    source = next(
        store.glob(
            f'@fontsource-variable+{package}@*/node_modules/'
            f'@fontsource-variable/{package}/files/{package}-latin-wght-normal.woff2'
        )
    )
    for weight, style in weights:
        font = instancer.instantiateVariableFont(TTFont(source), {'wght': weight})
        names = font['name']
        for name_id in (1, 2, 4, 6, 16, 17):
            names.removeNames(nameID=name_id)
        compact = family.replace(' ', '')
        for name_id, value in (
            (1, family),
            (2, style),
            (4, f'{family} {style}'),
            (6, f'{compact}-{style}'),
        ):
            names.setName(value, name_id, 3, 1, 0x409)
        font['OS/2'].usWeightClass = weight
        font.flavor = None
        target = fonts / f'{compact.lower()}_{style.lower()}.ttf'
        font.save(target)
        print(target.relative_to(root), target.stat().st_size)
