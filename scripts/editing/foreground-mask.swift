// Apple Vision 自带的前景抠图（和相册里“拷贝主体”同一套能力），把所有前景实例合成一张蒙版
// 用法：swift scripts/editing/foreground-mask.swift <输出目录> <图片...>
// 输出：每张图一个同名 .png 灰度蒙版（白色是主体），stdout 打印每张的毫秒数 JSON
import CoreImage
import Foundation
import Vision

let args = CommandLine.arguments
let outDir = URL(fileURLWithPath: args[1])
try FileManager.default.createDirectory(at: outDir, withIntermediateDirectories: true)
let context = CIContext()
var timing: [String: Int] = [:]

for path in args.dropFirst(2) {
  let url = URL(fileURLWithPath: path)
  let start = Date()
  let request = VNGenerateForegroundInstanceMaskRequest()
  let handler = VNImageRequestHandler(url: url)
  try handler.perform([request])
  let name = url.deletingPathExtension().lastPathComponent
  let target = outDir.appendingPathComponent("\(name).png")
  if let observation = request.results?.first {
    let buffer = try observation.generateScaledMaskForImage(forInstances: observation.allInstances, from: handler)
    let image = CIImage(cvPixelBuffer: buffer)
    try context.writePNGRepresentation(of: image, to: target, format: .L8, colorSpace: CGColorSpaceCreateDeviceGray())
  } else {
    // 没找到主体：输出全黑蒙版
    let source = CIImage(contentsOf: url)!
    let black = CIImage(color: .black).cropped(to: source.extent)
    try context.writePNGRepresentation(of: black, to: target, format: .L8, colorSpace: CGColorSpaceCreateDeviceGray())
  }
  timing[name] = Int(Date().timeIntervalSince(start) * 1000)
}
let data = try JSONSerialization.data(withJSONObject: timing, options: [.sortedKeys])
print(String(data: data, encoding: .utf8)!)
