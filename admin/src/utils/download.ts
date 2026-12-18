/**
 * Save text as a file in the browser.
 */
export function downloadTextFile(filename: string, contents: string, type = 'text/csv') {
  const blob = new Blob([contents], { type: `${type};charset=utf-8` });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export const SAMPLE_CSV = `source,destination,permanent
/old-page,/new-page,true
/summer-sale,/offers,false
/blog/old-post,https://example.com/blog/new-post,true
`;
