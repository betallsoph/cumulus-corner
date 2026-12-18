import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  PUBLIC_UPLOAD_API: {
    public: true,
    static: true,
    description: "Upload API base URL; leave unset for mock data.",
    schema: (value) => value ?? "",
  },
});