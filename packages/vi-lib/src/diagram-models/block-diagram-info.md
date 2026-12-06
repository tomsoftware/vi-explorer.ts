# Block Diagram: Architecture and Extension

This note describes the TypeScript path from the LabVIEW heap to the SVG. It is intended to help you understand the existing renderer and add additional diagram elements.

## Data Flow

1. [`ViBlockDiagram`](../vi-block-diagram.ts) locates the block diagram resource type (`BDHb`/`BDHc`), selects the heap version, and loads the heap tree via [`HeapImporter`](../heap-storage/heap-importer.ts).
2. [`BlockDiagramModel`](./block-diagram-model.ts) projects the heap tree into renderable models: blocks, constants, front-panel terminals, labels, wires, and nested diagrams.
3. [`BlockDiagramSvgRenderer`](../block-diagram-svg-renderer.ts) builds the model and delegates to the renderer pipeline under `diagram-renderer/`, which creates and serializes a typed SVG node tree.
4. The Vue component [`block-diagram-view.vue`](../../../../src/components/block-diagram-view.vue) constructs the model from the `ViFile`, displays the SVG, and offers a download option.

[`ViFile.getDFDS()`](../vi-file.ts) provides the model with DFDS values, which are required, for example, for scalar constants. The corresponding parsers are located in [`container/dfds.ts`](../container/dfds.ts) and [`container/tm80.ts`](../container/tm80.ts). VCTP contains type information; it should not be equated with DFDS or the heap object type.

## Renderer Pipeline

- [`DiagramSvgRenderer`](../diagram-renderer/diagram-svg-renderer.ts) owns the SVG root, grid, shared styles, and final serialization.
- [`DiagramContentRenderer`](../diagram-renderer/diagram-content-renderer.ts) converts one `BlockDiagramModel` into SVG groups and delegates each element to its renderer.
- Specialized renderers under `diagram-renderer/` handle blocks, structures, wires, constants, front-panel terminals, and labels. They return typed SVG nodes rather than concatenating markup strings.
- [`svg-node.ts`](../diagram-renderer/svg-node.ts) defines the renderer tree and serializes it, including XML escaping.
- [`PlusMinusPrimitiveRenderer`](../diagram-renderer/plus-minus-primitive-renderer.ts) resolves Add/Subtract primitives from the model's `primResId` and draws their operator triangles.

## Heap Tree and Diagram Scope

- [`heap-node-constants.ts`](../heap-storage/heap-node-constants.ts) maps heap tag IDs to tag names. The HeapNode class and its attributes provide, among other things, `className`, UID, and child nodes.
- [`HeapImporter`](../heap-storage/heap-importer.ts) creates the heap nodes and special types, including rectangles and [`HeapNodeCompressedWireTable`](../heap-storage/heap-node-compressed-wire-table.ts).
- [`HeapNode`](../heap-storage/heap-node.ts) provides both direct search (`findChild`, `findChildren`) and recursive search with an abort threshold (`findNodeUntil`, `findNodesUntil`).
- `BlockDiagramModel.getDiagramElements()` collects the direct elements from `zPlaneList` and `nodeList`. `diagramList` and `sequenceList` contain nested diagram scopes, grouped into one `BaseSubDiagram` per owning structure.

Nested structures are represented by `BaseSubDiagram` and concrete models: `DiagramForLoop` owns a single loop-body frame, `DiagramFlatSequence` owns all frames plus their saved horizontal offsets, and `DiagramCaseStructure` owns selectable frames. The SVG renderer keeps these behaviors separate: loop bodies render once without a selector, flat-sequence frames render side by side with film-strip dividers, and case frames retain the existing selector.

Do not perform unlimited recursive searches on diagram data: Otherwise, elements or wires from a frame may end up in the wrong parent diagram. For recursive searches within an element, observe the diagram boundary (`diagramList`, `sequenceList`, or `diag`).


## Wires and Nested Frames

[`DiagramWire`](./diagram-wire.ts) reads the terminal UIDs of a `signal` node and resolves them based on the terminal positions in the local diagram. The optional `compressedWireTable` is decoded by `HeapNodeCompressedWireTable.decode(...)`; if no route is available, `DiagramWire` uses a simple orthogonal fallback route.

A wire can cross a structure tunnel. Within a frame, its endpoint may then refer to a tunnel UID of the parent block rather than to a local terminal. `BlockDiagramModel` therefore passes the owner’s tunnel positions in frame coordinates to the submodel. If you encounter issues with missing or incorrectly placed wires, first check the UID, scope, and terminal position.

The SVG renderer embeds the frames in the structure block, clips their content to the block’s bounds, and renders the switching within the SVG. The SVG does not require a separate view selection for this.


## Adding a Diagram Element

1. **Examine heap data:** Find the heap node in the versioned fixture or in a small VI. Note the `className`, tag, attributes, `bounds`, `termList`, and relevant child nodes. For unknown fields, track down the tag names and heap importer.
2. **Extend the model:** Create a suitable `Diagram…` model under `diagram-models/` or extend an existing model. The model should convert the required heap data into a clear, renderable structure.
3. **Collect in the correct scope:** Extend the element detection in `BlockDiagramModel`. Separate direct diagram elements from elements in subdiagrams; do not accidentally cross nested structure boundaries.
4. **Render SVG:** Complete the element rendering in `BlockDiagramSvgRenderer`. Positions and bounds should be derived from the model, not through new, independent heap searches in the renderer.
5. **Add a regression test:** Add a focused model or renderer test. If the behavior involves a heap or file format, also consider an integration test using the fixture mentioned below.

Existing examples include [`DiagramBlock`](./diagram-block.ts), [`DiagramScalarConstant`](./diagram-scalar-constant.ts), [`DiagramClusterConstant`](./ diagram-cluster-constant.ts), [`DiagramFrontPanelTerminal`](./diagram-front-panel-terminal.ts), and [`DiagramLabel`](./diagram-label.ts). For values from DFDS, see `DiagramScalarConstant` and the parser in `container/dfds.ts`.


## Tests and Reference Files

- The main integration fixture for this renderer: [`86_test-vi_bin2.vi`](../../../../public/test-files/86_test-vi_bin2.vi). It contains wires and a switch with multiple frames.
- Synthetic scope, tunnel, and SVG tests: [`block-diagram-svg-renderer.test.ts`](../../tests/block-diagram-svg-renderer.test.ts).
- Heap importer and fixture tests: [`heap-importer.test.ts`](../../tests/heap-importer.test.ts).
- `86_test-vi_bin3.vi` is currently not a supported basis for diagram tests; therefore, do not mark new changes as passing based on this version.


A separate Python implementation is located in `_ext_/lvkit-main/`. [`ARCHITECTURE.md`](../../../../_ext_/lvkit-main/ARCHITECTURE.md) describes its architecture; this is not the architecture of this TypeScript pipeline. For information on rendering, wire routing, and case frames, see in particular [`render/draw.py`](../../../../_ext_/lvkit-main/src/lvkit/render/draw.py), [`render/wire_router.py`](../../../../ _ext_/lvkit-main/src/lvkit/render/wire_router.py), [`parser/nodes/case.py`](../../../../_ext_/lvkit-main/src/lvkit/parser/nodes/case.py), and [`tests/test_case_frame_position.py`](../. ./../../_ext_/lvkit-main/tests/test_case_frame_position.py) may be helpful. These sources are for reference only; the actual TypeScript data structure and behavior must still be verified using the heap models and tests in this project.

Under `_ext_/pylabview-master/`, there is another Python project that deals with parsing VI files. See `_ext_/pylabview-master/README.md`.
