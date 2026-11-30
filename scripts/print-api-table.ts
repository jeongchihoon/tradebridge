/** Prints the API operation table for docs/API.md:  npx tsx scripts/print-api-table.ts */
import { ops } from "../src/lib/api/operations";
import { z } from "zod";
const rows = Object.entries(ops).map(([name, d]) => {
  const shape = d.input instanceof z.ZodObject ? Object.keys(d.input.shape) : d.input instanceof z.ZodDefault && d.input.def.innerType instanceof z.ZodObject ? Object.keys((d.input.def.innerType as z.ZodObject).shape) : [];
  return `| \`${d.method}\` | \`${d.path}\` | \`${name}\` | ${shape.slice(0, 8).join(", ") || "-"}${shape.length > 8 ? ", …" : ""} |${"demoOnly" in d && d.demoOnly ? " DEMO only" : ""}`;
});
console.log("| Method | Path | Operation | Input fields |\n|---|---|---|---|\n" + rows.join("\n"));
