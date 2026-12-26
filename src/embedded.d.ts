/** Files that the build puts into the page, gzipped and base64-encoded. See build-tools/plugins.ts. */
declare module "virtual:onnx-runtime" {
  const files: { loader: string; wasm: string };
  export default files;
}

declare module "virtual:pdf-files" {
  const files: Record<string, string>;
  export default files;
}
