export const environment = {
  production: false,
  apiUrl: 'http://localhost:8000',
  // true only in the `demo` build: the API is faked in the browser
  // (src/app/demo/mock-backend.interceptor.ts) and routes use the URL hash,
  // so the app can be opened as a static page with no server.
  demo: false,
};
