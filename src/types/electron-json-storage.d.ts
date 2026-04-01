declare module "electron-json-storage" {
  interface StorageLike {
    getSync(key: string): unknown;
  }

  const storage: StorageLike;
  export default storage;
}
