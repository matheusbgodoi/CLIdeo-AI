// ocr.swift [--langs pt-BR,en-US] IMAGE... — macOS Vision text recognition for analyze.py.
// Prints JSON: [{"path", "lines": [{"text", "confidence", "x", "y", "w", "h"}]}], boxes normalised to the image
// with the origin at the top left.
import Foundation
import ImageIO
import Vision

var args = Array(CommandLine.arguments.dropFirst())
var languages = ["en-US"]
if args.first == "--langs", args.count >= 2 {
    languages = args[1].split(separator: ",").map(String.init)
    args.removeFirst(2)
}

var results: [[String: Any]] = []
for path in args {
    guard let source = CGImageSourceCreateWithURL(URL(fileURLWithPath: path) as CFURL, nil),
          let image = CGImageSourceCreateImageAtIndex(source, 0, nil) else {
        results.append(["path": path, "lines": [], "error": "unreadable"])
        continue
    }
    let request = VNRecognizeTextRequest()
    request.recognitionLevel = .accurate
    request.usesLanguageCorrection = false
    request.recognitionLanguages = languages
    do {
        try VNImageRequestHandler(cgImage: image, options: [:]).perform([request])
    } catch {
        results.append(["path": path, "lines": [], "error": "\(error)"])
        continue
    }
    var lines: [[String: Any]] = []
    for observation in request.results ?? [] {
        guard let best = observation.topCandidates(1).first else { continue }
        let box = observation.boundingBox
        lines.append(["text": best.string, "confidence": Double(best.confidence),
                      "x": Double(box.minX), "y": Double(1 - box.maxY), "w": Double(box.width), "h": Double(box.height)])
    }
    results.append(["path": path, "lines": lines])
}
FileHandle.standardOutput.write(try JSONSerialization.data(withJSONObject: results))
