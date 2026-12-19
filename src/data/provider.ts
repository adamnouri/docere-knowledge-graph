import type { GraphDataProvider, GraphDataset } from '../types/graph';
import { SYNTHETIC_DATASET } from './syntheticDataset';

/**
 * Default GraphDataProvider backed by the curated synthetic CS curriculum dataset.
 */
export class SyntheticGraphDataProvider implements GraphDataProvider {
  public readonly sourceLabel = 'Synthetic CS Curriculum Dataset (Demo)';
  public readonly isSynthetic = true;

  private readonly dataset: GraphDataset;

  public constructor(dataset: GraphDataset = SYNTHETIC_DATASET) {
    this.dataset = dataset;
  }

  public getDatasetSync(): GraphDataset {
    return this.dataset;
  }

  public async getDataset(): Promise<GraphDataset> {
    return this.dataset;
  }
}

export const defaultGraphDataProvider: GraphDataProvider =
  new SyntheticGraphDataProvider();
