import { Logger } from '@tomsoftware/logger';
import { ViDataReader } from '../vi-data-reader';
import { HeapNode } from './heap-node';
import { HeapContentDataType, HeapContentWrapper } from './heap-content-wrapper';
import { HeapObjectType } from './heap-node-constants';
import { HeapNodePStrList } from './heap-node-pstr-list';
import { HeapNodePoint } from './heap-node-point';
import { HeapNodeRect } from './heap-node-rect';
import { HeapNodeStdInt } from './heap-node-std-int';
import { HeapNodeString } from './heap-node-string';
import { HeapNodeTypeId } from './heap-node-type-id';
import { HeapNodeUnknown } from './heap-node-unknown';
import { HeapNodeCompressedWireTable } from './heap-node-compressed-wire-table';
import { HeapNodeBasicClass } from './heap-node-basic-class';
import { HeapNodeBasicList } from './heap-node-basic-list';
import { HeapNodeColor } from './heap-node-color';
import { HeapFileVersion, HeapImporterContext, HeapNodeScope } from './heap-importer-context';

interface HeapReaders {
  containerReader: ViDataReader;
  dataReader: ViDataReader;
}

type HeapNodeConstructor = new (tagId: number, scopeInfo: number, offset: number) => HeapNode;
type HeapNodeConstructorEntry = [HeapObjectType, HeapNodeConstructor];

function nodeConstructorEntries(
  objectTypes: HeapObjectType[],
  constructor: HeapNodeConstructor,
): HeapNodeConstructorEntry[] {
  return objectTypes.map((objectType): HeapNodeConstructorEntry => [objectType, constructor]);
}

const NODE_CONSTRUCTORS = new Map<HeapObjectType, HeapNodeConstructor>([
  [HeapObjectType.compressedWireTable, HeapNodeCompressedWireTable],
  ...nodeConstructorEntries([
    HeapObjectType.dcoList, HeapObjectType.ddoList, HeapObjectType.diagramList, HeapObjectType.nodeList,
    HeapObjectType.partsList, HeapObjectType.sequenceList, HeapObjectType.signalList, HeapObjectType.table,
    HeapObjectType.termList, HeapObjectType.tunnelList, HeapObjectType.zPlaneList,
  ], HeapNodeBasicList),
  ...nodeConstructorEntries([
    HeapObjectType.SL__arrayElement, HeapObjectType.SL__rootObject, HeapObjectType.caseSelDCO,
    HeapObjectType.dco, HeapObjectType.ddo, HeapObjectType.image, HeapObjectType.label,
    HeapObjectType.paneHierarchy, HeapObjectType.root, HeapObjectType.selString, HeapObjectType.textRec,
  ], HeapNodeBasicClass),
  ...nodeConstructorEntries([HeapObjectType.bgColor, HeapObjectType.fgColor], HeapNodeColor),
  ...nodeConstructorEntries([
    HeapObjectType.bounds, HeapObjectType.contRect, HeapObjectType.dBounds, HeapObjectType.docBounds,
    HeapObjectType.dynBounds, HeapObjectType.growAreaBounds, HeapObjectType.hoodBounds,
    HeapObjectType.iconBounds, HeapObjectType.pBounds, HeapObjectType.termBounds,
  ], HeapNodeRect),
  ...nodeConstructorEntries([
    HeapObjectType.minPaneSize, HeapObjectType.minPanelSize, HeapObjectType.nRC, HeapObjectType.oRC,
    HeapObjectType.origin, HeapObjectType.termHotPoint,
  ], HeapNodePoint),
  ...nodeConstructorEntries([
    HeapObjectType.activePlot, HeapObjectType.format, HeapObjectType.methName, HeapObjectType.name,
    HeapObjectType.name4, HeapObjectType.nodeName,
  ], HeapNodeString),
  ...nodeConstructorEntries([
    HeapObjectType.connectorTM, HeapObjectType.dataTypeDesc, HeapObjectType.histTD,
    HeapObjectType.omidTypeDesc, HeapObjectType.typeDesc,
  ], HeapNodeTypeId),
  ...nodeConstructorEntries([
    HeapObjectType.ImageResID, HeapObjectType.activeDiag, HeapObjectType.activeMarker,
    HeapObjectType.activeXScale, HeapObjectType.annexDDOFlag, HeapObjectType.cellPosRow,
    HeapObjectType.cellPosCol, HeapObjectType.clumpNum, HeapObjectType.conId, HeapObjectType.conNum,
    HeapObjectType.dIdx, HeapObjectType.dcoFiller, HeapObjectType.dsw, HeapObjectType.firstNodeIdx,
    HeapObjectType.graphType, HeapObjectType.gridFlags, HeapObjectType.hGrowNodeListLength,
    HeapObjectType.howGrow, HeapObjectType.i, HeapObjectType.index, HeapObjectType.inplace,
    HeapObjectType.instrStyle, HeapObjectType.labelPosCol, HeapObjectType.labelPosRow,
    HeapObjectType.lastSignalKind, HeapObjectType.listboxFlags, HeapObjectType.maxWordLength,
    HeapObjectType.masterPart, HeapObjectType.methCode, HeapObjectType.nMajDivs,
    HeapObjectType.nVisItems, HeapObjectType.numFrozenCols, HeapObjectType.numFrozenRows,
    HeapObjectType.objFlags, HeapObjectType.override, HeapObjectType.paneFlags,
    HeapObjectType.paramIdx, HeapObjectType.paramTableOffset, HeapObjectType.parmIndex,
    HeapObjectType.partID, HeapObjectType.partOrder, HeapObjectType.pRuntimeType,
    HeapObjectType.primIndex, HeapObjectType.primResID, HeapObjectType.quantize,
    HeapObjectType.refListLength, HeapObjectType.rsrcID, HeapObjectType.selLabData,
    HeapObjectType.selLabFlags, HeapObjectType.shortCount, HeapObjectType.state,
    HeapObjectType.tableFlags, HeapObjectType.tagType, HeapObjectType.tdOffset,
    HeapObjectType.termBMPs, HeapObjectType.termListLength, HeapObjectType.treeFlags,
    HeapObjectType.typeCode, HeapObjectType.variantIndex, HeapObjectType.overflow,
  ], HeapNodeStdInt),
]);

