import { mkdir, writeFile } from "node:fs/promises";
import { dirname, resolve } from "node:path";
import { RESULTS_DIR, runAll, runOne } from "./probes";

const command = process.argv[2] ?? "all";

if (command === "all") {
  const result = await runAll();
  const output = process.env.MPW_RESULT ?? resolve(RESULTS_DIR, "ts.json");
  await mkdir(dirname(output), { recursive: true });
  await writeFile(output, `${JSON.stringify(result, null, 2)}\n`);
  console.log(JSON.stringify(result.summary));
  if (result.summary.fail > 0 || result.summary.error > 0) {
    process.exitCode = 1;
  }
} else {
  const result = await runOne(command);
  console.log(JSON.stringify(result, null, 2));
  if (result.status === "fail" || result.status === "error") {
    process.exitCode = 1;
  }
}
