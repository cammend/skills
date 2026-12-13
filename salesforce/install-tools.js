/**
 * Copia las herramientas de Salesforce a un proyecto DX existente.
 *
 * node salesforce/install-tools.js <raíz-del-proyecto>
 *
 * La ruta se resuelve desde el directorio actual. El instalador valida
 * sfdx-project.json y reemplaza los archivos incluidos en la instalación.
 * Crea .tmp/ y las carpetas de metadatos de los sandboxes DEV y UAT.
 * Las plantillas se instalan con su nombre .example para configurarlas a mano.
 */

const { copyFile, mkdir, readdir, readFile, realpath } = require('node:fs/promises');
const { dirname, join } = require('node:path');

async function main() {
  const [destination, ...extra] = process.argv.slice(2);
  if (!destination || extra.length) {
    throw new Error('Uso: node salesforce/install-tools.js <raíz-del-proyecto>');
  }

  const root = await realpath(destination);
  const project = JSON.parse(await readFile(join(root, 'sfdx-project.json'), 'utf8'));
  if (!Array.isArray(project.packageDirectories) || !project.packageDirectories.length) {
    throw new Error('sfdx-project.json debe declarar al menos un directorio de paquete.');
  }

  const development = 'salesforce-development';
  const mappings = [
    ['README.md', 'README.md'],
    ['AGENTS.md', 'AGENTS.md'],
    ['docs/SCRIPTS.md', 'docs/SCRIPTS.md'],
    [`${development}/.env.example`, '.env.example'],
    [`${development}/sandbox/retrieve-by-sandbox-config.example`, 'sandbox/retrieve-by-sandbox-config.example'],
  ];
  const scriptSource = `${development}/scripts/node`;
  const entries = await readdir(join(__dirname, scriptSource), { withFileTypes: true });
  for (const entry of entries) {
    if (entry.isFile() && (entry.name.endsWith('.js') || entry.name === 'package.json')) {
      mappings.push([`${scriptSource}/${entry.name}`, `scripts/node/${entry.name}`]);
    }
  }

  for (const directory of ['.tmp', 'sandbox/dev/force-app/main/default', 'sandbox/uat/force-app/main/default']) {
    await mkdir(join(root, directory), { recursive: true });
    console.log(`Directorio listo: ${directory}/`);
  }

  for (const [source, destination] of mappings) {
    const target = join(root, destination);
    await mkdir(dirname(target), { recursive: true });
    await copyFile(join(__dirname, source), target);
    console.log(`Copiado: ${destination}`);
  }
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
