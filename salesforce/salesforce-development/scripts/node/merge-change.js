/**
 * Integra una rama en main y registra la sincronización desde PRD.
 *
 * node scripts/node/merge-change.js <feature/nombre|hotfix/nombre>
 * node scripts/node/merge-change.js <feature/nombre|hotfix/nombre> --sync-prd
 *
 * Antes de ejecutar un comando de Git que cambie ramas, el índice o archivos,
 * valida todo lo necesario y se detiene si algo no está listo. La rama del
 * cambio puede existir solo en local o también en GitHub; si existe en ambos
 * lados, las dos deben apuntar al mismo commit.
 *
 * Guarda el avance en .tmp/<nombre>/merge/ (features) o en
 * .tmp/hotfix/<nombre>/merge/ (hotfixes). Si un paso falla, muestra el mensaje
 * de Git y qué hacer; al volver a ejecutar el mismo comando continúa desde ese
 * punto. El archivo de avance se elimina cuando el proceso termina.
 */
'use strict';
const { spawnSync } = require('node:child_process');
const { existsSync } = require('node:fs');
const { mkdir, readFile, realpath, rm, rmdir, writeFile } = require('node:fs/promises');
const { dirname, isAbsolute, join, relative, resolve, sep } = require('node:path');
const { createInterface } = require('node:readline');
const util = require('node:util');

const SCRIPT = 'node scripts/node/merge-change.js';
const USAGE = `Uso: ${SCRIPT} <feature/nombre|hotfix/nombre> [--sync-prd]`;
const MAX_LIST = 20;

class Stop extends Error {
  constructor(message, { native = '', detail = [], help = [] } = {}) {
    super(message);
    this.native = native;
    this.detail = Array.isArray(detail) ? detail : [detail];
    this.help = help;
  }
}

// ---------------------------------------------------------------- Consola

const out = {
  section: title => console.log(`\n=== ${title} ===`),
  ok: text => console.log(`  [OK] ${text}`),
  info: text => console.log(`  [..] ${text}`),
  warn: text => console.log(`  [AVISO] ${text}`),
  list(items) {
    for (const item of items.slice(0, MAX_LIST)) console.log(`         - ${item}`);
    if (items.length > MAX_LIST) console.log(`         ... y ${items.length - MAX_LIST} más`);
  },
};

