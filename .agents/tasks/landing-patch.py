import pathlib, re
f = pathlib.Path(r'c:\xampp\htdocs\ovds\apps\frontend\src\pages\Landing.tsx')
c = f.read_text(encoding='utf-8')
c = c.replace('manage your money, free to start.to start.', 'manage your money, free to start.')
f.write_text(c, encoding='utf-8')
print('done')
