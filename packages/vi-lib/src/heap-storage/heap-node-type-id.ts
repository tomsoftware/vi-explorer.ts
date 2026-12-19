import { Logger } from '@tomsoftware/logger';
import { ViDataReader } from '../vi-data-reader';
import { HeapContentWrapper } from './heap-content-wrapper';
import { HeapImporterContext } from './heap-importer-context';
import { HeapNodeStdInt } from './heap-node-std-int';

/** Parses a heap type-description identifier as a signed integer. */
export class HeapNodeTypeId extends HeapNodeStdInt {
  private static readonly loggingTypeId = new Logger('HeapNodeTypeId');

  protected override getXmlText(): string {
    return `TypeID(${this.value})`;
  }

   public override parseContent(content: HeapContentWrapper, data: ViDataReader, context: HeapImporterContext): void {

    if (!content.hasReader) {
      HeapNodeTypeId.loggingTypeId.error('Unable to parse TypeId-Content - Content is empty!');
      return;
    }

    if (context.isVersionC) {
      const num = content.readStdInt();
      if (num === 0) {
        this.value = context.getNextTypeDescValue();
      }
      else {
        this.value = context.getNextTypeDescValueWithDelta(num);
      }
    }
    else {
      super.parseContent(content, data, context);
    }

   

   }
}
