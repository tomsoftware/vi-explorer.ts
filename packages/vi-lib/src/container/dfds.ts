import { ViDataReader } from '../vi-data-reader';
import { ViVersion } from '../vi-version';
import { VCTP } from './vctp';
import { VCTPObjectBase } from '../vctp-parsing/vctp-object-base';
import { VCTPObjectArray } from '../vctp-parsing/vctp-object-array';
import { VCTPObjectBlock } from '../vctp-parsing/vctp-object-block';
import { VCTPObjectClusterData } from '../vctp-parsing/vctp-object-cluster-data';
import { VCTPObjectRef } from '../vctp-parsing/vctp-object-ref';
import { VCTPType } from '../vctp-parsing/vctp-types';
import { TM80, TM80TypeEntry } from './tm80';

const TMF_BIT_0 = 1 << 0;
const TMF_BIT_2 = 1 << 2;
const TMF_BIT_3 = 1 << 3;
const TMF_BIT_4 = 1 << 4;
const TMF_BIT_5 = 1 << 5;
const TMF_BIT_6 = 1 << 6;
const TMF_BIT_9 = 1 << 9;
const TMF_BIT_10 = 1 << 10;
const TMF_BIT_11 = 1 << 11;
const TMF_BIT_13 = 1 << 13;
const MAX_FILL_ITEMS = 1_000_000;
const CLASS_REFNUM_TYPE = 0x1e;
const POINTER_NUMBER_TYPES = new Set<number>([
  VCTPType.PointerNumber,
  VCTPType.PointerNumberI8,
  VCTPType.PointerNumberI16,
  VCTPType.PointerNumberI32,
  VCTPType.PointerNumberI64,
  VCTPType.PointerNumberU8,
  VCTPType.PointerNumberU16,
  VCTPType.PointerNumberU32,
  VCTPType.PointerNumberU64,
  VCTPType.PointerNumberSGL,
  VCTPType.PointerNumberDBL,
  VCTPType.PointerNumberXTP,
  VCTPType.PointerNumberCSG,
  VCTPType.PointerNumberCDB,
  VCTPType.PointerNumberCXT,
]);
const NUMBER_WIDTHS = new Map<number, number>([
  [VCTPType.NumberI8, 1], [VCTPType.NumberI16, 2], [VCTPType.NumberI32, 4], [VCTPType.NumberI64, 8],
  [VCTPType.NumberU8, 1], [VCTPType.NumberU16, 2], [VCTPType.NumberU32, 4], [VCTPType.NumberU64, 8],
  [VCTPType.NumberSGL, 4], [VCTPType.NumberDBL, 8], [VCTPType.NumberXTP, 16],
  [VCTPType.NumberCSG, 8], [VCTPType.NumberCDB, 16], [VCTPType.NumberCXT, 32],
  [VCTPType.UnitI8, 1], [VCTPType.UnitI16, 2], [VCTPType.UnitI32, 4], [VCTPType.UnitI64, 8],
  [VCTPType.UnitU8, 1], [VCTPType.UnitU16, 2], [VCTPType.UnitU32, 4], [VCTPType.UnitU64, 8],
  [VCTPType.UnitSGL, 4], [VCTPType.UnitDBL, 8], [VCTPType.UnitXTP, 16],
  [VCTPType.UnitCSG, 8], [VCTPType.UnitCDB, 16], [VCTPType.UnitCXT, 32],
]);

export interface DFDSValue {
  readonly typeId: number;
  readonly flags: number;
  readonly type: VCTPObjectBase;
  /** The original serialized DataFill bytes, including any string length prefix. */
  readonly bytes: Uint8Array;
}

/** Parses the VI's typed default-data stream using its TM80 map and VCTP types. */
export class DFDS {
  private readonly valuesByTypeId = new Map<number, DFDSValue>();

