import SwiftUI

/// The app's mark: an off-white ring around an amber crescent moon, drawn from the same geometry
/// as assets/habits.icon (a 1024-unit canvas). `ring: false` draws the moon alone, the small glyph.
struct Logo: View {
  var ring = true

  var body: some View {
    Canvas { context, size in
      // The ring spans 196…828 of the 1024 canvas; the moon alone, 312…712.
      let (origin, span): (CGFloat, CGFloat) = ring ? (196, 632) : (312, 400)
      let scale = size.width / span
      func circle(_ x: CGFloat, _ y: CGFloat, _ r: CGFloat) -> Path {
        Path(ellipseIn: CGRect(
          x: (x - r - origin) * scale, y: (y - r - origin) * scale, width: 2 * r * scale, height: 2 * r * scale))
      }
      if ring {
        context.stroke(circle(512, 512, 280), with: .color(Theme.ink), lineWidth: 72 * scale)
      }
      // The crescent: a disc with a same-size disc cut out of its upper left.
      context.drawLayer { layer in
        layer.fill(circle(512, 512, 190), with: .color(Theme.amber))
        layer.blendMode = .destinationOut
        layer.fill(circle(372.7, 414.4, 190), with: .color(.black))
      }
    }
    .aspectRatio(1, contentMode: .fit)
    .accessibilityHidden(true)
  }
}

#Preview {
  HStack {
    Logo().frame(width: 60)
    Logo(ring: false).frame(width: 30)
  }
}
