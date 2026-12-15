# @tomsoftware/vi-lib

A TypeScript library for reading and parsing LabVIEW VI files. The package
includes the VI reader, logger, and virtual file system as public entry points.

## Installation

```sh
npm install @tomsoftware/vi-lib
```

## Usage

```ts
import { ViFile, ViHeader } from '@tomsoftware/vi-lib'
import { Logger } from '@tomsoftware/vi-lib/logger'
import { ByteString, VirtualFile } from '@tomsoftware/vi-lib/virtual-fs'
```

The logger and virtual file system are included in this package; separate
`@tomsoftware/logger` or `@tomsoftware/virtual-fs` installations are not needed.
Runtime dependencies are bundled with the package.

## Inspect a VI file with Node.js

Save this as `inspect-vi.mjs` in a project where the package is installed:

```js
import { readFile } from 'node:fs/promises'
import { BufferedFile } from '@tomsoftware/vi-lib/virtual-fs'
import { ViFile, ViPassword } from '@tomsoftware/vi-lib'

const filePath = process.argv[2]

if (!filePath) {
  console.error('Usage: node inspect-vi.mjs <path-to-file.vi>')
  process.exitCode = 1
} else {
  const bytes = new Uint8Array(await readFile(filePath))
  const virtualFile = new BufferedFile(bytes, filePath)
  const vi = new ViFile(virtualFile)
  const password = new ViPassword(vi)

  console.log('VI version:', vi.version.toString())
  if (password.fileHasPassword) {
    console.log('Password hash:', password.passwordHashHex)
  } else {
    console.log('Password: not set')
  }
}
```

Run it with the path to a VI file:

```sh
node inspect-vi.mjs ./path/to/example.vi
```

Node reads the file into a `Uint8Array`; `BufferedFile` adapts those bytes to the
library's `VirtualFile` interface. The displayed value is the stored password
hash, not the original password.

## Acknowledgements

This project is based on my PHP-based *vi-explorer* and builds upon the work of
*mefistotelis* and their [*pylabview*](https://github.com/mefistotelis/pylabview)
project.

## Disclaimer

*LabVIEW*, including all names, assets, and intellectual property, is fully
owned by *National Instruments*.

This project is an independent, hobby project and is not affiliated with,
endorsed by, or supported by *National Instruments*.
