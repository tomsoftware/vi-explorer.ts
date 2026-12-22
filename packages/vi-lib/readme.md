# @tomsoftware/vi-lib

A TypeScript library for reading and parsing LabVIEW VI files. The package
exports the VI reader, logger, and virtual file system through one public entry
point. 

The library aims to be compatible with all LabVIEW versions starting from 8.6 to now.


## Installation

```sh
npm install @tomsoftware/vi-lib
```


## Usage

```ts
import {
  ViFile, ViHeader, Logger, ByteString, VirtualFile
} from '@tomsoftware/vi-lib'
```

The logger and virtual file system are included in this package; separate
`@tomsoftware/logger` or `@tomsoftware/virtual-fs` installations are not needed.
Runtime dependencies are bundled with the package.


## Inspect a VI file with Node.js

Save this as `inspect-vi.mjs` in a project where the package is installed:

```js
import { readFile } from 'node:fs/promises'
import { BufferedFile, ViFile, ViPassword } from '@tomsoftware/vi-lib'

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


## Bug Reports and Issues

If you encounter bugs, compatibility problems, or unexpected behavior, please report them via GitHub Issues.

Feedback and contributions are welcome!


## Acknowledgements

This project is based on my PHP-based *vi-explorer* (php-version) and builds upon the 
work of *mefistotelis* and their [*pylabview*](https://github.com/mefistotelis/pylabview)
project.


## Disclaimer

*LabVIEW*, including all names, assets, and intellectual property, is fully
owned by *National Instruments*.

This project is an independent, hobby project and is not affiliated with,
endorsed by, or supported by *National Instruments*.
