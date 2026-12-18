# Strapi Plugin for Managing Redirects

This plugin provides a simple way to manage URL redirects within Strapi (v5), allowing developers and content managers to create and handle redirects directly from the CMS. The plugin does not automatically handle redirects on the server side, but instead offers a structured API that your frontend application (like a Next.js site) can use to implement redirection logic.

[![npm](https://img.shields.io/npm/v/strapi-v5-redirects.svg)](https://www.npmjs.com/package/strapi-v5-redirects)
[![CI](https://github.com/alex-strapi/strapi-redirects/actions/workflows/ci.yml/badge.svg)](https://github.com/alex-strapi/strapi-redirects/actions/workflows/ci.yml)
[![Maintenance](https://img.shields.io/badge/Maintained%3F-yes-green.svg)](https://github.com/alex-strapi/strapi-redirects/graphs/commit-activity)
[![License: MIT](https://img.shields.io/github/license/alex-strapi/strapi-redirects)](https://github.com/alex-strapi/strapi-redirects/blob/main/LICENSE)
[![Twitter: webbist](https://img.shields.io/twitter/follow/webbist.svg?style=social)](https://twitter.com/webbist)

## Features

- **Admin Panel Integration:** Adds a "Redirects" section to the Strapi admin panel, with search, sorting, pagination and bulk delete.
- **Flexible Redirects Management:** Create and manage redirects by specifying the source URL (`Source`), the destination URL (`Destination`), and whether the redirect is permanent (`Permanent`).
- **CSV Import and Export:** Import redirects in bulk from a CSV file, with a preview of every row before anything is saved, and export all redirects to CSV.
- **Redirect Suggestions:** When the URL field of an entry (for example its `slug`) changes, the plugin offers to create a redirect from the old URL to the new one. URL patterns such as `/blog/[field]` or `/[locale]/[field]` are supported.
- **API Endpoint:** Redirects are accessible via a structured API endpoint at `/api/redirects`, making it easy for frontend applications to fetch and implement redirects.
- **Redirect Validation:** Prevents duplicate sources and redirect loops, including loops through a chain of redirects.

## Getting Started

### Requirements

- Strapi 5
- A Node.js version your Strapi release supports

### Installation

1. Install the plugin using npm or yarn:

```sh
npm install strapi-v5-redirects
# or
yarn add strapi-v5-redirects
```

2. Enable the plugin in Strapi by adding it to your `./config/plugins.js` (or `.ts`):

```js
module.exports = ({ env }) => ({
  // Other plugin configurations...
  redirects: {
    enabled: true,
  },
});
```

3. Rebuild the admin panel and restart your Strapi server for the changes to take effect.

## How to Use

1. Access the Strapi admin panel and open `Redirects` from the main menu.
2. To add a new redirect, click `Add a Redirect` and fill in the `Source`, `Destination`, and `Permanent` fields.
3. After saving, the new redirect is available at the `/api/redirects` endpoint.
4. To fetch redirects, send a GET request to `/api/redirects`. The response is a JSON array of every redirect, each with `source`, `destination` and `permanent`.
5. Give your frontend access to that endpoint: either allow `Redirects > findAll` for the right role in **Settings > Users & Permissions plugin > Roles**, or use an [API token](https://docs.strapi.io/cms/features/api-tokens).

> **Security:** only grant the `findAll` (and, if you need it, `findOne`) permission publicly. The content API also exposes `create`, `update`, `delete` and `import`; grant those only to roles or tokens you trust. The admin routes the plugin's own screens use always require an admin login.

### Strapi REST API Response Limits (optional)

`/api/redirects` returns every redirect in one response, so it is not affected by Strapi's REST `defaultLimit` and `maxLimit` settings.

### Importing Redirects

Click **Import** and choose (or drag in) a CSV file with `source` and `destination` columns. An optional `permanent` column accepts `true`/`false`, `yes`/`no`, `1`/`0`, `permanent`/`temporary` or a status code (`301`/`308` for permanent, `302`/`307` for temporary); it defaults to temporary when missing. Column names are case-insensitive. Both relative paths and absolute URLs are supported.

```csv
source,destination,permanent
/old-page,/new-page,true
/summer-sale,/offers,false
/blog/old-post,https://example.com/blog/new-post,true
```

Before importing, the plugin shows every row and flags problems: missing values, rows that redirect to themselves, duplicate sources and loops. By default, rows whose source already exists are skipped as duplicates; tick **Update redirects that already exist** to replace them instead. After the import, a summary shows what was created, updated, skipped or failed.

The import endpoint accepts at most 10,000 rows per request.

### Exporting Redirects

Click **Export** to download every redirect as a CSV file in the same format the importer reads, so you can edit redirects in a spreadsheet and import them again.

### Redirect Suggestions

In **Settings > Redirects**, turn on **Suggest redirects** for a content type and pick its URL field (usually `slug`). When an editor changes that field on an existing entry, a prompt in the edit view offers to create a redirect from the old URL to the new one.

The **URL pattern** controls how the field becomes a URL:

| Pattern               | Field value | Locale | Redirect source  |
| --------------------- | ----------- | ------ | ---------------- |
| `/[field]` (default)  | `my-post`   |        | `/my-post`       |
| `/blog/[field]`       | `my-post`   |        | `/blog/my-post`  |
| `/[locale]/[field]`   | `my-post`   | `fr`   | `/fr/my-post`    |

## Example Usage with Next.js

This plugin is ideal for content editors or SEO specialists managing redirects in a headless CMS setup. Here's how you can integrate it with a Next.js project:

1. Fetch redirects during the build process to include them in `next.config.js`.

Example script for fetching redirects:

```js
// redirects.js
const getRedirects = async () => {
  const res = await fetch('http://localhost:1337/api/redirects', {
    headers: { Authorization: `Bearer ${process.env.STRAPI_API_TOKEN}` },
  });
  const redirects = await res.json();

  // Already in the shape Next.js expects: { source, destination, permanent }
  return redirects;
};

module.exports = getRedirects;
```

Incorporate the fetched redirects into `next.config.js`:

```js
const getRedirects = require('./redirects');

module.exports = {
  // Other configurations...
  redirects: () => getRedirects(),
};
```

## Development

This repository uses Yarn 4 (via Corepack) and Node.js 22.

```sh
corepack enable
yarn install
yarn test          # unit tests (Vitest)
yarn test:ts:back  # type-check the server code
yarn test:ts:front # type-check the admin panel
yarn build
yarn verify
```

To try the plugin in a local Strapi project, run `yarn watch:link` here and follow the instructions it prints.

## Contributions

Contributions in the form of translations, feature enhancements, and bug fixes are highly encouraged and appreciated.

Feel free to reach out or submit pull requests on GitHub if you're interested in contributing to the development of this plugin.

## License

This plugin is available under the MIT License. For more information, please refer to the LICENSE file in the repository.
