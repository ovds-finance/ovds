import { TokenExpiredError } from 'jsonwebtoken'
import fs from 'fs'
fs.writeFileSync(
  '.agents/t.txt',
  'ESM named import OK: ' + typeof TokenExpiredError
)
