import { HeapNode } from './heap-node';
import { HeapContentWrapper } from './heap-content-wrapper';
import { Logger } from '@tomsoftware/logger';
import { ViDataReader } from '../vi-data-reader';
import { HeapImporterContext } from './heap-importer-context';

/** Parses a variable-width, big-endian signed integer value. */
export class HeapNodeStdInt extends HeapNode {
  private static readonly logging = new Logger('HeapNodeStdInt');

  public value = 0;

  protected override getXmlText(): string {
    return String(this.value);
  }

  public override parseContent(content: HeapContentWrapper, data: ViDataReader, context: HeapImporterContext): void {
    if (!content.hasReader) {
      HeapNodeStdInt.logging.error('Unable to parse Int-Content - Content is empty!');
      return;
    }

    if (content.length === 0) {
      // this can be a regular 0
      return;
    }
    
    this.value = content.readStdInt();
  }
}
