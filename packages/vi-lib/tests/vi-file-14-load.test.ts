import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';
import { BufferedFile } from '@tomsoftware/virtual-fs';
import { ViFile } from '../src/vi-file';
import { ViPassword } from '../src/vi-password';

const fixturePath = fileURLToPath(new URL('../../../public/test-files/14_test-vi.vi', import.meta.url));
const vi14FileBytes = new Uint8Array(readFileSync(fixturePath));

describe('ViFile loading / basic properties - version 14', () => {
  /** Check reading basic VI file with Version 14  */
  it('loads a VI file from disk into a ViFile instance', () => {
    // create VI file buffer
    const testViFile = new BufferedFile(vi14FileBytes, 'test.vi');

    expect(testViFile.length()).toBeGreaterThan(0);

    const vi = new ViFile(testViFile);

    expect(vi).toBeInstanceOf(ViFile);

    // check version
    expect(vi.version.major).toBe(14);
    expect(vi.version.minor).toBe(0);
    expect(vi.version.compareTo(14, 0)).toBe(0);
    expect(vi.version.compareTo(14, 1)).toBeLessThan(0);
    expect(vi.version.compareTo(13, 9)).toBeGreaterThan(0);
  });

  /** Check the password calculation for a VI file with Version 14 */
  it('Check ViFile password for version 14', () => {
    const testViFile = new BufferedFile(vi14FileBytes, 'test.vi');

    const vi = new ViFile(testViFile);

    // password
    const protection = new ViPassword(vi);
    expect(protection.fileHasPassword).toBeFalsy();
    expect(protection.checkHashesAreValid()).toBeTruthy();

    const result = protection.calcHashesForPassword('');
    expect(result?.passwordHash?.toHex()).toBe('d41d8cd98f00b204e9800998ecf8427e');
  });

});
