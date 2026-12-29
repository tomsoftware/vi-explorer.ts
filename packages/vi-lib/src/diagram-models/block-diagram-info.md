# Block Diagram: Architecture and Extension

This note describes the TypeScript path from the LabVIEW heap to SVG and the constraints for extending it toward complete diagram rendering.

## Data Flow

1. [`ViBlockDiagram`](../vi-block-diagram.ts) locates the block diagram resource type (`BDHb`/`BDHc`), selects the heap version, and loads the heap tree via [`HeapImporter`](../heap-storage/heap-importer.ts).
2. [`BlockDiagramModel`](./block-diagram-model.ts) resolves the `diag` root through `SL__rootObject > root`, indexes linked terminals from `nodeList`, and iterates the direct `zPlaneList` entries in heap order. [`DiagramObjectFactory`](./diagram-object-factory.ts) resolves each entry into a concrete object.
3. Every diagram element is a [`DiagramObject`](./diagram-object.ts), retaining its `sourceNode` and ordered visual children. `relativeBounds` hold its local bounds; `bounds` applies the parent position and `positionOffset`. Structures are [`DiagramStructureBlock`](./diagram-structure-block.ts) objects which own their [`BaseSubDiagram`](./base-sub-diagram.ts); subdiagram models are also diagram objects, and each frame is built as a separate `BlockDiagramModel`.
4. [`DiagramContentRenderer`](../diagram-renderer/diagram-content-renderer.ts) traverses the object tree in order, rendering each object and its children. Wires remain diagram-level objects and are rendered behind the other elements.
5. [`DiagramSvgRenderer`](../diagram-renderer/diagram-svg-renderer.ts) builds and serializes the SVG tree. The Vue component [`block-diagram-view.vue`](../../../../src/components/block-diagram-view.vue) displays it and offers a download option.

[`ViFile.getDFDS()`](../vi-file.ts) supplies DFDS values used by some models, for example scalar constants. The corresponding parsers are in [`container/dfds.ts`](../container/dfds.ts) and [`container/tm80.ts`](../container/tm80.ts). VCTP contains type information; it is not interchangeable with DFDS or the heap object type.

## Model and Traversal Goals

- The heap tree remains the source of truth. `DiagramObject.sourceNode` preserves provenance; model objects derive render data without cloning the heap payload or duplicating the full heap tree.
- Visit every direct entry of the diagram's `zPlaneList` in heap order. Each entry becomes one root in `BlockDiagramModel.objects`; `nodeList` is used to resolve links, not to discover additional render objects. Do not discover visual objects by recursively scanning heap descendants.
- Class-name dispatch in `DiagramObjectFactory` uses `knownTypes`; `DiagramCaseStructure`, `DiagramForLoop`, and `DiagramFlatSequence` each resolve their own explicit child list. Unknown entries fall back to a `DiagramObject`.
- The object tree is authoritative. Consumers that need a typed projection can walk `BlockDiagramModel.objects`; the model does not expose redundant flattened getters.
- Empty fallback objects are marked in the SVG with `data-unmodeled="true"`.
- `BlockDiagramModel` resolves each direct `zPlaneList` entry with `DiagramObjectFactory`; the factory dispatches known class names through a creator map. Each concrete structure model is responsible for resolving its own frames.
- SVG paint order follows object-tree order. Do not regroup blocks, constants, terminals, or labels into separate drawing passes: overlaps depend on order.
- Nested frames are separate diagram scopes. A structure owns its subdiagram, but frame objects belong to their own `BlockDiagramModel`; traversals for the parent must not descend through `diagramList`, `sequenceList`, or a nested `diag`.

The object tree contains semantic render objects and unmodeled roots, not a second copy of every heap node. Each object retains its source node, so unmodeled details remain inspectable. Use real VI fixtures to decide which nested heap nodes are visible objects and which are metadata.

## Nested Diagrams and Wires

Nested structures are represented by a [`DiagramStructureBlock`](./diagram-structure-block.ts), which composes a [`BaseSubDiagram`](./base-sub-diagram.ts). The concrete subdiagram models are [`DiagramForLoop`](./diagram-for-loop.ts), which resolves its loop-body frame; [`DiagramFlatSequence`](./diagram-flat-sequence.ts), which resolves its sequence frames and saved horizontal offsets; and [`DiagramCaseStructure`](./diagram-case-structure.ts), which resolves its selectable frames. Their renderers keep loop bodies, side-by-side sequence frames, and selectable case frames distinct.

