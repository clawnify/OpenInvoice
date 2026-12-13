export type Env = {
  Bindings: {
    DB: D1Database;
    UPLOADS?: R2Bucket;
    CLAWNIFY_TOKEN?: string;
    CLAWNIFY_SERVICES_URL?: string;
  };
};
