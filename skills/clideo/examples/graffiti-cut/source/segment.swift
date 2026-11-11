// segment IMAGE OUT.png X Y : mask (white = person) of the person instance nearest to the normalized point (X, Y from top-left).
import Foundation
import Vision
import CoreImage
import AppKit

let a = CommandLine.arguments
guard a.count == 5, let px = Double(a[3]), let py = Double(a[4]) else { print("usage: segment IMAGE OUT.png X Y"); exit(2) }
guard let img = NSImage(contentsOfFile: a[1]), let cg = img.cgImage(forProposedRect: nil, context: nil, hints: nil) else { print("cannot read image"); exit(1) }
let handler = VNImageRequestHandler(cgImage: cg, options: [:])
let req = VNGeneratePersonInstanceMaskRequest()
try handler.perform([req])
guard let obs = req.results?.first else { print("no person found"); exit(3) }
let ctx = CIContext()
var best: (IndexSet.Element, Double)? = nil
var bestMask: CIImage? = nil
for i in obs.allInstances {
    let buf = try obs.generateScaledMaskForImage(forInstances: [i], from: handler)
    let ci = CIImage(cvPixelBuffer: buf)
    let w = Int(ci.extent.width), h = Int(ci.extent.height)
    var px8 = [UInt8](repeating: 0, count: w * h * 4)
    ctx.render(ci, toBitmap: &px8, rowBytes: w * 4, bounds: ci.extent, format: .RGBA8, colorSpace: CGColorSpaceCreateDeviceRGB())
    var sx = 0.0, sy = 0.0, n = 0.0, dmin = 9.0
    var y = 0
    while y < h { var x = 0
        while x < w { if px8[(y * w + x) * 4] > 127 { let fx = Double(x) / Double(w), fy = Double(y) / Double(h)
                sx += fx; sy += fy; n += 1; let d = hypot(fx - px, fy - py); if d < dmin { dmin = d } }
            x += 4 }
        y += 4 }
    if n == 0 { continue }
    print("instance \(i): centre \(String(format: "%.2f %.2f", sx / n, sy / n)) area \(Int(n)) nearest \(String(format: "%.3f", dmin))")
    if best == nil || dmin < best!.1 { best = (i, dmin); bestMask = ci }
}
guard let m = bestMask else { print("no instance"); exit(3) }
let rep = NSBitmapImageRep(ciImage: m)
try rep.representation(using: .png, properties: [:])!.write(to: URL(fileURLWithPath: a[2]))
print("picked instance \(best!.0)")
