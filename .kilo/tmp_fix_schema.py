import io
p = r'packages/database/prisma/schema.prisma'
s = io.open(p, 'r', encoding='utf-8').read()
old = '  provider = "ORM\n'
if old not in s:
    print('NOTFOUND')
    exit(1)
s = s.replace(old, '  provider = "mysql"\n')
io.open(p, 'w', encoding='utf-8', newline='\n').write(s)
print('fixed')
