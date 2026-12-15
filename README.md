# VI-Explorer.ts
This is a web-based LabView-VI-File reader. You can open a .vi file from you disk and have a look into it's data or change thinks in it.

## Try the web app

The single-page app is already hosted and can be used without installing
anything:

<p style="text-align:center" align="center">
<a href="https://vi.hmilch.net/">🎉 run the "VI-Explorer.ts" 🎉</a>
</p>


## Use the library

The VI reader is also available as the `@tomsoftware/vi-lib` npm package. Install
it in your project with:

```sh
npm install @tomsoftware/vi-lib
```

```ts
import { ViFile } from '@tomsoftware/vi-lib'
import { Logger } from '@tomsoftware/vi-lib/logger'
import { VirtualFile } from '@tomsoftware/vi-lib/virtual-fs'
```

The logger and virtual file system are included; you do not need to install them
as separate packages.


## How to run
You need to install [Node.js](https://nodejs.org/) to compile and run this *single-page application*. To load all dependencies you need to run the command:

```
npm install
```
After that run the command:

```
npm run serve
```
to compile for development (with hot-reload mode). 

Now you can open http://localhost:8080/ with your browser and play around.


## How to Code
This is a [VUE 3](https://vuejs.org/) app using [TypeScript](https://www.typescriptlang.org/).

From [Visual Studio Code](https://code.visualstudio.com/) you can just press `CTRL-SHIFT-B` to start *serve* and `F5` to open your browser for debugging.

Have a look at the Unit-Tests. They describe how the vi-format is accessed:

```
npm run test:unit
```

To fix the coding-style-guild you can run:
```
npm run lint --fix
```

## Standalone npm package

The logger, virtual file system, and VI reader are developed as separate workspace
projects, then built as one package with three ESM entry points:

```sh
pnpm install
pnpm build:package
```

The self-contained npm package (JavaScript and TypeScript declarations) is created
in `dist/npm-package/`. The build verifies the export targets and installs the
packed tarball in a temporary external project to check both runtime imports and
TypeScript declarations. `fflate` is bundled, so consumers do not need to install
any additional runtime dependencies.

Consumers can import from:

```ts
import { ViFile } from '@tomsoftware/vi-lib'
import { Logger } from '@tomsoftware/vi-lib/logger'
import { VirtualFile } from '@tomsoftware/vi-lib/virtual-fs'
```

The GitHub Actions workflow uploads the package directory as the
`tomsoftware-vi-lib` artifact. On pushes to `main`, it stages the built package
with `npm stage publish` for review. Review and approve it from npm's **Staged
Packages** page (or with `npm stage approve <stage-id>`) to make it publicly
available. Staged publishing requires npm CLI 11.15.0 or later and 2FA approval
by a maintainer.

The separate `Build example web UI` workflow builds the Vue app starting at
`src/main.ts` (which mounts `src/app.vue`) and uploads the static site as the
`vi-explorer-web-ui` artifact.

The package build may include a `http-file-provider-*.js` file at its root.
Vite emits this shared chunk because both the main entry point and the
`virtual-fs` entry point use the HTTP file provider; it is part of the package,
not an additional dependency or public entry point.

-----
## Disclaimer
LabView is a registered trademark of [National Instruments](https://www.ni.com) and I'm not affiliated with it. This is just a hobby-project.