/** Parses A, B, or C binary heap data into a hierarchy of heap nodes. */
export class HeapImporter {
  private static readonly logging = new Logger('HeapImporter');

  public readonly roots: HeapNode[] = [];
  public readonly nodes: HeapNode[] = [];
  public readonly dataReader: ViDataReader | null = null;

  public constructor(reader: ViDataReader, formatVersion: HeapFileVersion) {
    HeapImporter.logging.log('Parsing ' + reader.getFilename() + ' heap version: ' + HeapFileVersion[formatVersion]);
    const readers = HeapImporter.createReaders(reader, formatVersion);
    if (readers != null) {
      this.dataReader = readers.dataReader;
      this.parse(readers.containerReader, this.dataReader, formatVersion);
    }
  }

  private static createReaders(reader: ViDataReader, formatVersion: HeapFileVersion): HeapReaders | null {
    reader.seek(0);

    if (formatVersion === HeapFileVersion.A) {
      return {
        containerReader: reader.createSubReader(0, reader.length()),
        dataReader: reader.createSubReader(reader.length(), 0),
      };
    }

    let containerOffset = 0;
    let containerSize = 0;
    let dataOffset = 0;
    let dataSize = 0;

    if (formatVersion === HeapFileVersion.B) {
      containerSize = reader.readUInt32BE('heap.header.containerSize');
      containerOffset = reader.tell();

      dataOffset = containerOffset + containerSize;
      dataSize = 0;
    }
    else if (formatVersion === HeapFileVersion.C) {
      const dataLengthOffset = reader.readUInt32BE('heap.header.dataLengthOffset');

      containerOffset = reader.tell();
      if (dataLengthOffset + 4 > reader.length()) {
        HeapImporter.logging.error(`Heap data-length header at ${dataLengthOffset} is outside the reader`);
        return null;
      }

      reader.seek(dataLengthOffset);
      dataSize = reader.readUInt32BE('heap.header.dataLength');
      dataOffset = dataLengthOffset - dataSize;

      containerSize = dataOffset - containerOffset;
    }
    else {
      HeapImporter.logging.error(`Unsupported heap format ${formatVersion}`);
      return null;
    }

    // checking consistency
    if (containerSize < 0 || dataSize < 0 || containerOffset + containerSize > reader.length() ||
      dataOffset < containerOffset + containerSize || dataOffset + dataSize > reader.length()) {
      HeapImporter.logging.error(
        `Invalid heap ranges (container ${containerOffset}+${containerSize}, data ${dataOffset}+${dataSize})`,
      );
      return null;
    }

    return {
      containerReader: reader.createSubReader(containerOffset, containerSize),
      dataReader: reader.createSubReader(dataOffset, dataSize),
    };
  }

