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

/** @param {{ tableLabel?: string, codeLabel?: string, headings?: { title: string, id: string }[], scrollHint?: string, counter?: { table: number, code: number } }} [options] */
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
          .filter((n) => n.tagName === "th").map(textOf) || [];
        // Turn wide datasets into labelled records on phones, keeping native
        // table markup and column headers available to assistive technology.
        if (headers.length >= 7) {
          props.className = ["record-table"];
          const body = child.children.find((n) => n.tagName === "tbody");
          for (const row of body?.children || []) {
            row.children?.filter((n) => n.tagName === "td").forEach((cell, index) => {
              cell.properties.dataColumn = headers[index].replaceAll("_", " ");
            });
          }
        } else if (options.scrollHint && headers.length >= 3) {
          node.children.splice(i++, 0, {
            type: "element",
            tagName: "p",
            properties: { className: ["table-hint"] },
            children: [{ type: "text", value: options.scrollHint + " →" }],
          });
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
