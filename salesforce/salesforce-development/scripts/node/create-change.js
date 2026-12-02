/**
 * Crea una rama local desde main e inicializa sus archivos de trabajo.
 * node scripts/node/create-change.js <feature|hotfix> <nombre>
 */
const { execFileSync } = require('node:child_process');
const { lstat, mkdir, realpath, writeFile } = require('node:fs/promises');
const { dirname, join } = require('node:path');

function git(root, ...args) {
  return execFileSync('git', args, { cwd: root, encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'] }).trim();
}

async function entry(path) {
  try {
    return await lstat(path);
  } catch (error) {
    if (error.code !== 'ENOENT') throw error;
  }
}

function table(columns) {
  return `| ${columns.join(' | ')} |\n| ${columns.map(() => '---').join(' | ')} |\n`;
}

function initialFiles(type, name, version) {
  const manifest = [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<Package xmlns="http://soap.sforce.com/2006/04/metadata">',
    `  <version>${version}</version>`,
    '</Package>',
    '',
  ].join('\n');
  const files = {
    'development/development-log.md': table([
      'Fecha/Hora', 'Realizado por', 'Componente / Archivo', 'Tipo', 'Tarea o Ajuste', 'Descripción del cambio y evidencia',
    ]),
    'manifest/package.xml': manifest,
    'manifest/package-fast-deploy.xml': manifest,
  };

  if (type === 'hotfix') {
    return {
      ...files,
      'documentation/definition.md': `# Hotfix ${name}\n\n## Problema observado en PRD\n\n## Corrección y componentes afectados\n\n## Criterio de aceptación\n\n## Puesta en servicio (si aplica)\n`,
    };
  }

  return {
    ...files,
    'documentation/definition.md': `# Definición de ${name}\n\n## Definición inicial del cliente\n\n## Definición refinada\n`,
    'documentation/salesforce-analysis.md': `# Análisis Salesforce de ${name}\n\n` + table([
      'Componente existente', 'Hallazgo y uso previsto', 'Funcionalidades que podrían verse afectadas', 'Riesgo de fallo',
    ]),
    'documentation/work-plan.md': `# Plan de trabajo de ${name}\n\n` + table([
      '#', 'Título', 'Descripción', 'Dependencias', 'Resultado esperado', 'Finalizado',
    ]),
    'documentation/decision-log.md': table(['Fecha/Hora', 'Realizado por', 'Descripción del refinamiento']),
    'development/salesforce-modification-log.md': table([
      'Tipo', 'Nombre API', 'Tarea', 'Ambiente', 'Alias de org', 'Fecha de consulta', 'Autor en Salesforce',
      'Última modificación', 'Fuente', 'Estado', 'Observación',
    ]),
  };
}

async function main() {
  const [type, name, ...extra] = process.argv.slice(2);
  if (!['feature', 'hotfix'].includes(type) || !/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(name ?? '') || extra.length) {
    throw new Error('Uso: node scripts/node/create-change.js <feature|hotfix> <nombre-en-minusculas>');
  }

  const root = await realpath(git(process.cwd(), 'rev-parse', '--show-toplevel'));
  if (root !== await realpath(process.cwd())) {
    throw new Error('Ejecuta el comando desde la raíz del proyecto Salesforce DX.');
  }

  if (git(root, 'status', '--porcelain', '--untracked-files=no')) {
    throw new Error('Hay cambios locales en archivos rastreados. Guarda esos cambios antes de crear la rama.');
  }

  const branch = `${type}/${name}`;
  const parent = join(root, type);
  const target = join(parent, name);
  const base = git(root, 'rev-parse', '--verify', 'refs/heads/main^{commit}');
  const project = JSON.parse(git(root, 'show', `${base}:sfdx-project.json`));
  const version = project.sourceApiVersion;
  if (typeof version !== 'string' || !/^\d+\.\d+$/.test(version)) {
    throw new Error('Configura sourceApiVersion en el sfdx-project.json de main antes de crear el cambio.');
  }

  const parentEntry = await entry(parent);
  const baseParent = git(root, 'ls-tree', base, '--', type);
  if ((parentEntry && !parentEntry.isDirectory()) || (baseParent && !baseParent.startsWith('040000 tree '))) {
    throw new Error(`${type}/ debe ser un directorio del proyecto.`);
  }
  if (await entry(target) || git(root, 'ls-tree', base, '--', branch)) {
    throw new Error(`Ya existe la ruta ${branch}/.`);
  }

  git(root, 'switch', '--no-overwrite-ignore', '--no-track', '-c', branch, base);
  try {
    const currentParent = await entry(parent);
    if (currentParent && !currentParent.isDirectory()) {
      throw new Error(`${type}/ debe ser un directorio del proyecto.`);
    }
    await mkdir(parent, { recursive: true });
    await mkdir(target);
    for (const [relative, content] of Object.entries(initialFiles(type, name, version))) {
      const path = join(target, relative);
      await mkdir(dirname(path), { recursive: true });
      await writeFile(path, content, { flag: 'wx' });
      console.log(`Creado ${branch}/${relative}`);
    }
  } catch (error) {
    throw new Error(`La rama ${branch} quedó creada y activa. La estructura puede estar incompleta. ${error.message}`);
  }
  console.log(`Rama activa ${branch}`);
}

main().catch(error => {
  console.error(error.stderr?.trim() || error.message);
  process.exitCode = 1;
});
