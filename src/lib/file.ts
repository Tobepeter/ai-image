// 工程内文件地址，开发服务直接从根目录提供；上传的 data URL 原样用
export function fileUrl(file: string) {
  return file.startsWith('data:') ? file : `/${file}`
}
