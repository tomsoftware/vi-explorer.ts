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
    private lastUuidsOpen = 0;
    private lastUuidsLeaf = 0;

    public get isVersionC(): boolean {
        return this.formatVersion === HeapFileVersion.C;
    }

    constructor(formatVersion: HeapFileVersion) {
        this.formatVersion = formatVersion;
    }

    public getNextUuid(delta: number, scope: HeapNodeScope) {
        let nextUuid: number;
        if (scope === HeapNodeScope.TagOpen) {
            nextUuid = this.lastUuidsOpen + delta + 1;
            this.lastUuidsOpen = nextUuid;
            this.lastUuid = nextUuid;
        } else if (scope === HeapNodeScope.TagLeaf) {
            nextUuid = this.lastUuidsLeaf + delta + 1;
            this.lastUuidsLeaf = nextUuid;
        } else {
            throw new RangeError(`Cannot assign a UID to heap scope ${scope}`);
        }

        return nextUuid;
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
