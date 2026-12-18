/**
 * A tiny in-memory stand-in for `strapi.documents('plugin::redirects.redirect')`, supporting the
 * filters the plugin uses: equality on a field and `{ documentId: { $ne } }`.
 */
export interface StoredRedirect {
  documentId: string;
  source: string;
  destination: string;
  permanent: boolean;
}

const matches = (doc: Record<string, any>, filters: Record<string, any> = {}) =>
  Object.entries(filters).every(([key, condition]) => {
    if (condition && typeof condition === 'object' && '$ne' in condition) {
      return doc[key] !== condition.$ne;
    }
    return doc[key] === condition;
  });

export function createFakeStrapi(initial: Omit<StoredRedirect, 'documentId'>[] = []) {
  let nextId = 1;
  const store: StoredRedirect[] = initial.map((r) => ({ ...r, documentId: `doc-${nextId++}` }));

  const documents = {
    findMany: async ({ filters, limit }: { filters?: any; limit?: number } = {}) => {
      const found = store.filter((doc) => matches(doc, filters)).map((doc) => ({ ...doc }));
      return typeof limit === 'number' && limit > 0 ? found.slice(0, limit) : found;
    },
    findOne: async ({ documentId }: { documentId: string }) =>
      store.find((doc) => doc.documentId === documentId) ?? null,
    count: async ({ filters }: { filters?: any } = {}) =>
      store.filter((doc) => matches(doc, filters)).length,
    create: async ({ data }: { data: Omit<StoredRedirect, 'documentId'> }) => {
      const doc = { ...data, documentId: `doc-${nextId++}` };
      store.push(doc);
      return { ...doc };
    },
    update: async ({ documentId, data }: { documentId: string; data: Partial<StoredRedirect> }) => {
      const doc = store.find((d) => d.documentId === documentId);
      if (!doc) return null;
      Object.assign(doc, data);
      return { ...doc };
    },
    delete: async ({ documentId }: { documentId: string }) => {
      const index = store.findIndex((d) => d.documentId === documentId);
      return index === -1 ? null : store.splice(index, 1)[0];
    },
  };

  const strapi = {
    documents: () => documents,
    log: { error: () => {}, warn: () => {}, info: () => {} },
  };

  return { strapi, store };
}

/** Install a fake as the global `strapi` the plugin's helpers use. */
export function installFakeStrapi(initial: Omit<StoredRedirect, 'documentId'>[] = []) {
  const fake = createFakeStrapi(initial);
  (globalThis as any).strapi = fake.strapi;
  return fake;
}
