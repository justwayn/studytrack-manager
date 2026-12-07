export function LegacyAssets({ workspace = false }: { workspace?: boolean }) {
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-css-tags -- Reuse the checked-in legacy workspace stylesheet. */}
      <link rel="stylesheet" href="/assets/workspace.css" precedence="legacy" />
      {/* eslint-disable-next-line @next/next/no-css-tags -- Preserve the legacy cascade after workspace.css. */}
      <link rel="stylesheet" href="/assets/layout-fixes.css" precedence="legacy" />
      {workspace && <a className="skip-link" href="#main">Skip to content</a>}
    </>
  );
}
