import React from "react";

interface StructuredDataProps {
  data: Record<string, unknown> | Record<string, unknown>[]; // Already shaped via builders
  nonce?: string;
}

/**
 * Renders one <script type="application/ld+json"/> per data object provided.
 * Accepts a single object or an array. Ensures deterministic ordering.
 */
const StructuredData: React.FC<StructuredDataProps> = ({ data, nonce }) => {
  const list = Array.isArray(data) ? data : [data];
  return (
    <>
      {list.map((obj, i) => (
        <script
          key={i}
          type="application/ld+json"
          nonce={nonce}
          // Plain JSON; "<" escaped so a text containing "</script>" cannot
          // close the element (same value once parsed).
          dangerouslySetInnerHTML={{ __html: JSON.stringify(obj).replace(/</g, "\\u003c") }}
        />
      ))}
    </>
  );
};

export default StructuredData;