  /** parse the heap format to a tree of HeapNode */
  private parse(container: ViDataReader, data: ViDataReader, formatVersion: HeapFileVersion): void {
    const importerContext = new HeapImporterContext(formatVersion);
    let parent: HeapNode | null = null;
    let parents = new Map<HeapNode, HeapNode>();

    while (!container.eof()) {
      const offset = container.tell();
      if (container.leftLength() < 2) {
        HeapImporter.logging.error(`Incomplete heap tag header at offset ${offset}`);
        return;
      }

      const command = container.readUInt16BE('heap.tag.header');
      const contentDataType = ((command >> 13) & 7) as HeapContentDataType;
      const hasAttributes = (command >> 12) & 1;
      const scopeInfo = (command >> 10) & 3;
      const rawTagId = command & 0x3ff;

      if (scopeInfo > HeapNodeScope.TagClose) {
        HeapImporter.logging.error(`Unknown heap node scope ${scopeInfo} at offset ${offset}`);
        return;
      }

      let tagId: number;
      if (rawTagId === 0x3ff) {
        tagId = container.readUInt32BE('heap.tag.extendedId') | 0;
      }
      else {
        tagId = rawTagId - 31;
      }

      if (scopeInfo === HeapNodeScope.TagClose) {
        if (parent == null) {
          HeapImporter.logging.error(`Closing heap tag ${tagId} has no open parent at offset ${offset}`);
        } else {
          parent = parents.get(parent) ?? null;
          continue;
        }
      }

      const node = HeapImporter.createNode(tagId, scopeInfo, offset, parent, parents);
      this.nodes.push(node);

      if (parent == null) {
        this.roots.push(node);
      } else {
        parents.set(node, parent);
        parent.children.push(node);
      }

      if (hasAttributes !== 0) {
        if (importerContext.isVersionC) {
          node.parseAttributesC(container, data, importerContext);
        }
        else {
          node.parseAttributesB(container);
        }
      }

      const content = new HeapContentWrapper(contentDataType, container, offset);
      node.parseContent(content, data, importerContext);

      if (scopeInfo === HeapNodeScope.TagOpen) {
        parent = node;
      }
    }
  }


  private static createNode(
    tagId: number,
    scopeInfo: number,
    offset: number,
    parent: HeapNode | null,
    parents: Map<HeapNode, HeapNode>,
  ): HeapNode {
    if (tagId === HeapObjectType.buf && HeapImporter.parentClassName(parent, parents) === 'multiLabel') {
      return new HeapNodePStrList(tagId, scopeInfo, offset);
    }

    const constructor = NODE_CONSTRUCTORS.get(tagId as HeapObjectType);
    if (constructor != null) {
      return new constructor(tagId, scopeInfo, offset);
    }

    // unknown tag
    return new HeapNodeUnknown(tagId, scopeInfo, offset);
  }

  private static parentClassName(node: HeapNode | null, parents: Map<HeapNode, HeapNode>): string | null {
    while (node != null) {
      const className = HeapNodeBasicClass.getClassName(node);
      if (className != null) {
        return className;
      }
      node = parents.get(node) ?? null;
    }
    return null;
  }

}

export { HeapFileVersion as FileVersion };
