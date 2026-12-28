// videoframes.swift : every frame of a video's first seconds, as PNGs (macOS has no ffmpeg; AVFoundation reads the video)
//   swift videoframes.swift video.mp4 outdir seconds [from]
// Writes outdir/000.png, 001.png … (one a frame of the video, at its own rate, from the frame at `from` seconds, default 0, to the one
// at `seconds`) and prints the rate.
import AVFoundation
import ImageIO

let A = CommandLine.arguments, video = A[1], out = A[2], secs = Double(A[3])!, from = A.count > 4 ? Double(A[4])! : 0
let asset = AVURLAsset(url: URL(fileURLWithPath: video))
let sem = DispatchSemaphore(value: 0)
var fps = 30.0
Task { if let t = try? await asset.loadTracks(withMediaType: .video).first, let r = try? await t.load(.nominalFrameRate) { fps = Double(r) }; sem.signal() }
sem.wait()
let gen = AVAssetImageGenerator(asset: asset)
gen.requestedTimeToleranceBefore = .zero; gen.requestedTimeToleranceAfter = .zero; gen.appliesPreferredTrackTransform = true
var dur = secs
let sem2 = DispatchSemaphore(value: 0)
Task { if let d = try? await asset.load(.duration) { dur = min(secs, d.seconds - 0.5 / fps) }; sem2.signal() }
sem2.wait()
let f0 = Int((from * fps).rounded()), n = Int((dur * fps).rounded())
for f in f0..<n {
  // (the middle of the frame's time: a frame on its own, never the one before)
  let im = try gen.copyCGImage(at: CMTime(seconds: (Double(f) + 0.5) / fps, preferredTimescale: 600000), actualTime: nil)
  let d = CGImageDestinationCreateWithURL(URL(fileURLWithPath: "\(out)/\(String(format: "%03d", f - f0)).png") as CFURL, "public.png" as CFString, 1, nil)!
  CGImageDestinationAddImage(d, im, nil); CGImageDestinationFinalize(d)
}
print(fps)
