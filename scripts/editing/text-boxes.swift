// 用 Apple Vision 找图里的文字框：去字流水线拿它做遮罩，去完再跑一遍看还剩多少字
// 用法：swift scripts/editing/text-boxes.swift <图片...> > boxes.json
// 输出：{ 文件路径: { "chars": 字数, "boxes": [[x, y, w, h], ...] } }，坐标是像素、左上角为原点
import Foundation
import ImageIO
import Vision

var output: [String: Any] = [:]
for path in CommandLine.arguments.dropFirst() {
  let url = URL(fileURLWithPath: path)
  guard let source = CGImageSourceCreateWithURL(url as CFURL, nil),
    let props = CGImageSourceCopyPropertiesAtIndex(source, 0, nil) as? [CFString: Any],
    let width = props[kCGImagePropertyPixelWidth] as? Double,
    let height = props[kCGImagePropertyPixelHeight] as? Double
  else { continue }

  var request = RecognizeTextRequest()
  request.recognitionLanguages = [Locale.Language(identifier: "zh-Hans"), Locale.Language(identifier: "en-US")]
  let lines = try await request.perform(on: url)

  var chars = 0
  var boxes: [[Int]] = []
  for line in lines {
    guard let text = line.topCandidates(1).first?.string else { continue }
    chars += text.count
    // Vision 的归一化坐标原点在左下角，转成像素、左上角原点
    let r = line.boundingBox.cgRect
    boxes.append([Int(r.minX * width), Int((1 - r.maxY) * height), Int(r.width * width), Int(r.height * height)])
  }
  output[path] = ["chars": chars, "boxes": boxes]
}
let data = try JSONSerialization.data(withJSONObject: output, options: [.sortedKeys])
print(String(data: data, encoding: .utf8)!)
