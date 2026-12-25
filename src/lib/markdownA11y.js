/**
 * Rehype plugin for article Markdown (react-markdown + remark-gfm).
 *
 * - GFM task-list checkboxes are locally checkable and get an accessible name (the item text): they
 *   were rendered as unnamed <input type="checkbox" disabled> (axe "label").
 * - Tables are wrapped in a horizontally scrollable region that keyboard users
 *   can focus and screen readers can name (axe "scrollable-region-focusable").
 * - Code blocks (<pre>, which scroll horizontally) get the same treatment.
 *
 * Plain CommonJS so the guard in scripts/a11y-guards.test.js can run it
 * without a TypeScript toolchain.
 */

function textOf(node) {
  if (!node) return "";
  if (node.type === "text") return node.value;
  return (node.children || []).map(textOf).join("");
}

function hasClass(node, name) {
  const cls = node && node.properties && node.properties.className;
  return Array.isArray(cls) ? cls.includes(name) : typeof cls === "string" && cls.split(/\s+/).includes(name);
}

// The evaluation guide's CSV schema has a stable id and question in
// columns 1 and 3. Keep the other fields with their original column names.
function exampleRecords(headers, rows) {
  const el = (tagName, children) => ({ type: "element", tagName, properties: {}, children });
  const records = rows.map((row) => {
    const cells = row.children.filter((n) => n.tagName === "td");
    const summary = el("summary", [
      ...cells[0].children, { type: "text", value: " · " }, ...cells[2].children,
    ]);
    const fields = headers.flatMap((header, index) =>
      index === 0 || index === 2 ? [] : [el("dt", header.children), el("dd", cells[index].children)],
    );
    return el("details", [summary, el("dl", fields)]);
  });
  return { ...el("div", records), properties: { className: ["example-records"] } };
}

/** @param {{ tableLabel?: string, codeLabel?: string, headings?: { title: string, id: string }[], evaluation?: boolean, counter?: { table: number, code: number } }} [options] */
function rehypeArticleA11y(options = {}) {
  const tableLabel = options.tableLabel || "Table";
  const codeLabel = options.codeLabel || "Code";

  // A shared counter keeps names unique when one page renders several Markdown blocks.
  const shared = options.counter;
  let tableCount = 0;
  let codeCount = 0;
  function walk(node, taskItem) {
    if (!node.children) return;
    for (let i = 0; i < node.children.length; i += 1) {
      const child = node.children[i];
      if (child.type !== "element") continue;
      const props = (child.properties = child.properties || {});

      if (child.tagName === "h2" && options.headings) {
        const heading = options.headings.find((h) => h.title === textOf(child).trim());
        if (heading) props.id = heading.id;
      }

      if (child.tagName === "table") {
        const head = child.children.find((n) => n.tagName === "thead");
        const headers = head?.children.find((n) => n.tagName === "tr")?.children
          .filter((n) => n.tagName === "th") || [];
        const body = child.children.find((n) => n.tagName === "tbody");
        const rows = body?.children.filter((n) => n.tagName === "tr") || [];
        if (options.evaluation && headers.length === 10 && textOf(headers[0]) === "id" && rows.length) {
          node.children[i] = exampleRecords(headers, rows);
          continue;
        }
        // Preserve the native headings for screen readers. The visible labels
        // are only needed when CSS stacks a row on a narrow screen.
        if (headers.length && rows.length) {
          for (const row of rows) {
            row.children.filter((n) => n.tagName === "td").forEach((cell, index) => {
              cell.children.unshift({
                type: "element",
                tagName: "span",
                properties: { className: ["cell-label"], ariaHidden: true },
                children: [{ type: "text", value: textOf(headers[index]) }],
              });
            });
          }
        }
        const wrapper = {
          type: "element",
          tagName: "div",
          properties: {
            className: ["my-6", "overflow-x-auto"],
            tabIndex: 0,
            role: "region",
            ariaLabel: `${tableLabel} ${++tableCount}`,
          },
          children: [child],
        };
        const cls = Array.isArray(props.className) ? props.className : props.className ? [props.className] : [];
        if (!cls.includes("w-full")) props.className = ["w-full", ...cls];
        node.children[i] = wrapper;
        walk(child, taskItem);
        continue;
      }

      if (child.tagName === "pre") {
        if (options.evaluation) props.className = ["csv-header"];
        props.tabIndex = 0;
        props.role = "region";
        props.ariaLabel = `${codeLabel} ${++codeCount}`;
      }

      if (child.tagName === "input" && props.type === "checkbox" && taskItem) {
        delete props.disabled;
        props.defaultChecked = Boolean(props.checked);
        delete props.checked;
        if (!props.ariaLabel && !props.ariaLabelledBy) {
          const label = textOf(taskItem).replace(/\s+/g, " ").trim();
          if (label) props.ariaLabel = label;
        }
      }

      const nextTaskItem = child.tagName === "li" && hasClass(child, "task-list-item") ? child : taskItem;
      walk(child, nextTaskItem);
    }
  }

  return (tree) => {
    tableCount = shared ? shared.table : 0;
    codeCount = shared ? shared.code : 0;
    walk(tree, null);
    if (shared) {
      shared.table = tableCount;
      shared.code = codeCount;
    }
  };
}

module.exports = { rehypeArticleA11y };
