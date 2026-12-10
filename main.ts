
import "dotenv/config";

import { StdioServerTransport } from
  "@modelcontextprotocol/server/stdio";

import { createServer } from "./server.js";

async function main() {
  const server = createServer();
  const transport = new StdioServerTransport();

  await server.connect(transport);
}

main().catch((error) => {
  console.error("Image Gallery MCP server failed:", error);
  process.exit(1);
});
