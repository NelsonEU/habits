import SwiftUI

/// The app's dark-theme tokens (same values as src/theme/tokens.ts). The watch is always dark.
enum Theme {
  static let background = Color(hex: 0x12141C)
  static let surface = Color(hex: 0x1B1E29)
  static let ink = Color(hex: 0xF2EFE8)
  static let muted = Color(hex: 0xA3A6B4)
  /// Text and marks drawn on a habit's color (a ticked row): habit colors are all light.
  static let onAccent = Color(hex: 0x12141C)
  /// The app's tint: screen titles, the moon.
  static let amber = Color(hex: 0xF0B35A)
}

extension Color {
  /// A color from 0xRRGGBB.
  init(hex: UInt32) {
    self.init(
      red: Double((hex >> 16) & 0xFF) / 255,
      green: Double((hex >> 8) & 0xFF) / 255,
      blue: Double(hex & 0xFF) / 255
    )
  }

  /// A color from "#RRGGBB", as habits store it. Falls back to ink for anything else.
  init(hexString: String) {
    let digits = hexString.hasPrefix("#") ? String(hexString.dropFirst()) : hexString
    if digits.count == 6, let value = UInt32(digits, radix: 16) {
      self.init(hex: value)
    } else {
      self.init(hex: 0xF2EFE8)
    }
  }
}

/// The iPhone app's fonts: Bricolage Grotesque for titles, Figtree for everything else.
/// Sizes follow the wearer's text size setting.
enum AppFont {
  static func figtree(_ size: CGFloat, semibold: Bool = false, relativeTo style: Font.TextStyle = .body) -> Font {
    .custom(semibold ? "Figtree-SemiBold" : "Figtree-Regular", size: size, relativeTo: style)
  }

  static func title(_ size: CGFloat) -> Font {
    .custom("BricolageGrotesque-Bold", size: size, relativeTo: .title3)
  }
}