  public constructor(
    reader: ViDataReader | null,
    private readonly tm80: TM80 | null,
    private readonly vctp: VCTP | null,
    private readonly version: ViVersion,
  ) {
    if (reader == null || tm80 == null || vctp == null) {
      return;
    }

    reader.seek(0);
    for (const entry of tm80.entries) {
      if (this.hasNoDataFill(entry.flags)) {
        continue;
      }

      const type = vctp.getById(entry.typeId);
      if (type == null) {
        throw new Error(`DFDS TypeID ${entry.typeId} has no VCTP type`);
      }

      const specialCluster = this.isSpecialCluster(entry, type);
      if (!specialCluster && (entry.flags & (TMF_BIT_0 | TMF_BIT_13)) === 0) {
        continue;
      }

      const start = reader.tell();
      this.readValue(reader, type, entry.flags, specialCluster);
      const bytes = reader.getBytes(start, reader.tell() - start, 'dfds.fill');
      this.valuesByTypeId.set(entry.typeId, {
        typeId: entry.typeId,
        flags: entry.flags,
        type,
        bytes,
      });
    }
  }

  public get entries(): readonly DFDSValue[] {
    const tm80 = this.tm80;
    if (tm80 == null) {
      return [];
    }

    return tm80.entries.flatMap((entry) => {
      const value = this.getValue(entry.typeId - tm80.indexShift);
      return value == null ? [] : [value];
    });
  }

  public getValue(tdOffset: number): DFDSValue | null {
    const entry = this.tm80?.getByOffset(tdOffset);
    if (entry == null) {
      return null;
    }
    const stored = this.valuesByTypeId.get(entry.typeId);
    if (stored != null) {
      return stored;
    }
    if ((entry.flags & TMF_BIT_11) === 0) {
      return null;
    }

    const type = this.vctp?.getById(entry.typeId);
    if (type == null) {
      return null;
    }

    const bytes = this.getDefaultValueBytes(type);
    return bytes == null
      ? null
      : { typeId: entry.typeId, flags: entry.flags, type, bytes };
  }

  private hasNoDataFill(flags: number): boolean {
    return (flags & (TMF_BIT_3 | TMF_BIT_10 | TMF_BIT_11)) !== 0;
  }

  private isSpecialCluster(entry: TM80TypeEntry, type: VCTPObjectBase): boolean {
    return type.type === VCTPType.Cluster
      && (entry.flags & (TMF_BIT_2 | TMF_BIT_4 | TMF_BIT_5 | TMF_BIT_6)) !== 0;
  }

