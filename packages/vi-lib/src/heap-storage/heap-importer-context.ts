export enum HeapFileVersion {
  A,
  B,
  C,
}

export enum HeapNodeScope {
  TagOpen,
  TagLeaf,
  TagClose,
}


export class HeapImporterContext {
    public formatVersion: HeapFileVersion;
    public lastTypeDescValue: number = 0;
    public lastUuid: number = 0;
    public get isVersionC(): boolean {
        return this.formatVersion === HeapFileVersion.C;
    }

    constructor(formatVersion: HeapFileVersion) {
        this.formatVersion = formatVersion;
    }

    public getNextUuid() {
        this.lastUuid++;
        return this.lastUuid;
    }

    public getNextUuidWithDelta(delta: number) {
        this.lastUuid += delta + 1;
        return this.lastUuid;
    }

    public getNextTypeDescValue() {
        this.lastTypeDescValue++;
        return this.lastTypeDescValue;
    }

    public getNextTypeDescValueWithDelta(delta: number) {
        this.lastTypeDescValue += delta + 1;
        return this.lastTypeDescValue;
    }
}
