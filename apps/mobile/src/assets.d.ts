/** Metro resolves an imported image to the id of its bundled asset. */
declare module '*.jpg' {
  const asset: number
  export default asset
}
