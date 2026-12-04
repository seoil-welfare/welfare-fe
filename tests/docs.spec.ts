import { test, expect } from "./fixtures";
import { readFileSync, existsSync } from "node:fs";
import { resolve } from "node:path";

const readme = readFileSync("README.md", "utf8");

// README가 가리키는 파일 (링크·이미지). 외부 주소와 #앵커는 뺀다
const linked = [...readme.matchAll(/\]\(([^)\s]+)\)|src="([^"]+)"/g)]
  .map((m) => decodeURIComponent((m[1] ?? m[2]).split("#")[0]))
  .filter((path) => path && !/^https?:/.test(path));

// "코드 구조"에 적은 폴더
const structure = readme.match(/## 코드 구조\s+```text\r?\n([\s\S]*?)```/)?.[1] ?? "";
const folders: string[] = [];
let parent = "";
for (const line of structure.split(/\r?\n/)) {
  const name = line.trim().split(/\s+/)[0];
  if (!name?.endsWith("/")) continue;
  const nested = /^\s{2,}/.test(line);   // 두 칸 이상 들여쓴 줄은 바로 위 최상위 폴더 안
  if (!nested) parent = name;
  folders.push(nested ? parent + name : name);
}

test("12-04 README 링크와 이미지가 실제 파일을 가리킨다", () => {
  expect(linked.length).toBeGreaterThan(0);
  expect(linked.filter((path) => !existsSync(resolve(path)))).toEqual([]);
});

test("12-04 README 코드 구조의 폴더가 실제로 있다", () => {
  expect(folders).toContain("src/services/");
  expect(folders.filter((path) => !existsSync(resolve(path)))).toEqual([]);
});

test("12-04 README에 지난 내용·개인 경로가 남아 있지 않다", () => {
  expect(readme).not.toContain("실제로 저장하지 않음");
  expect(readme).not.toContain("useStatsDiaries");
  expect(readme).not.toContain("C:\\Users\\lante");
  expect(readme).not.toContain("cd project\\front");
});
