/**
 * Descarga variantes de metadatos directamente a la carpeta de DEV o UAT.
 *
 * node scripts/node/retrieve-by-sandbox.js [alias-sandbox] [--config archivo]
 *
 * Ejecutar desde la raíz del proyecto Salesforce. Sin alias explícito, lee
 * SF_PROJECT_NAME y SF_ENV de .env. El sufijo -dev o -uat del alias determina
 * la carpeta sandbox/<ambiente>/force-app/main/default/.
 *
 * Lee sandbox/retrieve-by-sandbox-config por defecto. Cada línea contiene
 * Tipo:NombreAPI para CustomMetadata, NamedCredential o ExternalCredential.
 * Omite líneas vacías y comentarios que empiezan con #.
 *
 * Comprueba que la org sea un sandbox y ejecuta una sola recuperación con
 * --output-dir. La descarga puede sobrescribir archivos locales. Revisar con
 * git diff y git status --short. Conserva el código de salida de Salesforce CLI.
 */

const { spawnSync } = require('node:child_process');
const { readFile } = require('node:fs/promises');
const { join } = require('node:path');
const { parseArgs, parseEnv } = require('node:util');

async function main() {
  const { values, positionals } = parseArgs({
    options: { config: { type: 'string', default: 'sandbox/retrieve-by-sandbox-config' } },
    allowPositionals: true,
  });
  if (positionals.length > 1) {
    throw new Error('Uso: node scripts/node/retrieve-by-sandbox.js [alias-sandbox] [--config archivo]');
  }
  const [alias] = positionals;
  const listPath = values.config;

  const root = process.cwd();
  let targetOrg = alias;
  if (targetOrg === undefined) {
    const { SF_PROJECT_NAME: name, SF_ENV: environment } = parseEnv(
      await readFile(join(root, '.env'), 'utf8'),
    );
    if (!/^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(name ?? '')) {
      throw new Error('Configura SF_PROJECT_NAME en .env.');
    }
    targetOrg = `${name}-${environment}`;
  }
  const match = /^[a-zA-Z0-9][a-zA-Z0-9-]*-(dev|uat)$/.exec(targetOrg);
  if (!match) throw new Error(`El alias ${targetOrg} debe terminar en -dev o -uat.`);

  const components = new Set();
  const config = await readFile(listPath, 'utf8').catch(error => {
    if (error.code !== 'ENOENT') throw error;
    throw new Error([
      `No se encontró el listado de componentes: ${listPath}`,
      `Copia sandbox/retrieve-by-sandbox-config.example a ${listPath} o crea ese archivo de texto.`,
      'Agrega un componente por línea con el formato Tipo:NombreAPI y vuelve a ejecutar el script desde la raíz del proyecto SFDX.',
    ].join('\n'));
  });
  const lines = config.split(/\r?\n/);
  for (const [index, line] of lines.entries()) {
    const component = line.trim();
    if (!component || component.startsWith('#')) continue;
    if (!/^(CustomMetadata|NamedCredential|ExternalCredential):[\w.]+$/.test(component)) {
      throw new Error(`${listPath}:${index + 1}: se requiere un tipo admitido y un nombre API exacto (Tipo:NombreAPI).`);
    }
    components.add(component);
  }
  if (!components.size) {
    throw new Error(`No hay componentes en ${listPath}. Agrega al menos una línea Tipo:NombreAPI sin el prefijo #.`);
  }

  const check = spawnSync('sf', [
    'data', 'query', '--target-org', targetOrg, '--json',
    '--query', 'SELECT IsSandbox FROM Organization',
  ], { cwd: root, encoding: 'utf8' });
  if (check.error) throw check.error;
  if (check.status !== 0) {
    throw new Error(check.stderr?.trim() || check.stdout?.trim() || 'No se pudo comprobar la org.');
  }
  if (JSON.parse(check.stdout).result?.records?.[0]?.IsSandbox !== true) {
    throw new Error(`El alias ${targetOrg} debe apuntar a un sandbox Salesforce.`);
  }

  const destination = `sandbox/${match[1]}/force-app/main/default`;
  const args = [
    'project', 'retrieve', 'start', '--target-org', targetOrg,
    '--output-dir', destination, '--ignore-conflicts',
  ];
  for (const component of components) args.push('--metadata', component);

  console.error(`Descargando ${components.size} componente(s) de ${targetOrg} a ${destination}/.`);
  const result = spawnSync('sf', args, { cwd: root, stdio: 'inherit' });
  if (result.error) throw result.error;
  process.exitCode = result.status ?? 1;
}

main().catch(error => {
  console.error(error.message);
  process.exitCode = 1;
});
