import { requestOpenFile } from '@renderer/services/open-file.service'
import { getWorkingPath } from './workingPath'

export const openFileInWorkspace = (path: string): void => {
  const workingPath = getWorkingPath()
  const isAbsolute = path.startsWith('/') || /^[a-zA-Z]:[\\/]/.test(path)
  const filePath =
    isAbsolute || !workingPath ? path : `${workingPath}/${path.replace(/^\.\//, '')}`
  requestOpenFile(filePath, filePath.split(/[\\/]/).pop() || filePath)
}