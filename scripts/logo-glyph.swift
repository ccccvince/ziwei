// Render the existing seal lettering as a vector outline (not a bitmap).
// Run on macOS: swift scripts/logo-glyph.swift
import AppKit
import CoreText

let font = CTFontCreateWithName("Songti SC Bold" as CFString, 34, nil)
let characters = Array("微".utf16)
var glyphs = [CGGlyph](repeating: 0, count: characters.count)
guard CTFontGetGlyphsForCharacters(font, characters, &glyphs, characters.count),
      let path = CTFontCreatePathForGlyph(font, glyphs[0], nil) else {
    fatalError("Cannot find the 微 glyph in Songti SC Bold")
}
let bounds = path.boundingBoxOfPath
let dx = 32 - bounds.midX
let dy = 32 + bounds.midY
func point(_ p: CGPoint) -> String {
    String(format: "%.3f %.3f", p.x + dx, dy - p.y)
}
var pieces: [String] = []
path.applyWithBlock { pointer in
    let e = pointer.pointee
    switch e.type {
    case .moveToPoint: pieces.append("M" + point(e.points[0]))
    case .addLineToPoint: pieces.append("L" + point(e.points[0]))
    case .addQuadCurveToPoint: pieces.append("Q" + point(e.points[0]) + " " + point(e.points[1]))
    case .addCurveToPoint: pieces.append("C" + point(e.points[0]) + " " + point(e.points[1]) + " " + point(e.points[2]))
    case .closeSubpath: pieces.append("Z")
    @unknown default: fatalError("Unsupported path element")
    }
}
print(pieces.joined(separator: " "))
