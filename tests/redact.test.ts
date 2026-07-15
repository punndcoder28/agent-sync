import { describe, it, expect } from "vitest";
import { redactMcpServers, isSensitiveKey } from "../src/redact.js";
import { mcpEqual, mergeMcpServer } from "../src/mcp-normalize.js";

describe("redact", () => {
  it("flags sensitive keys", () => {
    expect(isSensitiveKey("MDB_MCP_CONNECTION_STRING")).toBe(true);
    expect(isSensitiveKey("GITHUB_TOKEN")).toBe(true);
    expect(isSensitiveKey("command")).toBe(false);
  });

  it("redacts env values in MCP servers for display", () => {
    const out = redactMcpServers({
      mongodb: {
        command: "npx",
        args: ["-y", "mongodb-mcp-server@latest"],
        env: { MDB_MCP_CONNECTION_STRING: "mongodb+srv://user:pass@host/db" },
      },
    });
    const env = (out.mongodb as { env: Record<string, string> }).env;
    expect(env.MDB_MCP_CONNECTION_STRING).toContain("REDACTED");
    expect(env.MDB_MCP_CONNECTION_STRING).not.toContain("user:pass");
  });
});

describe("mcp normalize", () => {
  it("considers equal servers equal", () => {
    expect(
      mcpEqual(
        { command: "npx", args: ["-y", "x"] },
        { command: "npx", args: ["-y", "x"], enabled: undefined },
      ),
    ).toBe(true);
  });

  it("merges env keys", () => {
    const m = mergeMcpServer(
      { command: "npx", env: { A: "1" } },
      { command: "npx", env: { B: "2" } },
    );
    expect(m.env).toEqual({ A: "1", B: "2" });
  });
});
