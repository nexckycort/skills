// bun scripts/validate.ts   Checks every skill in skills/ against the rules in AGENTS.md.
import { existsSync, readdirSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'

const root = resolve(import.meta.dir, '..')
const catalog = await Bun.file(join(root, 'README.md')).text()
const names = readdirSync(join(root, 'skills'), { withFileTypes: true }).flatMap(entry => (entry.isDirectory() ? [entry.name] : []))
const problems: string[] = []

/** Links that point to a file missing from the skill. A skill is installed alone, so links cannot leave its folder. */
async function brokenLinks(folder: string, path: string) {
  const text = await Bun.file(join(folder, path)).text()
  const targets = [...text.matchAll(/\]\((?![a-z]+:|#)([^)\s#]+)/g)].map(match => match[1]!)
  return targets.filter(target => {
    const file = resolve(folder, dirname(path), target)
    return !file.startsWith(folder + '/') || !existsSync(file)
  })
}

for (const name of names) {
  const folder = join(root, 'skills', name)
  const report = (problem: string) => problems.push(`skills/${name}: ${problem}`)
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(name) || name.length > 64) report('the folder name must be kebab-case, with at most 64 characters')
  if (!existsSync(join(folder, 'SKILL.md'))) {
    report('SKILL.md is missing')
    continue
  }
  const text = await Bun.file(join(folder, 'SKILL.md')).text()
  const header = text.match(/^---\n([\s\S]*?)\n---\n/)?.[1]
  const fields = (header ? Bun.YAML.parse(header) : {}) as { name?: unknown; description?: unknown; license?: unknown }
  if (fields.name !== name) report('name in SKILL.md must match the folder')
  if (typeof fields.description !== 'string' || !fields.description || fields.description.length > 1024) report('description must have between 1 and 1024 characters')
  if (!fields.license) report('license is missing')
  if (text.split('\n').length > 500) report('SKILL.md must stay under 500 lines. Move details to references/')
  if (!catalog.includes(`skills/${name}/SKILL.md`)) report('add it to the README')
  for (const path of new Bun.Glob('**/*.md').scanSync(folder)) for (const link of await brokenLinks(folder, path)) report(`${path} links to ${link}, which is not in the skill`)
}

if (problems.length) {
  console.error(problems.join('\n'))
  process.exit(1)
}
console.log(`${names.length} ${names.length === 1 ? 'skill' : 'skills'} valid`)
