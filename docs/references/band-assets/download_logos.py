"""Download linked logo files only if you have permission to use them. Python 3, no dependencies."""
import json, pathlib, urllib.request, sys
root=pathlib.Path(__file__).resolve().parent
bands=json.loads((root/'bands.json').read_text(encoding='utf-8'))
failed=[]
for band in bands:
    dest=root/band['logo_path']
    try:
        req=urllib.request.Request(band['logo_url'],headers={'User-Agent':'Mozilla/5.0'})
        with urllib.request.urlopen(req, timeout=30) as r:
            content=r.read()
        if dest.suffix=='.svg':
            assert b'<svg' in content[:4096], 'Not an SVG image'
        elif dest.suffix=='.webp':
            assert content[:4]==b'RIFF' and content[8:12]==b'WEBP', 'Not a WebP image'
        dest.parent.mkdir(exist_ok=True)
        dest.write_bytes(content)
        print('OK',dest.name)
    except Exception as e:
        failed.append(band['id']); print('FAIL',band['id'],str(e))
print(f'{len(bands)-len(failed)}/{len(bands)} downloaded')
sys.exit(bool(failed))
