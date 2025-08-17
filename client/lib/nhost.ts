import { NhostClient } from "@nhost/nhost-js";

// Replace these with your actual Nhost project details
const nhost = new NhostClient({
  subdomain: import.meta.env.VITE_NHOST_SUBDOMAIN || "your-subdomain",
  region: import.meta.env.VITE_NHOST_REGION || "us-east-1",
});

export { nhost };