  private readValue(
    reader: ViDataReader,
    type: VCTPObjectBase,
    flags: number,
    specialCluster = false,
  ): void {
    const typeId = type.type;
    const numberWidth = NUMBER_WIDTHS.get(typeId);
    if (numberWidth != null) {
      this.skipBytes(reader, numberWidth);
      return;
    }

    if (typeId === VCTPType.Bool) {
      this.skipBytes(reader, 1);
      return;
    }
    if (typeId === VCTPType.BoolU16) {
      this.skipBytes(reader, 2);
      return;
    }
    if (typeId === VCTPType.String || typeId === VCTPType.Picture) {
      this.readLengthPrefixedBytes(reader);
      return;
    }
    if (typeId === VCTPType.CString || typeId === VCTPType.PascalString) {
      this.skipBytes(reader, 4);
      return;
    }
    if (typeId === VCTPType.Path) {
      const start = reader.tell();
      const identifier = reader.readString(4, 'dfds.path.identifier').asAscii;
      if (identifier !== 'PTH0' && identifier !== 'PTH1' && identifier !== 'PTH2') {
        throw new Error(`Unsupported DFDS path identifier "${identifier}"`);
      }
      const bodyLength = reader.readUInt32('dfds.path.body-length');
      reader.seek(start);
      this.skipBytes(reader, 8 + bodyLength);
      return;
    }

    if (typeId === VCTPType.Array || typeId === VCTPType.ArrayInterfc) {
      this.readArray(reader, type, flags);
      return;
    }
    if (typeId === VCTPType.ArrayDataPtr) {
      this.skipBytes(reader, 4);
      return;
    }
    if (POINTER_NUMBER_TYPES.has(typeId)) {
      if (this.version.compareTo(8, 6) < 0) {
        this.skipBytes(reader, 4);
      }
      return;
    }
    if (typeId === VCTPType.Cluster) {
      const children = specialCluster
        ? this.getSpecialClusterChildren(type.children.map((child) => child.target), flags)
        : type.children.map((child) => child.target);
      for (const child of children) {
        this.readValue(reader, child, flags);
      }
      return;
    }
    if (typeId === VCTPType.TypeDef || typeId === VCTPType.TypeBlock) {
      const child = type.children[0]?.target;
      if (child == null) {
        throw new Error(`DFDS ${type.typeName} type has no child type`);
      }
      this.readValue(reader, child, flags);
      return;
    }
    if (typeId === VCTPType.RepeatedBlock) {
      const block = type as VCTPObjectBlock;
      const child = type.children[0]?.target;
      if (child == null || block.repeatCount > MAX_FILL_ITEMS) {
        throw new Error(`Unsupported DFDS repeated block (${block.repeatCount} items)`);
      }
      for (let index = 0; index < block.repeatCount; index++) {
        this.readValue(reader, child, flags);
      }
      return;
    }
    if (
      typeId === VCTPType.Block
      || typeId === VCTPType.AlignedBlock
    ) {
      this.skipBytes(reader, (type as VCTPObjectBlock).blockSize);
      return;
    }
    if (typeId === VCTPType.Void || typeId === VCTPType.VoidBlock || typeId === VCTPType.AlignmentMarker) {
      return;
    }
    if (type instanceof VCTPObjectClusterData) {
      if (type.clusterFormat === 6) {
        this.skipBytes(reader, 16);
        return;
      }
    }
    if (type instanceof VCTPObjectArray) {
      this.readArray(reader, type, flags);
      return;
    }
    if (type instanceof VCTPObjectRef) {
      if (type.refType === CLASS_REFNUM_TYPE) {
        this.readClassRefnum(reader);
        return;
      }
      this.skipBytes(reader, 4);
      return;
    }

    throw new Error(`Unsupported DFDS data type ${type.typeName} (0x${typeId.toString(16)})`);
  }

  private readArray(reader: ViDataReader, type: VCTPObjectBase, flags: number): void {
    if (!(type instanceof VCTPObjectArray)) {
      throw new Error(`DFDS ${type.typeName} type has no array dimensions`);
    }
    const dimensions: number[] = [];
    for (let index = 0; index < type.arrayDimensions; index++) {
      dimensions.push(reader.readUInt32('dfds.array.dimension') & 0x7fffffff);
    }

    const itemCount = dimensions.reduce((count, size) => count * size, 1);
    if (!Number.isSafeInteger(itemCount) || itemCount > MAX_FILL_ITEMS) {
      throw new RangeError(`DFDS array contains too many items (${itemCount})`);
    }

    const elementType = type.children[0]?.target;
    if (elementType == null) {
      throw new Error('DFDS array type has no element type');
    }
    for (let index = 0; index < itemCount; index++) {
      this.readValue(reader, elementType, flags);
    }
  }

  private getSpecialClusterChildren(
    children: VCTPObjectBase[],
    flags: number,
  ): VCTPObjectBase[] {
    let selectedIndexes: number[];
    if ((flags & TMF_BIT_2) !== 0) {
      selectedIndexes = [this.version.compareTo(10, 0) < 0 ? 2 : 1];
    } else if ((flags & TMF_BIT_4) !== 0) {
      selectedIndexes = [1, 2, 3];
    } else if ((flags & TMF_BIT_5) !== 0) {
      selectedIndexes = [3];
    } else {
      selectedIndexes = [2];
    }

    if ((flags & TMF_BIT_9) !== 0) {
      selectedIndexes = selectedIndexes.slice(1);
    }

    return selectedIndexes
      .map((index) => children[index])
      .filter((child): child is VCTPObjectBase => child != null);
  }

