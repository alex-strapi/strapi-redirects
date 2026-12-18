// Admin routes use Strapi's default admin authentication. Don't add `auth: false` here: it would
// let anyone manage redirects without logging in.
const route = (method: string, path: string, handler: string) => ({
  method,
  path,
  handler,
  config: { policies: [] },
});

export default [
  route('GET', '/content-types', 'settingsController.getContentTypes'),
  route('GET', '/settings', 'settingsController.getSettings'),
  route('POST', '/settings', 'settingsController.updateSettings'),
  // Static paths must come before `/:id`, or the router treats them as an id.
  route('GET', '/export', 'redirectsController.export'),
  route('POST', '/import', 'redirectsController.import'),
  route('GET', '/:id', 'redirectsController.findOne'),
  route('GET', '/', 'redirectsController.findAll'),
  route('POST', '/', 'redirectsController.create'),
  route('PUT', '/:id', 'redirectsController.update'),
  route('DELETE', '/:documentId', 'redirectsController.delete'),
];
