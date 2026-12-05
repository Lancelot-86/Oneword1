import { QueryClient } from "@tanstack/react-query";
import { createRouter, rootRouteId } from "@tanstack/react-router";
import { describe, expect, it } from "vitest";

import { routeTree } from "@/routeTree.gen";
import { parseHashView } from "@/lib/oneword/routing";

// Match routes without running loaders or rendering: loaders may need a server or
// network the test run lacks, and jsdom never loads the stylesheets React waits on.
describe("App routing", () => {
  it("matches a page for / instead of falling back to not found", () => {
    const router = createRouter({ routeTree, context: { queryClient: new QueryClient() } });

    const matches = router.matchRoutes("/");

    expect(matches.at(-1)?.routeId).not.toBe(rootRouteId);
  });

  it("opens the personal comment list and its picture deep links", () => {
    const imageId = "9c262ae3-0864-4d0b-a87f-55e6139dc917";
    expect(parseHashView("#/my-words")).toEqual({ kind: "my-words" });
    expect(parseHashView(`#/picture/${imageId}`)).toEqual({ kind: "picture", imageId });
  });
});
