import { useCallback, useEffect, useState } from 'react';
import { Entity } from '@backstage/catalog-model';
import { CollectionManifest } from '@usebruno/backstage-plugin-bruno-common';

export interface CollectionDetails {
  name: string;
  title: string;
  partOf: Entity[];
  owner: Entity | null;
}

export interface CollectionDetailsState extends CollectionDetails {
  setName: (name: string) => void;
  setTitle: (title: string) => void;
  setPartOf: (partOf: Entity[]) => void;
  setOwner: (owner: Entity | null) => void;
  reset: () => void;
}

export default function useCollectionDetails(
  manifest: CollectionManifest | null,
  url: string | null,
): CollectionDetailsState {
  const [name, setName] = useState('');
  const [title, setTitle] = useState('');
  const [partOf, setPartOf] = useState<Entity[]>([]);
  const [owner, setOwner] = useState<Entity | null>(null);

  useEffect(() => {
    if (!manifest) {
      return;
    }
    setName(manifest.name || 'bruno-collection');
    setTitle(manifest.title?.trim() ?? '');
  }, [manifest, url]);

  const reset = useCallback(() => {
    setName('');
    setTitle('');
    setPartOf([]);
    setOwner(null);
  }, []);

  return {
    name,
    title,
    partOf,
    owner,
    setName,
    setTitle,
    setPartOf,
    setOwner,
    reset,
  };
}
