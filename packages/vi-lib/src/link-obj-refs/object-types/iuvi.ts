import { ByteString } from '@tomsoftware/virtual-fs';
import { ViDataReader } from '../../vi-data-reader';
import { ViVersion } from '../../vi-version';
import { HeapToViLinkObject } from '../heap-to-vi-link-object';


/** real name: LinkObjIUseToVILink */
export class IUVI extends HeapToViLinkObject {
  public static readonly type = 'IUVI';

  public iuseStr: ByteString = ByteString.empty;

  public parseContainer(reader: ViDataReader, version: ViVersion) {

    if (version.compareTo(8, 2) >= 0) {
        this.parseHeapToVILinkObject(reader, version);
    }
    else {
      this.parseOffsetTypedLinkObject(reader, version);
    }

    if (version.compareTo(8, 0) >= 0) {
      this.iuseStr = reader.readBytePrefixedString('IUVI.iuseStr');
      this.alignPaddingBytes(reader, 2);
      
    }

  }
}
