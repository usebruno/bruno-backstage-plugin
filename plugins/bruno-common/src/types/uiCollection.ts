export interface UiCollectionRow {
  name: string;
  title: string;
  url: string;
  owner?: string | null;
  partOf: string[];
  createdBy: string;
  createdAt: string;
}
