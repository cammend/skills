/**
 * Instala las skills de Salesforce y sus recursos en una ruta base.
 *
 * node salesforce/install-skills.js <ruta-base>
 *
 * Crea la ruta si hace falta. Cada skill queda en su propia carpeta bajo la
 * ruta indicada. Copia SKILL.md y sus ejemplos, y reemplaza los archivos
 * coincidentes al reinstalar. Los scripts se instalan en el proyecto SFDX
 * mediante install-tools.js.
 */

const { cp, mkdir, realpath } = require('node:fs/promises');
const { join, relative, resolve, sep } = require('node:path');

async function main() {
  const [destination, ...extra] = process.argv.slice(2);
  if (!destination || extra.length) {
    throw new Error('Uso: node salesforce/install-skills.js <ruta-base>');
  }

  const base = resolve(destination);
  await mkdir(base, { recursive: true });
  const root = await realpath(base);
  const skills = [
    'git-workflow',
    'salesforce-development',
    'salesforce-solution-architect',
    'salesforce-technical-documentation',
  ];
  for (const skill of skills) {
    const source = join(__dirname, skill);
    const target = join(root, skill);
    await cp(source, target, {
      recursive: true,
      force: true,
      filter: path => {
        const resource = relative(source, path);
        const [folder, file, ...nested] = resource.split(sep);
        if (!resource || resource === 'SKILL.md' || resource === '.env.example') return true;
        if (!['examples', 'sandbox'].includes(folder) || nested.length) return false;
        return !file || /\.example(?:\.md)?$/.test(file);
      },
    });
    console.log(`Copiado: ${target}`);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
