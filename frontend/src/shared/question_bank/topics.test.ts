import { expect, test } from "vitest";
import { isWithin, samePath } from "@/shared/question_bank/topics";

const MODULE = ["Course A", "Module 1"];
const MCP = [...MODULE, "MCP"];

test("a topic is within itself and the topics above it, but not in one below it", () => {
  expect(isWithin(MCP, MCP)).toBe(true);
  expect(isWithin(MCP, MODULE)).toBe(true);
  expect(isWithin(MODULE, MCP)).toBe(false);
});

test.each([
  ["in another course", ["Course B", "Module 1"]],
  ["with a name that only begins the same", ["Course A", "Module 10"]],
  ["with a name that both parts make up", ["Course A,Module 1"]],
])("one %s is something else", (_where, other) => {
  expect(isWithin(other, MODULE)).toBe(false);
  expect(isWithin(MODULE, other)).toBe(false);
  expect(samePath(other, MODULE)).toBe(false);
});

test("only the whole path is the same topic", () => {
  expect(samePath([...MCP], MCP)).toBe(true);
  expect(samePath(MCP, MODULE)).toBe(false);
  expect(samePath(MODULE, MCP)).toBe(false);
});
