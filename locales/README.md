# SmartGridTwin ID and EN

The original public paths serve Indonesian. The matching English site lives under /en/. No language redirect depends on cookies or the browser. Each version has a self-canonical URL and reciprocal id, en and x-default links. The default points to the original Indonesian URL. The sitemap lists both versions. Project hash links stay on the same origin.

## Editing text

- Keep the simulation, model schema, asset identifiers, persisted user data and calculation workers language independent.
- Write page copy in the source templates. Add the matching English text to pages.en.json. The original English electricity guide has an Indonesian catalog in article.id.json.
- Use interface.en.json and interface.id.json for UI messages. The build uses parse5 for HTML and Acorn for UI literals. It leaves keys, selectors and file formats intact. Keep option values explicit. Put short model messages in labels.json and use display at the presentation boundary. Use parameters.json and columns.json for readable labels on fixtures and tables.
- Capture the visible controls and labels for each locale when changing the guide images in guides/. The English home cards use screenshots of the running 3D models. Files under qa/ are internal test output.

## Verification

Run npm test and npm run build with SMARTGRID_RELEASE_SHA set to the 40-character commit. Run node test/check-locales.mjs and start the local server with npm run qa. Set SMARTGRID_ENGINEERING_URL to the server address. Run npm run test:locales, npm run test:analytics and the affected engineering suites. Set SMARTGRID_QA_EVIDENCE to a unique directory for each browser suite.

After publishing the same dist tree, node test/check-locales.mjs --live checks the public release, 56 URLs and assets. Run test/browser-locales.mjs --smoke against the canonical origin with synthetic analytics traffic blocked. A matching URL and sitemap do not confirm search indexing.

## Analytics

Public page views use the existing SmartGridTwin stream. The site_language event parameter is id or en and is registered as Bahasa situs. The tag sends a public pathname without search or hash. Study interactions require local opt-in with automatic pageviews disabled. Project workspaces do not load the tag.
