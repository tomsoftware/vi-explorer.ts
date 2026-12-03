import { ViDataReader } from '../vi-data-reader';

export interface TM80TypeEntry {
  readonly typeId: number;
  readonly flags: number;
}

/** The VI's data-space type map. */
export class TM80 {
  public readonly indexShift: number;
  public readonly entries: readonly TM80TypeEntry[];
  private readonly entriesById: ReadonlyMap<number, TM80TypeEntry>;

  public constructor(reader: ViDataReader | null) {
    if (reader == null) {
      this.indexShift = 0;
      this.entries = [];
      this.entriesById = new Map();
      return;
    }

    reader.seek(0);
    const count = reader.readVarSizeNumber('tm80.type-count');
    if (count > 10000) {
      throw new RangeError(`TM80 type count ${count} exceeds the supported limit`);
    }

    this.indexShift = count > 0
      ? reader.readVarSizeNumber('tm80.index-shift')
      : 0;
    const entries = Array.from({ length: count }, (_, index) => ({
      typeId: this.indexShift + index,
      flags: reader.readVarSizeNumber(`tm80.type-flags@${index}`),
    }));

    this.entries = entries;
    this.entriesById = new Map(entries.map((entry) => [entry.typeId, entry]));
  }

  public getByTypeId(typeId: number): TM80TypeEntry | null {
    return this.entriesById.get(typeId) ?? null;
  }

  public getByOffset(tdOffset: number): TM80TypeEntry | null {
    if (!Number.isSafeInteger(tdOffset) || tdOffset < 0) {
      return null;
    }
    return this.getByTypeId(tdOffset + this.indexShift);
  }
}
