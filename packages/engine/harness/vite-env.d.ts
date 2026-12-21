// What Vite makes of an import that ends in "?worker&url": the address of the module, built to run as a Worker.
declare module "*?worker&url" {
  const url: string;
  export default url;
}
