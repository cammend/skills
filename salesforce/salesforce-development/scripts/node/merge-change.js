/**
 * Integra una rama en main y prepara la sincronización desde PRD.
 * node scripts/node/merge-change.js <feature/nombre|hotfix/nombre> [--sync-prd]
 */
const { execFileSync, spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { readFile, realpath } = require('node:fs/promises');
const { isAbsolute, relative, resolve, sep } = require('node:path');
const { parseEnv } = require('node:util');

function git(...args) {
  return execFileSync('git', args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trimEnd();
}

function runGit(...args) {
  const result = spawnSync('git', args, { stdio: 'inherit' });
  if (result.error) throw result.error;
  return result.status === 0;
}

function requireGit(...args) {
  if (!runGit(...args)) throw new Error(`Falló git ${args.join(' ')}.`);
}

function stagedFiles() {
  return git('diff-index', '--cached', '--no-renames', '--name-only', '-z', 'HEAD', '--')
    .split('\0').filter(Boolean);
}

function suggestRetrieve(change, alias) {
  if (!existsSync('manifest/package.xml')) {
    console.log('\nPrepara manifest/package.xml con los metadatos del proyecto que quieras recuperar.');
  }
  console.log('\nCuando el cambio esté desplegado en PRD, ejecuta desde la raíz del proyecto:');
  console.log(`sf project retrieve start --manifest manifest/package.xml --target-org ${alias}`);
  console.log('\nDespués de revisar los cambios del retrieve, ejecuta:');
  console.log(`node scripts/node/merge-change.js ${change} --sync-prd`);
}

function integrate(change, alias) {
  if (git('status', '--porcelain', '--untracked-files=all')) {
    throw new Error('Guarda los cambios locales antes de integrar la rama.');
  }

  requireGit('switch', '--no-overwrite-ignore', 'main');
  requireGit('fetch', 'origin');
  const source = git('rev-parse', '--verify', `refs/remotes/origin/${change}^{commit}`);
  requireGit('merge', '--ff-only', '--no-overwrite-ignore', 'origin/main');

  const message = `Integra ${change}`;
  const origin = `Origen: ${source}`;
  if (git('log', '-1', '--format=%H', '--fixed-strings', '--all-match', '--grep', message, '--grep', origin)) {
    console.log(`La revisión ${source.slice(0, 12)} de ${change} ya está integrada en main.`);
    suggestRetrieve(change, alias);
    return;
  }
  const merged = runGit('merge', '--squash', '-X', 'theirs', '--no-overwrite-ignore', source);
  if (!merged && !git('diff', '--name-only', '--diff-filter=U')) {
    throw new Error('El squash falló. Revisa el error de Git.');
  }
  if (merged && !stagedFiles().length) {
    console.log(`El squash de ${change} no aportó cambios para un commit.`);
    suggestRetrieve(change, alias);
    return;
  }
  if (!merged || !runGit('commit', '-m', message, '-m', origin)) {
    if (!merged) {
      console.log('\nResuelve los conflictos y agrega los archivos resueltos con git add.');
    } else {
      console.log('\nCorrige el error del commit. Los cambios del squash siguen preparados.');
    }
    console.log('Completa el commit antes de hacer el retrieve:');
    console.log(`git commit -m "${message}" -m "${origin}"`);
    suggestRetrieve(change, alias);
    process.exitCode = 1;
    return;
  }

  console.log(`\nIntegración guardada: ${git('log', '-1', '--oneline')}`);
  suggestRetrieve(change, alias);
}

function commitRetrieve(root, project, change) {
  if (git('branch', '--show-current') !== 'main') {
    throw new Error('Ejecuta --sync-prd desde main después del retrieve.');
  }
  if (git('ls-files', '--unmerged') || existsSync(git('rev-parse', '--git-path', 'SQUASH_MSG'))) {
    throw new Error('Termina la integración pendiente antes de guardar el retrieve.');
  }

  const directories = project.packageDirectories.map(({ path }) => {
    if (typeof path !== 'string' || !path) {
      throw new Error('Cada directorio de paquetes debe tener una ruta en sfdx-project.json.');
    }
    const directory = relative(root, resolve(root, path));
    if (isAbsolute(path) || !directory || directory.split(sep).some(part => ['..', '.git', '.tmp'].includes(part))) {
      throw new Error(`Configura un directorio de paquetes dentro del proyecto: ${path}`);
    }
    return directory.split(sep).join('/');
  });

  const paths = [...new Set(directories)].filter(directory => (
    existsSync(directory) || git('--literal-pathspecs', 'ls-files', '--', directory)
  ));
  const staged = stagedFiles();
  if (staged.some(file => !paths.some(directory => file.startsWith(`${directory}/`)))) {
    throw new Error('El índice contiene cambios fuera de los directorios de paquetes. Revísalos antes de guardar el retrieve.');
  }
  if (paths.length) {
    requireGit('--literal-pathspecs', 'add', '-A', '--', ...paths);
  }
  const files = stagedFiles();
  if (!files.length) {
    console.log('No hay cambios en los directorios de paquetes para guardar.');
    return;
  }

  const message = `Sincroniza metadatos desde PRD para ${change}`;
  console.log(`Archivos de metadatos preparados: ${files.length}`);
  if (!runGit('commit', '-m', message)) {
    console.log(`Corrige el error y completa el commit con:\ngit commit -m "${message}"`);
    process.exitCode = 1;
    return;
  }
  console.log(`\nSincronización guardada: ${git('log', '-1', '--oneline')}`);
}

async function main() {
  const [change, action, ...extra] = process.argv.slice(2);
  if (!/^(feature|hotfix)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change ?? '') ||
      (action !== undefined && action !== '--sync-prd') || extra.length) {
    throw new Error('Uso: node scripts/node/merge-change.js <feature/nombre|hotfix/nombre> [--sync-prd]');
  }

  const root = await realpath(git('rev-parse', '--show-toplevel'));
  if (root !== await realpath(process.cwd())) {
    throw new Error('Ejecuta el comando desde la raíz del proyecto Salesforce DX.');
  }
  const project = JSON.parse(await readFile('sfdx-project.json', 'utf8'));
  if (!Array.isArray(project.packageDirectories) || !project.packageDirectories.length) {
    throw new Error('Configura packageDirectories en sfdx-project.json.');
  }
  const operations = ['MERGE_HEAD', 'CHERRY_PICK_HEAD', 'REVERT_HEAD', 'rebase-merge', 'rebase-apply'];
  if (operations.some(operation => existsSync(git('rev-parse', '--git-path', operation)))) {
    throw new Error('Termina la operación de Git en curso antes de ejecutar merge-change.js.');
  }

  if (action === '--sync-prd') {
    commitRetrieve(root, project, change);
    return;
  }
  const { SF_PROJECT_NAME: name } = parseEnv(await readFile('.env', 'utf8'));
  if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(name ?? '')) {
    throw new Error('Configura SF_PROJECT_NAME en .env.');
  }
  integrate(change, `${name}-prd`);
}

main().catch(error => {
  console.error(error.stderr?.trim() || error.message);
  process.exitCode = 1;
});
