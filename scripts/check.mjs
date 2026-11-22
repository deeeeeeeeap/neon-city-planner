import { readdir } from 'node:fs/promises';
import { spawnSync } from 'node:child_process';
import { join } from 'node:path';
for (const dir of ['public', 'server', 'scripts', '.']) {
    const files = await readdir(dir, { recursive: dir !== '.', withFileTypes: true });
    for (const f of files) {
        if (!f.isFile() || !(/\.m?js$/).test(f.name))
            continue;
        const file = join(f.parentPath ?? f.path, f.name), result = spawnSync(process.execPath, ['--check', file], { stdio: 'inherit' });
        if (result.status !== 0)
            process.exit(result.status ?? 1);
    }
}
console.log('Worker, browser modules and build scripts: syntax OK.');
