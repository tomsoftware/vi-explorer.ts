import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { BufferedFile } from '@tomsoftware/virtual-fs';
import { describe, expect, it } from 'vitest';
import { ViVersion } from '../src/vi-version';
import { VCTP } from '../src/container/vctp';
import { ViFile } from '../src/vi-file';

const fixturePath = fileURLToPath(new URL('../../../public/test-files/86_test-vi_bin3.vi', import.meta.url));
const vi86FileBytes = new Uint8Array(readFileSync(fixturePath));

describe('VCTP parsing', () => {
  it('Parsing VCTP returns correct Terminal definition for 86_test-vi_bin3.vi', () => {
    // create VI file buffer
    const testViFile = new BufferedFile(vi86FileBytes, 'test.vi');

    expect(testViFile.length()).toBeGreaterThan(0);

    const vi = new ViFile(testViFile);

    const terminalTypeDef = vi.getTerminalDefinition();

    expect(terminalTypeDef.index).toBe(12);
    expect(terminalTypeDef.terminalPattern).toBe(19);
    expect(terminalTypeDef.terminalRotation).toBe(1);
    expect(terminalTypeDef.terminalFlip).toBe(0);
    expect(vi.getVCTP().toXmlForType(terminalTypeDef)).toContain("<Type index='12' type='Terminal'");
  });

});
