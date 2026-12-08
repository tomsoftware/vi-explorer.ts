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
    private readonly lastUuidsByScope = new Map<HeapNodeScope, number>();
    public get isVersionC(): boolean {
        return this.formatVersion === HeapFileVersion.C;
    }

    constructor(formatVersion: HeapFileVersion) {
        this.formatVersion = formatVersion;
    }

    public getNextUuid(scope: HeapNodeScope = HeapNodeScope.TagOpen) {
        const nextUuid = (this.lastUuidsByScope.get(scope) ?? 0) + 1;
        this.lastUuidsByScope.set(scope, nextUuid);
        if (scope === HeapNodeScope.TagOpen) {
            this.lastUuid = nextUuid;
        }
        return nextUuid;
    }

    public getNextUuidWithDelta(delta: number, scope: HeapNodeScope = HeapNodeScope.TagOpen) {
        const nextUuid = (this.lastUuidsByScope.get(scope) ?? 0) + delta + 1;
        this.lastUuidsByScope.set(scope, nextUuid);
        if (scope === HeapNodeScope.TagOpen) {
            this.lastUuid = nextUuid;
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
