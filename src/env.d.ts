interface KVNamespace {
  get(key: string): Promise<string | null>;
  get(key: string, type: "arrayBuffer"): Promise<ArrayBuffer | null>;
  put(
    key: string,
    value: string | ArrayBuffer | ArrayBufferView,
    options?: { expirationTtl?: number; expiration?: number },
  ): Promise<void>;
  delete(key: string): Promise<void>;
  list(options?: {
    prefix?: string;
    limit?: number;
    cursor?: string;
  }): Promise<{ keys: { name: string }[]; list_complete?: boolean; cursor?: string }>;
}

declare module "cloudflare:workers" {
  export const env: {
    INBOX?: KVNamespace;
    SUPABASE_URL?: string;
    EMAIL?: {
      send: (message: unknown) => Promise<void>;
    };
    SUPABASE_SERVICE_ROLE_KEY?: string;
  };
}