function quote(arg) {
  return /[\s"]/.test(arg) ? `"${arg.replace(/"/g, '\\"')}"` : arg;
}

function show(args) {
  return `git ${args.map(quote).join(' ')}`;
}

function short(sha) {
  return sha.slice(0, 12);
}

function report(error) {
  if (!(error instanceof Stop)) {
    console.error(`\n[ERROR] Error inesperado del script: ${error.message}`);
    return;
  }
  console.error(`\n[ERROR] ${error.message}`);
  if (error.native) {
    console.error('  Mensaje de Git:');
    for (const line of error.native.split(/\r?\n/)) console.error(`    ${line}`);
  }
  const detail = error.detail.filter(Boolean);
  if (detail.length) {
    console.error('  Detalle:');
    for (const line of detail.slice(0, MAX_LIST)) console.error(`    ${line}`);
    if (detail.length > MAX_LIST) console.error(`    ... y ${detail.length - MAX_LIST} más`);
  }
  if (error.help.length) {
    console.error('  Qué hacer:');
    error.help.forEach((line, index) => console.error(`    ${index + 1}. ${line}`));
  }
}

function confirm(question) {
  if (!process.stdin.isTTY) return Promise.resolve();
  return new Promise((resolvePrompt, reject) => {
    const prompt = createInterface({ input: process.stdin, output: process.stdout });
    prompt.on('SIGINT', () => {
      prompt.close();
      reject(new Stop('Cancelado. No se ejecutó ningún comando de Git que cambie el repositorio.'));
    });
    prompt.question(`  ${question}\n  Presiona Enter para continuar o Ctrl+C para cancelar. `, () => {
      prompt.close();
      resolvePrompt();
    });
  });
}

// ---------------------------------------------------------------- Git

function spawnGit(args, stdio) {
  const result = spawnSync('git', args, { encoding: 'utf8', stdio });
  if (result.error) {
    throw new Stop('No se pudo ejecutar Git.', {
      native: result.error.message,
      help: ['Instala Git o agrégalo al PATH y abre una terminal nueva.'],
    });
  }
  return result;
}

/** Consulta de solo lectura: no muestra nada y devuelve el resultado. */
function git(...args) {
  const result = spawnGit(args, ['ignore', 'pipe', 'pipe']);
  return { ok: result.status === 0, status: result.status, stdout: result.stdout, stderr: result.stderr.trim() };
}

/** Consulta de solo lectura que debe funcionar; si falla, detiene el script. */
function read(args, message, help) {
  const result = git(...args);
  if (!result.ok) {
    throw new Stop(message ?? `Falló ${show(args)}.`, {
      native: result.stderr,
      help: help ?? ['Revisa el mensaje de Git y vuelve a ejecutar el script.'],
    });
  }
  return result.stdout.trimEnd();
}

function names(...args) {
  return read(args).split('\0').filter(Boolean);
}

function lines(...args) {
  return read(args).split('\n').filter(Boolean);
}

function revision(ref) {
  const result = git('rev-parse', '--verify', '--quiet', `${ref}^{commit}`);
  return result.ok ? result.stdout.trim() : null;
}

function isAncestor(ancestor, descendant) {
  const result = git('merge-base', '--is-ancestor', ancestor, descendant);
  if (result.status > 1) {
    throw new Stop(`No se pudo comparar ${short(ancestor)} con ${short(descendant)}.`, { native: result.stderr });
  }
  return result.status === 0;
}

function counts(left, right) {
  const [onlyLeft, onlyRight] = read(['rev-list', '--left-right', '--count', `${left}...${right}`]).split(/\s+/).map(Number);
  return { onlyLeft, onlyRight };
}

function currentBranch() {
  return read(['branch', '--show-current']);
}

function gitPath(name) {
  return read(['rev-parse', '--git-path', name]);
}

function stagedFiles() {
  return names('diff-index', '--cached', '--no-renames', '--name-only', '-z', 'HEAD', '--');
}

function unmergedFiles() {
  return names('diff', '--name-only', '--diff-filter=U', '-z');
}

function statusLine() {
  const [branch, ...changes] = read(['status', '--porcelain=v1', '--branch', '--untracked-files=all']).split('\n');
  const pending = changes.filter(Boolean);
  const unmerged = pending.filter(line => /^(DD|AU|UD|UA|DU|AA|UU)/.test(line)).length;
  let text = `rama ${branch.replace(/^## /, '')} | `;
  text += pending.length ? `${pending.length} archivo(s) con cambios` : 'sin cambios pendientes';
  if (unmerged) text += `, ${unmerged} con conflictos`;
  return text;
}

/** Ejecuta un comando que cambia el repositorio y muestra su salida tal cual. */
function execute(args) {
  console.log(`  $ ${show(args)}`);
  const result = spawnGit(args, ['inherit', 'inherit', 'pipe']);
  const stderr = result.stderr ?? '';
  if (stderr.trim()) process.stderr.write(stderr.endsWith('\n') ? stderr : `${stderr}\n`);
  return { ok: result.status === 0, status: result.status, stderr: stderr.trim() };
}

// ---------------------------------------------------------------- Avance en .tmp

function stateLocation(root, change, action) {
  const folder = change.startsWith('hotfix/') ? change : change.slice('feature/'.length);
  const file = action === 'sync' ? 'estado-sync-prd.json' : 'estado-integracion.json';
  return {
    path: join(root, '.tmp', ...folder.split('/'), 'merge', file),
    display: `.tmp/${folder}/merge/${file}`,
  };
}

async function loadState(location) {
  try {
    return JSON.parse(await readFile(location.path, 'utf8'));
  } catch (error) {
    if (error.code === 'ENOENT') return null;
    throw new Stop(`No se pudo leer el archivo de avance ${location.display}.`, {
      native: error.message,
      help: [`Si el archivo está dañado, bórralo y vuelve a ejecutar el script: Remove-Item "${location.display}"`],
    });
  }
}

async function saveState(location, state) {
  state.actualizado = new Date().toISOString();
  await mkdir(dirname(location.path), { recursive: true });
  await writeFile(location.path, `${JSON.stringify(state, null, 2)}\n`);
}

async function clearState(location) {
  await rm(location.path, { force: true });
  try {
    await rmdir(dirname(location.path));
  } catch {
    // La carpeta tiene otros archivos: se conserva.
  }
}

function describePrevious(state, location) {
  out.section('Intento anterior');
  out.info(`Archivo de avance: ${location.display}`);
  if (state.fallo) {
    const step = state.pasos?.find(item => item.id === state.fallo.paso);
    out.info(`Se detuvo en "${step?.titulo ?? state.fallo.paso}" (${state.fallo.fecha}).`);
  }
}

function conflictHelp(resume, location) {
  return [
    'Abre cada archivo de la lista y resuelve las marcas <<<<<<<, ======= y >>>>>>>.',
    'Si Git dice que el archivo se borró en un lado (modify/delete), usa git rm <archivo> para aceptar el borrado o git add <archivo> para conservarlo.',
    'Agrega cada archivo resuelto: git add <archivo>',
    `Vuelve a ejecutar: ${resume}  (el script valida la resolución y crea el commit).`,
    `Para abandonar la integración y dejar main como estaba: git reset --merge y luego borra ${location.display}.`,
  ];
}

function gitHints(stderr) {
  const hints = [];
  if (/would be overwritten/i.test(stderr)) {
    hints.push('Git no quiere sobrescribir archivos locales (los lista el mensaje). Muévelos fuera del proyecto o bórralos si no los necesitas.');
  }
  if (/fast-forward/i.test(stderr)) {
    hints.push('main local y origin/main se separaron. Revísalos con: git log --oneline --graph main origin/main');
  }
  if (/hook/i.test(stderr)) {
    hints.push('Falló un hook de Git. Corrige lo que indica el mensaje.');
  }
  if (/gpg|sign/i.test(stderr)) {
    hints.push('Falló la firma del commit. Revisa tu configuración de firma (gpg o SSH).');
  }
  return hints;
}

const FAILURES = {
  'cambiar-main': ({ stderr }) => ({
    message: 'No se pudo cambiar a main.',
    help: [...gitHints(stderr), 'Corrige la causa y vuelve a ejecutar el script; se validará todo de nuevo.'],
  }),
  'avanzar-main': ({ stderr }) => ({
    message: 'No se pudo avanzar main hasta origin/main.',
    help: [...gitHints(stderr), 'Corrige la causa y vuelve a ejecutar el script; se validará todo de nuevo.'],
  }),
  squash: ({ stderr }, { resume, location }) => {
    const unmerged = unmergedFiles();
    if (unmerged.length) {
      return {
        message: 'El squash dejó conflictos que debes resolver a mano.',
        estado: 'conflictos',
        detail: unmerged,
        help: conflictHelp(resume, location),
      };
    }
    return {
      message: 'El squash falló.',
      help: [...gitHints(stderr), 'Corrige la causa y vuelve a ejecutar el script; se validará todo de nuevo.'],
    };
  },
  commit: ({ stderr }, { resume }) => ({
    message: 'No se pudo crear el commit de integración.',
    help: [
      ...gitHints(stderr),
      'Los cambios del squash siguen preparados en main; no los descartes.',
      `Corrige la causa y vuelve a ejecutar: ${resume}  (el script retoma desde el commit).`,
    ],
  }),
  preparar: ({ stderr }, { resume }) => ({
    message: 'No se pudieron preparar los archivos del retrieve.',
    help: [...gitHints(stderr), `Corrige la causa y vuelve a ejecutar: ${resume}`],
  }),
  'commit-sync': ({ stderr }, { resume }) => ({
    message: 'No se pudo crear el commit de sincronización.',
    help: [
      ...gitHints(stderr),
      'Los archivos del retrieve siguen preparados; no los descartes.',
      `Corrige la causa y vuelve a ejecutar: ${resume}`,
    ],
  }),
};

/** Ejecuta los pasos pendientes del avance, guardándolo después de cada uno. */
async function runSteps(location, state, resume) {
  const total = state.pasos.length;
  for (const [index, step] of state.pasos.entries()) {
    if (step.estado === 'hecho') continue;
    out.section(`Paso ${index + 1}/${total}: ${step.titulo}`);
    step.estado = 'en curso';
    await saveState(location, state);

    const result = execute(step.args);
    if (!result.ok) {
      const failure = FAILURES[step.id](result, { resume, location });
      step.estado = failure.estado ?? 'fallido';
      state.fallo = { paso: step.id, codigo: result.status, error: result.stderr, fecha: new Date().toISOString() };
      await saveState(location, state);
      console.log(`  [ERROR] Git terminó con código ${result.status}.`);
      console.log(`  Estado: ${statusLine()}`);
      throw new Stop(failure.message, {
        native: result.stderr,
        detail: failure.detail,
        help: [...failure.help, `Avance guardado en ${location.display}.`],
      });
    }

    step.estado = 'hecho';
    delete state.fallo;
    await saveState(location, state);
    out.ok('Correcto');
    console.log(`  Estado: ${statusLine()}`);
  }
}

function printPlan(steps) {
  out.section('Comandos que se ejecutarán');
  steps.forEach((step, index) => console.log(`  ${index + 1}. ${step.titulo}\n     ${show(step.args)}`));
}

// ---------------------------------------------------------------- Validaciones

async function projectContext(change) {
  const top = read(['rev-parse', '--show-toplevel'], 'Esta carpeta no está dentro de un repositorio Git.', [
    'Abre la terminal en la raíz del proyecto Salesforce DX y vuelve a ejecutar el comando.',
  ]);
  const root = await realpath(top);
  const cwd = await realpath(process.cwd());
  const same = process.platform === 'win32' ? root.toLowerCase() === cwd.toLowerCase() : root === cwd;
  if (!same) {
    throw new Stop('El comando no se ejecutó desde la raíz del proyecto.', {
      help: [`Cambia a la raíz y vuelve a ejecutarlo: cd "${root}"`],
    });
  }
  let project;
  try {
    project = JSON.parse(await readFile('sfdx-project.json', 'utf8'));
  } catch (error) {
    throw new Stop('No se pudo leer sfdx-project.json.', {
      native: error.message,
      help: ['Ejecuta el script desde la raíz de un proyecto Salesforce DX con un sfdx-project.json válido.'],
    });
  }
  if (!Array.isArray(project.packageDirectories) || !project.packageDirectories.length) {
    throw new Stop('sfdx-project.json no declara packageDirectories.', {
      help: ['Agrega al menos un directorio de paquetes en packageDirectories.'],
    });
  }
  return { root, project, change };
}

function checkIdentity() {
  const values = {};
  for (const key of ['user.name', 'user.email']) {
    const result = git('config', key);
    values[key] = result.ok ? result.stdout.trim() : '';
    if (!values[key]) {
      const example = key === 'user.name' ? 'Tu Nombre' : 'tu.correo@empresa.com';
      throw new Stop(`Git no tiene configurado ${key}; el commit fallaría.`, {
        help: [`Configúralo: git config --global ${key} "${example}"`, 'Luego vuelve a ejecutar el script.'],
      });
    }
  }
  out.ok(`Identidad para commits: ${values['user.name']} <${values['user.email']}>`);
}

function checkTmpIgnored(location) {
  const result = git('check-ignore', '-q', '--no-index', location.display);
  if (result.status === 1) {
    throw new Stop('.tmp/ no está ignorado por Git.', {
      help: [
        'Agrega la línea .tmp/ al archivo .gitignore del proyecto y haz commit de ese cambio.',
        'El script guarda su avance en .tmp/ y esa carpeta no debe entrar en los commits.',
      ],
    });
  }
  if (result.status !== 0) {
    throw new Stop('No se pudo comprobar si .tmp/ está ignorado.', { native: result.stderr });
  }
  out.ok('.tmp/ está ignorado por Git');
}

function checkNoOperation() {
  const operations = [
    ['MERGE_HEAD', 'un merge', 'git merge --abort'],
    ['CHERRY_PICK_HEAD', 'un cherry-pick', 'git cherry-pick --abort'],
    ['REVERT_HEAD', 'un revert', 'git revert --abort'],
    ['rebase-merge', 'un rebase', 'git rebase --abort'],
    ['rebase-apply', 'un rebase o git am', 'git rebase --abort (o git am --abort)'],
  ];
  for (const [file, name, abort] of operations) {
    if (existsSync(gitPath(file))) {
      throw new Stop(`Hay ${name} en curso.`, {
        help: [`Termínalo (git status indica cómo) o cancélalo con ${abort}.`, 'Luego vuelve a ejecutar el script.'],
      });
    }
  }
  out.ok('No hay operaciones de Git en curso');
}

function checkSquashLeftover() {
  const squashMsg = gitPath('SQUASH_MSG');
  if (!existsSync(squashMsg)) return;
  if (unmergedFiles().length || stagedFiles().length) {
    throw new Stop('Hay un squash a medias sin archivo de avance del script.', {
      help: [
        'Termínalo con git commit, o descártalo con git reset --merge (descarta los cambios de ese squash).',
        'Luego vuelve a ejecutar el script.',
      ],
    });
  }
  throw new Stop(`Quedó el archivo ${squashMsg} de un squash anterior sin cambios.`, {
    help: [`Bórralo: Remove-Item "${squashMsg}"`, 'Luego vuelve a ejecutar el script.'],
  });
}

function checkClean() {
  const changes = lines('status', '--porcelain', '--untracked-files=all');
  if (changes.length) {
    throw new Stop('Hay cambios locales sin guardar.', {
      detail: changes,
      help: [
        'Haz commit de esos cambios en su rama o descártalos si no los necesitas.',
        'Si son archivos que no deben versionarse, agrégalos a .gitignore.',
        'Luego vuelve a ejecutar el script.',
      ],
    });
  }
  out.ok('Árbol de trabajo limpio');
}

function checkRemote() {
  const result = git('remote', 'get-url', 'origin');
  if (!result.ok) {
    throw new Stop('El repositorio no tiene el remoto origin.', {
      native: result.stderr,
      help: ['Revisa los remotos con: git remote -v', 'Agrega el de GitHub con: git remote add origin <url-del-repositorio>'],
    });
  }
  const url = result.stdout.trim();
  out.ok(`Remoto origin: ${url}`);
  return { url, ssh: /^(ssh:\/\/|[\w.-]+@[\w.-]+:)/.test(url) };
}

function fetchOrigin(remote) {
  out.info('Consultando GitHub. Este comando no cambia tus ramas ni tus archivos.');
  if (remote.ssh) out.info('Si tu llave SSH tiene frase y no está cargada en ssh-agent, Git te la pedirá ahora.');
  const args = ['fetch', '--prune', 'origin'];
  console.log(`  $ ${show(args)}`);
  const result = spawnGit(args, 'inherit');
  if (result.status === 0) {
    out.ok('Referencias de origin actualizadas');
    return;
  }
  const help = remote.ssh
    ? [
      'Si el mensaje dice "Permission denied (publickey)": tu llave no está cargada o no está registrada en GitHub. Cárgala con ssh-add y pruébala con: ssh -T git@github.com',
      'Si escribiste mal la frase de la llave, vuelve a ejecutar el script.',
    ]
    : [
      'Si el mensaje habla de autenticación: revisa tus credenciales de GitHub en el Administrador de credenciales de Windows y vuelve a intentarlo.',
    ];
  help.push(
    'Si dice "Could not resolve host" o hay un timeout: revisa tu conexión, la VPN o el proxy.',
    'Si dice "Repository not found": revisa la URL con git remote -v y que tengas acceso al repositorio.',
    'No se cambió nada en tu repositorio. Vuelve a ejecutar el script cuando lo resuelvas.',
  );
  throw new Stop('No se pudo consultar GitHub (git fetch).', { help });
}

function resolveMain() {
  const remote = revision('refs/remotes/origin/main');
  if (!remote) {
    throw new Stop('GitHub no tiene la rama main (origin/main no existe).', {
      help: ['Comprueba que origin apunte al repositorio correcto: git remote -v', 'Este script integra siempre en main.'],
    });
  }
  const local = revision('refs/heads/main');
  if (!local) {
    out.info('main no existe en local; se creará desde origin/main.');
    return { local, remote, target: remote, mode: 'crear' };
  }
  if (local === remote) {
    out.ok(`main está igualada con origin/main (${short(local)})`);
    return { local, remote, target: local, mode: 'igual' };
  }
  if (isAncestor(local, remote)) {
    out.info(`main está ${counts(local, remote).onlyRight} commit(s) atrás de origin/main; se avanzará con fast-forward.`);
    return { local, remote, target: remote, mode: 'avanzar' };
  }
  if (isAncestor(remote, local)) {
    const pending = lines('log', '--oneline', '--no-decorate', `${remote}..${local}`);
    out.warn(`main tiene ${pending.length} commit(s) que aún no están en GitHub; se integrará encima de ellos:`);
    out.list(pending);
    return { local, remote, target: local, mode: 'adelante' };
  }
  const { onlyLeft, onlyRight } = counts(local, remote);
  throw new Stop('main local y origin/main se separaron.', {
    detail: `main tiene ${onlyLeft} commit(s) que no están en GitHub y GitHub tiene ${onlyRight} que no están en tu main.`,
    help: [
      'Revisa ambos lados con: git log --oneline --graph main origin/main',
      'Actualiza main conservando tus commits: git switch main y luego git pull --rebase origin main (resuelve conflictos si aparecen).',
      'Publica main si corresponde (git push origin main) y vuelve a ejecutar el script.',
    ],
  });
}

function resolveSource(change) {
  const local = revision(`refs/heads/${change}`);
  const remote = revision(`refs/remotes/origin/${change}`);
  if (!local && !remote) {
    throw new Stop(`La rama ${change} no existe ni en local ni en GitHub.`, {
      help: ['Revisa el nombre con: git branch -a', 'El nombre debe coincidir exactamente, en minúsculas.'],
    });
  }
  if (local && remote && local !== remote) {
    const { onlyLeft, onlyRight } = counts(local, remote);
    const help = [];
    if (onlyLeft && !onlyRight) {
      help.push(`Tu rama local tiene ${onlyLeft} commit(s) que no están en GitHub. Súbelos: git push origin ${change}`);
    } else if (!onlyLeft && onlyRight) {
      help.push(`GitHub tiene ${onlyRight} commit(s) que no están en tu rama local. Actualízala: git switch ${change} y luego git pull --ff-only`);
    } else {
      help.push(
        `Las ramas se separaron: la local tiene ${onlyLeft} commit(s) propios y la de GitHub ${onlyRight}.`,
        `Revísalas con: git log --oneline --graph ${change} origin/${change}`,
        `Une ambos lados en ${change} (git switch ${change} y git pull) y súbela con git push.`,
      );
    }
    help.push('Luego vuelve a ejecutar el script.');
    throw new Stop(`La rama local ${change} y origin/${change} no están igualadas.`, {
      detail: [`local:  ${short(local)}`, `GitHub: ${short(remote)}`],
      help,
    });
  }
  if (local && remote) {
    out.ok(`${change} está igualada en local y en GitHub (${short(local)})`);
    return { sha: local, ubicacion: 'local y GitHub' };
  }
  if (local) {
    out.warn(`${change} solo existe en local (${short(local)}); se integrará la rama local.`);
    return { sha: local, ubicacion: 'local' };
  }
  out.ok(`${change} solo existe en GitHub (${short(remote)}); se integrará origin/${change}.`);
  return { sha: remote, ubicacion: 'GitHub' };
}

function findCommit(ref, ...patterns) {
  const args = ['log', '-1', '--format=%h %s', '--all-match'];
  for (const pattern of patterns) args.push('--grep', pattern);
  return read([...args, ref, '--']).trim();
}

function predictSquash(target, source) {
  const result = git('merge-tree', '--write-tree', '--name-only', '-X', 'theirs', target, source);
  if (result.status !== 0 && result.status !== 1) {
    throw new Stop('No se pudo simular el squash.', {
      native: result.stderr,
      help: ['Comprueba que tu Git sea 2.38 o posterior con git --version y actualízalo si hace falta.'],
    });
  }
  const [tree, ...rest] = result.stdout.split('\n');
  const end = rest.indexOf('');
  const conflicts = result.status === 1 ? rest.slice(0, end === -1 ? rest.length : end).filter(Boolean) : [];
  return { tree: tree.trim(), conflicts };
}

function ignoredCollisions(transitions) {
  const tracked = new Set(names('ls-files', '-z'));
  const added = transitions
    .filter(([from, to]) => from !== to)
    .flatMap(([from, to]) => names('diff', '--name-only', '--no-renames', '--diff-filter=A', '-z', from, to));
  return [...new Set(added)].filter(file => !tracked.has(file) && existsSync(file));
}

function packagePaths(root, project) {
  const directories = project.packageDirectories.map(({ path }) => {
    if (typeof path !== 'string' || !path) {
      throw new Stop('Un directorio de paquetes no tiene ruta en sfdx-project.json.', {
        help: ['Revisa packageDirectories: cada elemento necesita "path".'],
      });
    }
    const directory = relative(root, resolve(root, path));
    if (isAbsolute(path) || !directory || directory.split(sep).some(part => ['..', '.git', '.tmp'].includes(part))) {
      throw new Stop(`El directorio de paquetes ${path} no está dentro del proyecto.`, {
        help: ['Usa rutas relativas dentro del proyecto en packageDirectories.'],
      });
    }
    return directory.split(sep).join('/');
  });
  return [...new Set(directories)].filter(directory => (
    existsSync(directory) || read(['--literal-pathspecs', 'ls-files', '--', directory])
  ));
}

async function prdAlias() {
  if (typeof util.parseEnv !== 'function') return null;
  try {
    const { SF_PROJECT_NAME: name } = util.parseEnv(await readFile('.env', 'utf8'));
    return /^[a-zA-Z0-9][a-zA-Z0-9-]*$/.test(name ?? '') ? `${name}-prd` : null;
  } catch {
    return null;
  }
}

async function nextSteps(change) {
  const alias = await prdAlias();
  out.section('Siguientes pasos');
  if (!existsSync('manifest/package.xml')) {
    out.warn('Prepara manifest/package.xml con los metadatos del proyecto que quieras recuperar.');
  }
  if (!alias) out.warn('No encontré SF_PROJECT_NAME en .env; reemplaza <proyecto> por el nombre del proyecto.');
  console.log('  1. Cuando el cambio esté desplegado en PRD, recupera los metadatos:');
  console.log(`     sf project retrieve start --manifest manifest/package.xml --target-org ${alias ?? '<proyecto>-prd'}`);
  console.log('  2. Revisa los cambios del retrieve y guárdalos con:');
  console.log(`     ${SCRIPT} ${change} --sync-prd`);
}

// ---------------------------------------------------------------- Integración

async function finishSquash(ctx, location, state, resume) {
  out.section('Validaciones para completar la integración');
  if (currentBranch() !== 'main') {
    throw new Stop('Para completar la integración debes estar en main.', {
      help: ['Cambia a main: git switch main', `Luego vuelve a ejecutar: ${resume}`],
    });
  }
  out.ok('Estás en main');
  const unmerged = unmergedFiles();
  if (unmerged.length) {
    throw new Stop('Todavía hay archivos con conflictos.', { detail: unmerged, help: conflictHelp(resume, location) });
  }
  out.ok('Sin conflictos pendientes');
  const unstaged = names('diff', '--name-only', '-z');
  const untracked = names('ls-files', '--others', '--exclude-standard', '-z');
  if (unstaged.length || untracked.length) {
    throw new Stop('Hay archivos modificados que no agregaste al commit.', {
      detail: [...unstaged, ...untracked.map(file => `${file} (nuevo)`)],
      help: [
        'Si forman parte de la resolución, agrégalos: git add <archivo>',
        'Si no corresponden, descártalos: git restore <archivo> (modificados) o bórralos (nuevos).',
        `Luego vuelve a ejecutar: ${resume}`,
      ],
    });
  }
  out.ok('Todos los cambios están preparados');
  checkIdentity();

  const staged = stagedFiles();
  if (!staged.length) {
    out.warn('La resolución no dejó cambios frente a main; no hay nada que guardar.');
    await rm(gitPath('SQUASH_MSG'), { force: true });
    out.ok('Se eliminó el mensaje de squash sobrante');
    await clearState(location);
    out.ok(`Archivo de avance eliminado (${location.display})`);
    return nextSteps(ctx.change);
  }
  out.ok(`${staged.length} archivo(s) preparados para el commit`);

  for (const step of state.pasos) {
    if (step.id !== 'commit') step.estado = 'hecho';
  }
  await runSteps(location, state, resume);
  return completeIntegration(ctx, location);
}

async function completeIntegration(ctx, location) {
  out.section('Integración completada');
  out.ok(`Commit: ${read(['log', '-1', '--oneline', '--no-decorate'])}`);
  await clearState(location);
  out.ok(`Archivo de avance eliminado (${location.display})`);
  return nextSteps(ctx.change);
}

async function integrate(ctx) {
  const { change, root } = ctx;
  const location = stateLocation(root, change, 'integrar');
  const resume = `${SCRIPT} ${change}`;
  const message = `Integra ${change}`;
  const previous = await loadState(location);

  if (previous) {
    describePrevious(previous, location);
    if (existsSync(gitPath('SQUASH_MSG')) || unmergedFiles().length) {
      return finishSquash(ctx, location, previous, resume);
    }
    const done = previous.origen?.sha && findCommit('HEAD', `^${message}$`, `^Origen: ${previous.origen.sha}$`);
    if (done) {
      out.ok(`El commit de integración ya existe: ${done}`);
      await clearState(location);
      out.ok(`Archivo de avance eliminado (${location.display})`);
      return nextSteps(change);
    }
    out.info('No quedaron cambios a medias del intento anterior; se valida todo de nuevo.');
  }

  out.section(`Validaciones para integrar ${change}`);
  checkIdentity();
  checkTmpIgnored(location);
  checkNoOperation();
  checkSquashLeftover();
  checkClean();
  const remote = checkRemote();
  fetchOrigin(remote);
  const main = resolveMain();
  const source = resolveSource(change);
  const origin = `Origen: ${source.sha}`;

  const integrated = findCommit(main.target, `^${message}$`, `^${origin}$`);
  if (integrated) {
    out.ok(`Esta revisión de ${change} ya está integrada en main: ${integrated}`);
    if (previous) await clearState(location);
    return nextSteps(change);
  }
  if (isAncestor(source.sha, main.target)) {
    out.ok(`${change} ya está contenida en main; no hay nada que integrar.`);
    if (previous) await clearState(location);
    return nextSteps(change);
  }

  const prediction = predictSquash(main.target, source.sha);
  if (!prediction.conflicts.length && prediction.tree === read(['rev-parse', `${main.target}^{tree}`])) {
    out.ok(`${change} no aporta cambios frente a main; no hay nada que integrar.`);
    if (previous) await clearState(location);
    return nextSteps(change);
  }
  out.ok('Simulación del squash completada sin cambiar archivos');

  const current = currentBranch();
  const mainStart = main.local ?? main.remote;
  const collisions = ignoredCollisions([
    ...(current === 'main' ? [] : [['HEAD', mainStart]]),
    [mainStart, main.target],
    [main.target, prediction.tree],
  ]);
  if (collisions.length) {
    throw new Stop('Hay archivos ignorados que Git tendría que sobrescribir.', {
      detail: collisions,
      help: [
        'Esos archivos existen en tu carpeta, están ignorados y la integración trae versiones versionadas de ellos.',
        'Muévelos fuera del proyecto o bórralos si no los necesitas, y vuelve a ejecutar el script.',
      ],
    });
  }
  out.ok('Ningún archivo ignorado será sobrescrito');

  const base = read(['merge-base', main.target, source.sha], 'La rama y main no tienen historia en común.', [
    `Revisa que ${change} se haya creado desde main.`,
  ]);
  const inMain = new Set(names('diff', '--name-only', '--no-renames', '-z', base, main.target));
  const overlap = names('diff', '--name-only', '--no-renames', '-z', base, source.sha)
    .filter(file => inMain.has(file) && !prediction.conflicts.includes(file));
  if (overlap.length) {
    out.warn('Estos archivos cambiaron en main y en la rama. Si alguna línea choca, quedará la versión de la rama (-X theirs); revísalos después:');
    out.list(overlap);
  }
  if (prediction.conflicts.length) {
    out.warn('Estos archivos quedarán con conflictos que deberás resolver a mano:');
    out.list(prediction.conflicts);
  }

  const steps = [];
  if (current !== 'main') {
    steps.push(main.local
      ? { id: 'cambiar-main', titulo: 'Cambiar a main', args: ['switch', '--no-overwrite-ignore', 'main'] }
      : {
        id: 'cambiar-main',
        titulo: 'Crear main desde origin/main',
        args: ['switch', '--no-overwrite-ignore', '--track', '-c', 'main', 'origin/main'],
      });
  }
  if (main.mode === 'avanzar') {
    steps.push({
      id: 'avanzar-main',
      titulo: 'Avanzar main hasta origin/main',
      args: ['merge', '--ff-only', '--no-overwrite-ignore', 'origin/main'],
    });
  }
  steps.push(
    {
      id: 'squash',
      titulo: `Aplicar squash de ${change} (${source.ubicacion})`,
      args: ['merge', '--squash', '-X', 'theirs', '--no-overwrite-ignore', source.sha],
    },
    { id: 'commit', titulo: 'Crear el commit de integración', args: ['commit', '-m', message, '-m', origin] },
  );
  printPlan(steps);
  if (prediction.conflicts.length) {
    await confirm('El script se detendrá después del squash para que resuelvas los conflictos.');
  }

  const state = {
    formato: 1,
    accion: 'integrar',
    cambio: change,
    iniciado: new Date().toISOString(),
    ramaInicial: current,
    origen: { sha: source.sha, ubicacion: source.ubicacion },
    mainInicial: main.local,
    pasos: steps.map(step => ({ ...step, estado: 'pendiente' })),
  };
  await saveState(location, state);
  out.info(`Avance guardado en ${location.display}`);
  await runSteps(location, state, resume);
  return completeIntegration(ctx, location);
}

// ---------------------------------------------------------------- Sincronización con PRD

async function syncPrd(ctx) {
  const { change, root, project } = ctx;
  const location = stateLocation(root, change, 'sync');
  const resume = `${SCRIPT} ${change} --sync-prd`;
  const message = `Sincroniza metadatos desde PRD para ${change}`;
  const previous = await loadState(location);
  if (previous) describePrevious(previous, location);

  out.section(`Validaciones para guardar el retrieve de ${change}`);
  const integration = stateLocation(root, change, 'integrar');
  if (existsSync(integration.path)) {
    throw new Stop('La integración de este cambio no terminó.', {
      help: [`Complétala primero con: ${SCRIPT} ${change}`, `Su avance está en ${integration.display}.`],
    });
  }
  out.ok('No hay una integración pendiente de este cambio');
  if (currentBranch() !== 'main') {
    throw new Stop('Debes estar en main para guardar el retrieve.', {
      help: ['Cambia a main: git switch main', `Luego vuelve a ejecutar: ${resume}`],
    });
  }
  out.ok('Estás en main');
  checkNoOperation();
  if (existsSync(gitPath('SQUASH_MSG')) || unmergedFiles().length) {
    throw new Stop('Hay un squash o conflictos sin terminar en main.', {
      help: ['Termínalo con git commit o descártalo con git reset --merge.', `Luego vuelve a ejecutar: ${resume}`],
    });
  }
  checkIdentity();
  checkTmpIgnored(location);

  const paths = packagePaths(root, project);
  out.ok(`Directorios de paquetes: ${paths.join(', ') || '(ninguno existe todavía)'}`);
  const outside = stagedFiles().filter(file => !paths.some(directory => file.startsWith(`${directory}/`)));
  if (outside.length) {
    throw new Stop('Hay archivos preparados fuera de los directorios de paquetes.', {
      detail: outside,
      help: [
        'Quítalos del índice sin perder los cambios: git restore --staged <archivo>',
        'Si deben versionarse, haz su commit por separado.',
        `Luego vuelve a ejecutar: ${resume}`,
      ],
    });
  }
  out.ok('El índice solo contiene archivos de los directorios de paquetes');

  const pending = paths.length
    ? lines('--literal-pathspecs', 'status', '--porcelain', '--untracked-files=all', '--', ...paths)
    : [];
  if (!pending.length) {
    out.ok('No hay cambios del retrieve en los directorios de paquetes; no hay nada que guardar.');
    if (previous) await clearState(location);
    return;
  }
  out.ok(`${pending.length} archivo(s) del retrieve por guardar:`);
  out.list(pending.map(line => line.slice(3)));
  const others = lines('status', '--porcelain', '--untracked-files=all').length - pending.length;
  if (others > 0) out.warn(`${others} archivo(s) con cambios fuera de los directorios de paquetes no se incluirán.`);
  if (!findCommit('HEAD', `^Integra ${change}$`)) {
    out.warn(`No encontré el commit "Integra ${change}" en main. Confirma que el cambio es el correcto.`);
  }

  const steps = [
    {
      id: 'preparar',
      titulo: 'Preparar los archivos del retrieve',
      args: ['--literal-pathspecs', 'add', '-A', '--', ...paths],
    },
    { id: 'commit-sync', titulo: 'Crear el commit de sincronización', args: ['commit', '-m', message] },
  ];
  printPlan(steps);
  const state = {
    formato: 1,
    accion: 'sync-prd',
    cambio: change,
    iniciado: new Date().toISOString(),
    pasos: steps.map(step => ({ ...step, estado: 'pendiente' })),
  };
  await saveState(location, state);
  out.info(`Avance guardado en ${location.display}`);
  await runSteps(location, state, resume);

  out.section('Sincronización completada');
  out.ok(`Commit: ${read(['log', '-1', '--oneline', '--no-decorate'])}`);
  await clearState(location);
  out.ok(`Archivo de avance eliminado (${location.display})`);
  console.log('\n  Revisa los commits de main y publícalo con: git push origin main');
}

// ---------------------------------------------------------------- Inicio

async function main() {
  const [change, action, ...extra] = process.argv.slice(2);
  if (!/^(feature|hotfix)\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(change ?? '') ||
      (action !== undefined && action !== '--sync-prd') || extra.length) {
    throw new Stop('Argumentos no válidos.', {
      detail: USAGE,
      help: ['La rama debe ser feature/<nombre> o hotfix/<nombre>, en minúsculas, con números y guiones. Ejemplo: feature/mejoras-sv'],
    });
  }
  const ctx = await projectContext(change);
  console.log(`merge-change.js: ${action === '--sync-prd' ? 'guardar el retrieve de PRD de' : 'integrar'} ${change}`);
  if (action === '--sync-prd') {
    await syncPrd(ctx);
  } else {
    await integrate(ctx);
  }
}

main().catch(error => {
  report(error);
  process.exitCode = 1;
});
