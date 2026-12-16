import { execFileSync } from 'node:child_process'
import { mkdir, mkdtemp, readFile, readdir, rm, writeFile } from 'node:fs/promises'
import os from 'node:os'
import path from 'node:path'
import { fileURLToPath } from 'node:url'

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..')
const packageOutput = path.join(root, 'dist/npm-package')
const privatePackageNames = [
  '@tomsoftware/logger',
  '@tomsoftware/virtual-fs'
]
const publicPackageName = '@tomsoftware/vi-lib'

function run(command, args, options = {}) {
  execFileSync(command, args, { cwd: root, stdio: 'inherit', ...options })
}

async function copyDeclarations(sourceDirectory, destinationDirectory) {
  await mkdir(destinationDirectory, { recursive: true })

  for (const entry of await readdir(sourceDirectory, { withFileTypes: true })) {
    if (entry.name === 'tests') continue

    const sourcePath = path.join(sourceDirectory, entry.name)
    const destinationPath = path.join(destinationDirectory, entry.name)

    if (entry.isDirectory()) {
      await copyDeclarations(sourcePath, destinationPath)
    } else if (
      entry.isFile() &&
      entry.name.endsWith('.d.ts') &&
      !entry.name.endsWith('.test.d.ts')
    ) {
      let declaration = await readFile(sourcePath, 'utf8')
      declaration = declaration.replace(
        /((?:from\s*|import\s*\()\s*['"])(\.{1,2}\/[^'"]+)(['"])/g,
        (match, prefix, specifier, suffix) => {
          if (path.posix.extname(specifier)) return match
          return `${prefix}${specifier}.js${suffix}`
        }
      )
      for (const [privateName, packagePath] of [
        ['@tomsoftware/logger', 'logger/index.js'],
        ['@tomsoftware/virtual-fs', 'virtual-fs/index.js']
      ]) {
        const relativePath = path.relative(
          path.dirname(destinationPath),
          path.join(packageOutput, packagePath)
        ).split(path.sep).join('/')
        const modulePath = relativePath.startsWith('.')
          ? relativePath
          : `./${relativePath}`
        declaration = declaration.replaceAll(
          privateName,
          modulePath
        )
      }
      await writeFile(destinationPath, declaration)
    }
  }
}

async function copyPackageDeclarations(packageName, destinationName) {
  const sourceDirectory = path.join(root, 'packages', packageName, 'dist')
  const destinationDirectory = path.join(packageOutput, destinationName)
  await copyDeclarations(sourceDirectory, destinationDirectory)
}

async function writePackageManifest() {
  const sourceManifest = JSON.parse(
    await readFile(path.join(root, 'packages/vi-lib/package.json'), 'utf8')
  )
  const packageName = sourceManifest.name
  if (packageName !== publicPackageName) {
    throw new Error(
      `packages/vi-lib/package.json must name the public package "${publicPackageName}"; found "${packageName}"`
    )
  }

  const manifest = {
    name: packageName,
    version: sourceManifest.version,
    description: sourceManifest.description,
    type: 'module',
    main: './index.js',
    module: './index.js',
    types: './index.d.ts',
    files: ['**/*'],
    exports: {
      '.': {
        types: './index.d.ts',
        import: './index.js'
      }
    },
    author: sourceManifest.author,
    license: sourceManifest.license,
    homepage: sourceManifest.homepage,
    repository: sourceManifest.repository,
    keywords: sourceManifest.keywords,
    publishConfig: sourceManifest.publishConfig
  }

  await writeFile(
    path.join(packageOutput, 'package.json'),
    `${JSON.stringify(manifest, null, 2)}\n`
  )
  const packageReadme = await readFile(
    path.join(root, 'packages/vi-lib/readme.md'),
    'utf8'
  )
  await writeFile(path.join(packageOutput, 'README.md'), packageReadme)
}

async function verifyPackage() {
  const manifest = JSON.parse(
    await readFile(path.join(packageOutput, 'package.json'), 'utf8')
  )
  const requiredFiles = [
    'README.md',
    'index.js',
    'index.d.ts',
    'logger/index.d.ts',
    'virtual-fs/index.d.ts'
  ]

  for (const file of requiredFiles) {
    await readFile(path.join(packageOutput, file))
  }

  if (
    manifest.repository?.url !==
    'https://github.com/tomsoftware/vi-explorer.ts'
  ) {
    throw new Error(
      'Package repository URL must match the GitHub repository used for provenance'
    )
  }

  for (const exportTarget of Object.values(manifest.exports)) {
    for (const target of Object.values(exportTarget)) {
      await readFile(path.join(packageOutput, target))
    }
  }

  const javascriptFiles = []

  async function checkFiles(directory) {
    for (const entry of await readdir(directory, { withFileTypes: true })) {
      const filePath = path.join(directory, entry.name)
      if (entry.isDirectory()) {
        await checkFiles(filePath)
      } else if (/\.(?:js|json|ts)$/.test(entry.name)) {
        if (entry.name.endsWith('.js')) {
          javascriptFiles.push(path.relative(packageOutput, filePath))
        }
        const content = await readFile(filePath, 'utf8')
        for (const privateName of privatePackageNames) {
          if (content.includes(privateName)) {
            throw new Error(`Private package reference found in ${filePath}`)
          }
        }
        if (content.includes(root)) {
          throw new Error(`Monorepo path found in ${filePath}`)
        }
        if (entry.name.endsWith('.d.ts')) {
          for (const [, specifier] of content.matchAll(
            /(?:from\s*|import\s*\()\s*['"](\.{1,2}\/[^'"]+)['"]/g
          )) {
            if (specifier.endsWith('.js')) {
              const declarationPath = path.resolve(
                path.dirname(filePath),
                `${specifier.slice(0, -3)}.d.ts`
              )
              await readFile(declarationPath)
            }
          }
        }
      }
    }
  }

  await checkFiles(packageOutput)
  if (javascriptFiles.length !== 1 || javascriptFiles[0] !== 'index.js') {
    throw new Error(
      `Expected a single JavaScript entry point; found ${javascriptFiles.join(', ')}`
    )
  }
  await verifyExternalInstall()
}

async function verifyExternalInstall() {
  const temporaryDirectory = await mkdtemp(
    path.join(os.tmpdir(), 'vi-lib-package-check-')
  )

  try {
    const externalProject = path.join(temporaryDirectory, 'consumer')
    await mkdir(externalProject)
    const packed = JSON.parse(
      execFileSync(
        'npm',
        ['pack', '--json', '--pack-destination', temporaryDirectory, packageOutput],
        { cwd: root, encoding: 'utf8' }
      )
    )
    const tarball = path.join(temporaryDirectory, packed[0].filename)

    execFileSync(
      'npm',
      [
        'install',
        '--prefix',
        externalProject,
        '--no-save',
        '--ignore-scripts',
        '--no-audit',
        '--no-fund',
        tarball
      ],
      { cwd: root, stdio: 'inherit' }
    )

    await writeFile(
      path.join(externalProject, 'package.json'),
      '{"private":true,"type":"module"}\n'
    )
    await writeFile(
      path.join(externalProject, 'consumer.mjs'),
      [
        "import { ViHeader, Logger, VirtualFile } from '@tomsoftware/vi-lib';",
        'if (![ViHeader, Logger, VirtualFile].every(Boolean)) {',
        "  throw new Error('An expected public export is missing');",
        '}'
      ].join('\n')
    )
    await writeFile(
      path.join(externalProject, 'consumer.ts'),
      [
        "import { ViHeader, Logger, VirtualFile } from '@tomsoftware/vi-lib';",
        'void [ViHeader, Logger, VirtualFile];'
      ].join('\n')
    )

    execFileSync(process.execPath, ['consumer.mjs'], {
      cwd: externalProject,
      stdio: 'inherit'
    })
    execFileSync(
      path.join(root, 'node_modules/.bin/tsc'),
      [
        '--noEmit',
        '--strict',
        '--target',
        'ES2022',
        '--module',
        'NodeNext',
        '--moduleResolution',
        'NodeNext',
        'consumer.ts'
      ],
      { cwd: externalProject, stdio: 'inherit' }
    )
  } finally {
    await rm(temporaryDirectory, { recursive: true, force: true })
  }
}

await rm(packageOutput, { recursive: true, force: true })

for (const project of ['logger', 'virtual-fs', 'vi-lib']) {
  run('pnpm', [
    'exec',
    'tsc',
    '--build',
    '--force',
    `packages/${project}/tsconfig.json`
  ])
}

run('pnpm', ['exec', 'vite', 'build', '--config', 'vite.package.config.ts'])

await copyDeclarations(
  path.join(root, 'packages/vi-lib/dist'),
  packageOutput
)
await copyPackageDeclarations('logger', 'logger')
await copyPackageDeclarations('virtual-fs', 'virtual-fs')
await writePackageManifest()
await verifyPackage()

console.log(`Standalone npm package created and verified at ${packageOutput}`)
