import { defineEnvVars } from "@sveltejs/kit/env";

export const variables = defineEnvVars({
  PUBLIC_DOWNLOAD_API: {
    public: true,
    static: true,
    description: "Download API base URL; leave unset for mock data.",
    schema: (value) => value ?? "",
  },
});