import { ViDataReader } from '../vi-data-reader';
import { IObjectFactory, TypeGroup, VCTPObjectBase } from './vctp-object-base';
import { ViVersion } from '../vi-version';
import { VCTPClientRef } from './vctp-client-ref';
import { VCTPType } from './vctp-types';

export class VCTPObjectBlock extends VCTPObjectBase {
  public blockSize = 0;
  public repeatCount = 0;

  public parse(reader: ViDataReader, version: ViVersion, factory: IObjectFactory) {
    if (this.type === VCTPType.RepeatedBlock) {
      this.repeatCount = reader.readUInt32('vctp-block.repeat-count');
      const index = reader.readVarSizeNumber('vctp-block.client-index');
      this.children.push(new VCTPClientRef(index, factory.resolveObjectByIndex(index), 0));
    } else if (this.type === VCTPType.TypeBlock) {
      const index = reader.readVarSizeNumber('vctp-block.client-index');
      this.children.push(new VCTPClientRef(index, factory.resolveObjectByIndex(index), 0));
    } else {
      this.blockSize = reader.readUInt32('vctp-block.size');
      if (this.type === VCTPType.AlignedBlock) {
        const index = reader.readVarSizeNumber('vctp-block.client-index');
        this.children.push(new VCTPClientRef(index, factory.resolveObjectByIndex(index), 0));
      }
    }

    this.paresLabel(reader);
  }

  public get typeGroup(): TypeGroup {
    return TypeGroup.Unknown;
  }
}

