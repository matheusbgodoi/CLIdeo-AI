// Photogrammetry on this Mac: pictures of one still subject become a textured model and the camera of every picture.
// scan PICTURES OUT DETAIL    (called by `clideo style scan`, macOS only, nothing leaves the machine)
import Foundation
import RealityKit

func fail(_ message: String) -> Never {
    FileHandle.standardError.write(Data(("SCAN: " + message + "\n").utf8))
    exit(1)
}

let args = CommandLine.arguments
let details: [String: PhotogrammetrySession.Request.Detail] = ["preview": .preview, "reduced": .reduced, "medium": .medium, "full": .full]
guard args.count == 4, let detail = details[args[3]] else { fail("expected PICTURES OUT preview|reduced|medium|full") }
guard PhotogrammetrySession.isSupported else { fail("this Mac cannot run photogrammetry") }
let pictures = URL(fileURLWithPath: args[1]), out = URL(fileURLWithPath: args[2])
let started = Date()

var configuration = PhotogrammetrySession.Configuration()
configuration.sampleOrdering = .sequential
configuration.featureSensitivity = .high
var report: [String: Any] = ["mode": "scan", "detail": args[3], "skipped": 0]

func cameras(_ poses: PhotogrammetrySession.Poses) throws -> Int {
    var rows: [[String: Any]] = []
    for (id, pose) in poses.posesBySample {
        let q = pose.rotation.vector, t = pose.translation
        var row: [String: Any] = ["file": poses.urlsBySample[id]?.lastPathComponent ?? "", "rotation": [q.x, q.y, q.z, q.w], "position": [t.x, t.y, t.z]]
        if let k = pose.intrinsics { row["focal"] = k[0][0]; row["centre"] = [k[2][0], k[2][1]] }
        rows.append(row)
    }
    rows.sort { ($0["file"] as! String) < ($1["file"] as! String) }
    try JSONSerialization.data(withJSONObject: rows, options: [.prettyPrinted, .sortedKeys]).write(to: out.appendingPathComponent("cameras.json"))
    return rows.count
}

func finish() throws {
    report["seconds"] = Date().timeIntervalSince(started)
    try JSONSerialization.data(withJSONObject: report, options: [.prettyPrinted, .sortedKeys]).write(to: out.appendingPathComponent("report.json"))
}

let session: PhotogrammetrySession
do { session = try PhotogrammetrySession(input: pictures, configuration: configuration) } catch { fail("\(error)") }
Task {
    do {
        for try await output in session.outputs {
            switch output {
            case .requestError(_, let error): fail("\(error)")
            case .requestComplete(_, .modelFile(let url)): report["model"] = url.path
            case .requestComplete(_, .poses(let poses)): report["cameras"] = try cameras(poses)
            case .invalidSample, .skippedSample: report["skipped"] = (report["skipped"] as! Int) + 1
            case .processingComplete:
                try finish()
                exit(0)
            default: break
            }
        }
    } catch { fail("\(error)") }
}
do { try session.process(requests: [.modelFile(url: out.appendingPathComponent("model.usdz"), detail: detail), .poses]) } catch { fail("\(error)") }
RunLoop.main.run()