Terminal positions are supplied by each [`DiagramObject`](./diagram-object.ts) implementation in `Point` coordinates. Regular `term` nodes are read only from the object's direct `termList`; front-panel `fPTerm` nodes are linked from `nodeList > sRN > termList` and modeled as their own objects. Specialized models handle their own geometry where needed. [`DiagramWire`](./diagram-wire.ts) resolves terminal UIDs and routes paths within the local diagram. The optional `compressedWireTable` is decoded by [`HeapNodeCompressedWireTable`](../heap-storage/heap-node-compressed-wire-table.ts); when no route is available, a simple orthogonal fallback is used. Wires crossing structure tunnels can refer to a terminal UID on the parent block, so submodels receive the owner's tunnel positions in frame coordinates. When debugging a missing wire, check its UID, scope, and terminal position; unresolved endpoints produce a warning.

## Renderer Pipeline

- [`DiagramSvgRenderer`](../diagram-renderer/diagram-svg-renderer.ts) owns the SVG root, grid, shared styles, and final serialization.
- [`DiagramContentRenderer`](../diagram-renderer/diagram-content-renderer.ts) dispatches on concrete `DiagramObject` types and recursively renders their children in order.
- Renderers under `diagram-renderer/` handle blocks, structures, wires, constants, front-panel terminals, and labels. They return typed SVG nodes.
- [`svg-node.ts`](../diagram-renderer/svg-node.ts) defines the renderer tree and serializes it, including XML escaping.
- [`DiagramPrimitive`](./diagram-primitive.ts) owns the `primResId` used by [`PlusMinusPrimitiveRenderer`](../diagram-renderer/plus-minus-primitive-renderer.ts) to identify and draw Add/Subtract operator triangles.

Renderer code should consume model data rather than performing independent heap searches. Class-name dispatch belongs in `DiagramObjectFactory`; each concrete model resolves and interprets its own heap data. Geometry transformations such as translating or combining bounds belong in [`Rectangle`](../heap-storage/rectangle.ts). Keep source references available so unsupported objects can be investigated without losing heap provenance.

## Adding a Diagram Element

1. Find a real `.vi` fixture containing the element and inspect its tag, class, attributes, bounds, terminals, and child scopes.
2. Add dispatch in `DiagramObjectFactory` and let the concrete model interpret its own heap data. Preserve the `sourceNode` reference.
3. Attach recognized visual children to their owning object in heap order. Keep nested frames in their own diagram model and scope.
4. Add renderer dispatch for the new `DiagramObject` type. Do not add a separate type-wide drawing pass that changes heap order.
5. Add or extend a sample-based test using a real `.vi` that exercises the element and verifies the relevant model/render behavior.

Existing model examples include [`DiagramPrimitive`](./diagram-primitive.ts), [`DiagramScalarConstant`](./diagram-scalar-constant.ts), [`DiagramClusterConstant`](./diagram-cluster-constant.ts), [`DiagramFrontPanelTerminal`](./diagram-front-panel-terminal.ts), and [`DiagramLabel`](./diagram-label.ts). For values from DFDS, see `DiagramScalarConstant` and the parser in `container/dfds.ts`.

## Fixtures and Tests

- [`86_test-vi_bin2.vi`](../../../../public/test-files/86_test-vi_bin2.vi) is the sample fixture used to exercise diagram render ordering; it contains wires and a structure with multiple frames.
- [`diagram-render-order.test.ts`](../../tests/diagram-render-order.test.ts) checks object-tree source order and SVG traversal using that real VI fixture.
- [`heap-importer.test.ts`](../../tests/heap-importer.test.ts) covers heap parsing against VI fixtures.

Prefer real `.vi` samples for assumptions about LabVIEW's heap representation. Small unit tests can still be useful for isolated algorithms, but they do not replace sample-based coverage of format and scope behavior. `86_test-vi_bin3.vi` is not currently a supported basis for diagram-rendering claims.

A separate Python implementation is located in `_ext_/lvkit-main/`; it can provide ideas, but it is not the architecture or source of truth for this TypeScript pipeline. Verify any behavior against the TypeScript heap models and real VI fixtures.
