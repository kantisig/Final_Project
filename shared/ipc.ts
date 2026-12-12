// IPC channel names shared between the main process and the preload bridge so
// they can never drift out of sync.
export const IPC = {
  OpenProject: 'fs:openProject',
  ReadTree: 'fs:readTree',
  ReadFile: 'fs:readFile',
  ReadBinary: 'fs:readBinary',
  WriteFile: 'fs:writeFile',
  CreateFile: 'fs:createFile',
  CreateFolder: 'fs:createFolder',
  RenameEntry: 'fs:renameEntry',
  DeleteEntry: 'fs:deleteEntry',
  CopyAsset: 'fs:copyAsset',
  EnsureThaiFonts: 'fs:ensureThaiFonts',
  CleanAux: 'fs:cleanAux',
  GetBundledFontsDir: 'fs:getBundledFontsDir',
  Compile: 'compiler:compile',
  TestCompiler: 'compiler:test',
  GetSettings: 'settings:get',
  SaveSettings: 'settings:save',
  PrintPages: 'pdf:printPages',
  ExportPages: 'pdf:exportPages',
  SyncTexEdit: 'synctex:edit',
  SyncTexView: 'synctex:view',
  MenuAction: 'menu:action',
  ProjectOpened: 'project:opened'
} as const
