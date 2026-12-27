import { expect, test } from "vitest";

const read = (files: Record<string, string>) =>
  Object.entries(files).map(([path, text]) => ({
    path: path.replace("/src/", "@/"),
    slice: path.match(/features\/(\w+)/)?.[1],
    text,
  }));
const sheets = read(
  import.meta.glob("/src/**/*.css", {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);
const components = read(
  import.meta.glob(["/src/**/*.tsx", "!/src/**/*test*"], {
    query: "?raw",
    import: "default",
    eager: true,
  }),
);

const classesIn = (css: string) =>
  new Set(
    css
      .replace(/\/\*[^]*?\*\//g, "")
      .match(/\.[a-z][\w-]*/g)
      ?.map((name) => name.slice(1)),
  );
/** Those that every slice can use: of shared/ and of the app. */
const common = classesIn(
  sheets.map(({ slice, text }) => (slice ? "" : text)).join(),
);

test("global.css has every stylesheet", () => {
  const list = sheets.find(({ path }) => path === "@/app/global.css")!;
  const imported = [...list.text.matchAll(/^@import "(.+)";/gm)];
  expect(imported.map(([, path]) => path).sort()).toEqual(
    sheets.filter((sheet) => sheet !== list).map(({ path }) => path),
  );
});

// Class names are global. So a new one could change how another slice looks, and nobody would notice.
test("no two slices have a class of the same name", () => {
  const names = sheets
    .filter(({ slice }) => slice)
    .flatMap(({ text }) => [...classesIn(text)])
    .filter((name) => !common.has(name));
  expect(names.filter((name, i) => names.indexOf(name) !== i)).toEqual([]);
});

test("a slice uses only its own classes and the common ones", () => {
  const wrong = components.flatMap(({ path, slice, text }) => {
    const own = classesIn(
      sheets.find((sheet) => slice && sheet.slice === slice)?.text ?? "",
    );
    return [...text.matchAll(/className="(.+?)"/g)]
      .flatMap(([, names]) => names.split(" "))
      .filter((name) => !own.has(name) && !common.has(name))
      .map((name) => `${path}: ${name}`);
  });
  expect(wrong).toEqual([]);
});