  private readLengthPrefixedBytes(reader: ViDataReader): void {
    const length = reader.readUInt32('dfds.string.length');
    this.skipBytes(reader, length);
  }

  private readClassRefnum(reader: ViDataReader): void {
    const levelCount = reader.readUInt32('dfds.class-refnum.level-count');
    if (levelCount > MAX_FILL_ITEMS) {
      throw new RangeError(`DFDS class refnum contains too many levels (${levelCount})`);
    }

    if (levelCount > 0) {
      const nameLength = reader.readByte('dfds.class-refnum.name.length');
      const padding = (4 - ((nameLength + 1) % 4)) % 4;
      this.skipBytes(reader, nameLength + padding);
    }

    let hasSingleEmptyVersion = levelCount === 1;
    for (let level = 0; level < levelCount; level++) {
      let isEmptyVersion = true;
      for (let field = 0; field < 4; field++) {
        if (reader.readUInt16('dfds.class-refnum.version') !== 0) {
          isEmptyVersion = false;
        }
      }
      hasSingleEmptyVersion &&= isEmptyVersion;
    }

    const dataLevelCount = hasSingleEmptyVersion ? 0 : levelCount;
    for (let level = 0; level < dataLevelCount; level++) {
      const length = reader.readUInt32('dfds.class-refnum.data.length');
      this.skipBytes(reader, length);
    }
  }

  private getDefaultValueBytes(type: VCTPObjectBase): Uint8Array | null {
    const numberWidth = NUMBER_WIDTHS.get(type.type);
    if (numberWidth != null) {
      return new Uint8Array(numberWidth);
    }
    if (type.type === VCTPType.Bool) {
      return new Uint8Array(1);
    }
    if (type.type === VCTPType.BoolU16) {
      return new Uint8Array(2);
    }
    if (type.type === VCTPType.String || type.type === VCTPType.Picture) {
      return new Uint8Array(4);
    }
    if (type.type === VCTPType.TypeDef || type.type === VCTPType.TypeBlock) {
      const child = type.children[0]?.target;
      return child == null ? null : this.getDefaultValueBytes(child);
    }
    if (type.type === VCTPType.Cluster) {
      const fields: Uint8Array[] = [];
      for (const child of type.children) {
        const field = this.getDefaultValueBytes(child.target);
        if (field == null) {
          return null;
        }
        fields.push(field);
      }
      return this.concatBytes(fields);
    }
    if (type.type === VCTPType.Array || type.type === VCTPType.ArrayInterfc) {
      return type instanceof VCTPObjectArray
        ? new Uint8Array(type.arrayDimensions * 4)
        : null;
    }
    if (type.type === VCTPType.Refnum) {
      return new Uint8Array(4);
    }
    if (POINTER_NUMBER_TYPES.has(type.type)) {
      return new Uint8Array(this.version.compareTo(8, 6) < 0 ? 4 : 0);
    }
    if (type.type === VCTPType.Void || type.type === VCTPType.VoidBlock) {
      return new Uint8Array();
    }
    return null;
  }

  private concatBytes(parts: Uint8Array[]): Uint8Array {
    const result = new Uint8Array(parts.reduce((length, part) => length + part.length, 0));
    let offset = 0;
    for (const part of parts) {
      result.set(part, offset);
      offset += part.length;
    }
    return result;
  }

  private skipBytes(reader: ViDataReader, length: number): void {
    if (!Number.isSafeInteger(length) || length < 0 || length > reader.leftLength()) {
      throw new RangeError(`Invalid DFDS field length ${length} at offset ${reader.tell()}`);
    }
    reader.seek(reader.tell() + length);
  }
}
