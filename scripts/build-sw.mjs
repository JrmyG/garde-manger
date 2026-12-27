// Écrit dist/sw.js : la liste des fichiers à garder hors ligne et un identifiant de version.
import { createHash } from 'node:crypto'
import { readdir, readFile, writeFile } from 'node:fs/promises'
import { join } from 'node:path'

const dist = 'dist'
const template = await readFile('src/sw-template.js', 'utf8')

const entries = await readdir(dist, { recursive: true, withFileTypes: true })
const files = entries
  .filter((entry) => entry.isFile() && entry.name !== 'sw.js')
  .map((entry) => join(entry.parentPath, entry.name).slice(dist.length + 1).replaceAll('\\', '/'))
  .sort()

// L'empreinte dépend du contenu : même code = même version, donc pas de fausse mise à jour.
const hash = createHash('sha256').update(template)
for (const file of files) hash.update(file).update(await readFile(join(dist, file)))
const version = hash.digest('hex').slice(0, 12)

// index.html est mis en cache sous l'adresse './', celle qui ouvre l'app.
const urls = files.map((file) => (file === 'index.html' ? './' : file))

const output = template
  .replace("'__VERSION__'", () => JSON.stringify(version))
  .replace("['__FILES__']", () => JSON.stringify(urls))
if (output.includes("'__")) throw new Error('sw-template.js : une valeur n’a pas été remplacée')

await writeFile(join(dist, 'sw.js'), output)
console.log(`sw.js : version ${version}, ${urls.length} fichiers`)
