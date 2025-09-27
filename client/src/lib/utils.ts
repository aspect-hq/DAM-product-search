import { type ClassValue, clsx } from "clsx"
import { twMerge } from "tailwind-merge"

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}

export function truncateFilePath(filePath: string, maxLength: number = 50): string {
  if (filePath.length <= maxLength) {
    return filePath
  }
  
  const parts = filePath.split('/')
  if (parts.length <= 2) {
    return filePath
  }
  
  const fileName = parts[parts.length - 1]
  const rootFolder = parts[0] || '/'
  
  if (rootFolder.length + fileName.length + 6 >= maxLength) {
    return `${rootFolder}/.../${fileName.slice(0, maxLength - rootFolder.length - 10)}...`
  }
  
  return `${rootFolder}/.../${fileName}`
}

export function formatFileSize(bytes: number): string {
  const units = ['B', 'KB', 'MB', 'GB']
  let size = bytes
  let unitIndex = 0
  
  while (size >= 1024 && unitIndex < units.length - 1) {
    size /= 1024
    unitIndex++
  }
  
  return `${size.toFixed(1)} ${units[unitIndex]}`
}

export function isValidVideoFile(file: File): boolean {
  const validTypes = ['video/mp4', 'video/quicktime']
  const validExtensions = ['.mp4', '.mov']
  
  return validTypes.includes(file.type) || 
         validExtensions.some(ext => file.name.toLowerCase().endsWith(ext))
}

export function revealFileInExplorer(filePath: string): boolean {
  // This would need to be implemented with a native bridge
  // For now, we'll simulate the check
  try {
    // In a real implementation, this would call a native API
    console.log(`Attempting to reveal file: ${filePath}`)
    return true
  } catch (error) {
    console.error('Failed to reveal file:', error)
    return false
  }
}
