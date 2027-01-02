import subappData from '../../examples/subapp/files.json';
import subappGraph from '../../examples/subapp/graph.json';
import subappGraphMap from '../../examples/subapp/graph_map.json';
import tortoiseData from '../../examples/tortoise/files.json';
import tortoiseGraph from '../../examples/tortoise/graph.json';
import tortoiseGraphMap from '../../examples/tortoise/graph_map.json';
import type { DependencyGraph, GraphMap } from '../../components/dependencyGraph/types';
import type { ExampleProjectConfig } from './types';
import { subappSnippets, tortoiseSnippets } from './sources';

export const subappProject: ExampleProjectConfig = {
  id: 'subapp',
  srcDir: 'example_projects/subapp_demo',
  files: subappData.files as { path: string }[],
  snippets: subappSnippets,
  endpointMap: {},
  graph: subappGraph as DependencyGraph,
  graphMap: subappGraphMap as GraphMap,
};

export const tortoiseProject: ExampleProjectConfig = {
  id: 'tortoise',
  srcDir: 'example_projects/tortoise_demo',
  files: tortoiseData.files as { path: string }[],
  snippets: tortoiseSnippets,
  endpointMap: {},
  graph: tortoiseGraph as DependencyGraph,
  graphMap: tortoiseGraphMap as GraphMap,
};
