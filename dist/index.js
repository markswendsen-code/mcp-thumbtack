#!/usr/bin/env node
import { startServer } from "./server.js";
import { getBrowserManager } from "./browser.js";
// Handle graceful shutdown
process.on("SIGINT", async () => {
    process.stderr.write("Shutting down Thumbtack MCP server...\n");
    const manager = getBrowserManager();
    await manager.close();
    process.exit(0);
});
process.on("SIGTERM", async () => {
    process.stderr.write("Shutting down Thumbtack MCP server...\n");
    const manager = getBrowserManager();
    await manager.close();
    process.exit(0);
});
process.on("uncaughtException", async (error) => {
    process.stderr.write(`Uncaught exception: ${error.message}\n`);
    const manager = getBrowserManager();
    await manager.close().catch(() => { });
    process.exit(1);
});
process.on("unhandledRejection", async (reason) => {
    process.stderr.write(`Unhandled rejection: ${reason}\n`);
});
// Start the MCP server
startServer().catch((error) => {
    process.stderr.write(`Failed to start server: ${error.message}\n`);
    process.exit(1);
});
