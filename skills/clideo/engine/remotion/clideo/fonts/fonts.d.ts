// Font files imported as URLs by the bundler.
declare module "*.woff2" {
  const url: string;
  export default url;
}
