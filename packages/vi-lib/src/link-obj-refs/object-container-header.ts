import { ByteString } from '@tomsoftware/virtual-fs';
import { ViDataReader } from '../vi-data-reader';
import { LinkObjectBase } from './link-object-base';
import { ViVersion } from '../vi-version';

export class ObjectContainerHeader extends LinkObjectBase {

  public unknown1: ByteString | null = null;
  public unknown2: Uint8Array = new Uint8Array(0);

  public parseContainer(reader: ViDataReader, version: ViVersion) {
    this.unknown1 = reader.readBytePrefixedString('object-container-header.unknown1');
    this.alignPaddingBytes(reader, 2);

    const wordCount = reader.readUInt16LE('object-container-header.wordCount');
    this.unknown2 = reader.readBytes(wordCount * 2, 'object-container-header.unknown2');  
  }
}

