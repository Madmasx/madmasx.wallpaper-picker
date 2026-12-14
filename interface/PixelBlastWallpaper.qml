import QtQuick 6.11

Item {
  id: pbRoot

  // Props equivalentes al componente <PixelBlast /> de React Bits
  property color color: "#B497CF"
  property color accentColor: color
  property color backgroundColor: "#06060b"
  // 0=square, 1=circle, 2=triangle, 3=diamond, 4=cross, 5=ring
  property int shapeType: 0
  property real pixelSize: 4.0
  property real patternScale: 2.0
  property real patternDensity: 1.0
  property real softness: 0.6
  property real glow: 0.45
  property real twinkle: 0.25
  property real speed: 0.5
  property real drift: 0.2
  property real driftAngle: 30.0
  // 0=none, 1=grow, 2=reveal
  property int hoverEffect: 2
  property real hoverRadius: 150.0
  property bool enableRipples: true
  property real rippleSpeed: 0.3
  property real rippleThickness: 0.1
  property real rippleIntensity: 1.0
  property real autoRipple: 0.0
  property real edgeFade: 0.25
  property bool intro: true
  property bool paused: false
  property bool interactive: true

  property real _timeOffset: Math.random() * 1000.0
  property real _elapsed: 0.0
  property real _clock: 0.0
  property real _driftX: 0.0
  property real _driftY: 0.0
  property real _introClock: intro ? 0.0 : 1.0
  property real _nextAuto: 1.5

  property real _ptrX: 0.0
  property real _ptrY: 0.0
  property bool _ptrInside: false
  property real _mouseX: 0.0
  property real _mouseY: 0.0
  property real _presence: 0.0

  // 4 slots de ondas por click (x, y en coords WebGL bottom-left, at, active)
  property int _clickCursor: 0
  property vector4d _c0: Qt.vector4d(0, 0, 99, 0)
  property vector4d _c1: Qt.vector4d(0, 0, 99, 0)
  property vector4d _c2: Qt.vector4d(0, 0, 99, 0)
  property vector4d _c3: Qt.vector4d(0, 0, 99, 0)
  property real _at0: -99
  property real _at1: -99
  property real _at2: -99
  property real _at3: -99

  function _clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v))
  }

  function addRipple(x, y) {
    if (!pbRoot.enableRipples || pbRoot.paused) return
    var wy = Math.max(1, pbRoot.height) - y
    var idx = pbRoot._clickCursor
    if (idx === 0) { pbRoot._c0 = Qt.vector4d(x, wy, 0, 1); pbRoot._at0 = pbRoot._clock }
    else if (idx === 1) { pbRoot._c1 = Qt.vector4d(x, wy, 0, 1); pbRoot._at1 = pbRoot._clock }
    else if (idx === 2) { pbRoot._c2 = Qt.vector4d(x, wy, 0, 1); pbRoot._at2 = pbRoot._clock }
    else { pbRoot._c3 = Qt.vector4d(x, wy, 0, 1); pbRoot._at3 = pbRoot._clock }
    pbRoot._clickCursor = (idx + 1) % 4
  }

  FrameAnimation {
    running: pbRoot.visible && !pbRoot.paused && pbRoot.width > 0 && pbRoot.height > 0
    onTriggered: {
      var dt = pbRoot._clamp(frameTime, 0.0005, 0.05)
      pbRoot._elapsed += dt
      pbRoot._clock += dt

      if (pbRoot.drift !== 0) {
        var ang = (pbRoot.driftAngle * Math.PI) / 180.0
        pbRoot._driftX += Math.cos(ang) * pbRoot.drift * dt * 0.05
        pbRoot._driftY += Math.sin(ang) * pbRoot.drift * dt * 0.05
      }

      if (pbRoot.intro && pbRoot._introClock < 1.0) {
        pbRoot._introClock = Math.min(1.0, pbRoot._introClock + dt / 1.8)
      } else if (!pbRoot.intro) {
        pbRoot._introClock = 1.0
      }

      if (pbRoot.enableRipples && pbRoot.autoRipple > 0 && pbRoot._introClock >= 1.0) {
        pbRoot._nextAuto -= dt
        if (pbRoot._nextAuto <= 0) {
          pbRoot._nextAuto = pbRoot.autoRipple * (0.7 + Math.random() * 0.6)
          pbRoot.addRipple(
            (0.15 + Math.random() * 0.7) * pbRoot.width,
            (0.15 + Math.random() * 0.7) * pbRoot.height
          )
        }
      }

      var targetX = pbRoot._ptrX
      var targetY = Math.max(1, pbRoot.height) - pbRoot._ptrY
      var follow = 1.0 - Math.exp(-dt / 0.08)
      if (pbRoot._ptrInside) {
        pbRoot._mouseX += (targetX - pbRoot._mouseX) * follow
        pbRoot._mouseY += (targetY - pbRoot._mouseY) * follow
      }
      pbRoot._presence += ((pbRoot._ptrInside ? 1.0 : 0.0) - pbRoot._presence) * (1.0 - Math.exp(-dt / 0.25))

      if (pbRoot._c0.w > 0.5) {
        var a0 = (pbRoot._clock - pbRoot._at0) * 0.5
        pbRoot._c0 = a0 > 8.0 ? Qt.vector4d(0, 0, 99, 0) : Qt.vector4d(pbRoot._c0.x, pbRoot._c0.y, a0, 1)
      }
      if (pbRoot._c1.w > 0.5) {
        var a1 = (pbRoot._clock - pbRoot._at1) * 0.5
        pbRoot._c1 = a1 > 8.0 ? Qt.vector4d(0, 0, 99, 0) : Qt.vector4d(pbRoot._c1.x, pbRoot._c1.y, a1, 1)
      }
      if (pbRoot._c2.w > 0.5) {
        var a2 = (pbRoot._clock - pbRoot._at2) * 0.5
        pbRoot._c2 = a2 > 8.0 ? Qt.vector4d(0, 0, 99, 0) : Qt.vector4d(pbRoot._c2.x, pbRoot._c2.y, a2, 1)
      }
      if (pbRoot._c3.w > 0.5) {
        var a3 = (pbRoot._clock - pbRoot._at3) * 0.5
        pbRoot._c3 = a3 > 8.0 ? Qt.vector4d(0, 0, 99, 0) : Qt.vector4d(pbRoot._c3.x, pbRoot._c3.y, a3, 1)
      }
    }
  }

  ShaderEffect {
    anchors.fill: parent
    fragmentShader: Qt.resolvedUrl("shaders/pixelblast.frag.qsb")

    // 16-byte aligned vec4 / colors
    property color uBackground: pbRoot.backgroundColor
    property color uColor: pbRoot.color
    property color uAccent: pbRoot.accentColor
    property vector4d uClick0: pbRoot._c0
    property vector4d uClick1: pbRoot._c1
    property vector4d uClick2: pbRoot._c2
    property vector4d uClick3: pbRoot._c3

    // 8-byte aligned vec2s
    property vector2d uResolution: Qt.vector2d(Math.max(1, width), Math.max(1, height))
    property vector2d uDrift: Qt.vector2d(pbRoot._driftX, pbRoot._driftY)
    property vector2d uMouse: Qt.vector2d(pbRoot._mouseX, pbRoot._mouseY)

    // 4-byte aligned floats
    property real uTime: pbRoot._timeOffset + pbRoot._elapsed * pbRoot.speed
    property real uClock: pbRoot._clock
    property real uPixelSize: Math.max(1.0, pbRoot.pixelSize)
    property real uScale: pbRoot.patternScale
    property real uDensity: pbRoot.patternDensity
    property real uSoftness: pbRoot._clamp(pbRoot.softness, 0.0, 1.0)
    property real uGlow: pbRoot._clamp(pbRoot.glow, 0.0, 2.0)
    property real uTwinkle: pbRoot._clamp(pbRoot.twinkle, 0.0, 1.0)
    property real uEdgeFade: pbRoot._clamp(pbRoot.edgeFade, 0.0, 1.0)
    property real uShapeType: pbRoot.shapeType
    property real uHover: pbRoot.hoverEffect
    property real uMouseRadius: Math.max(10.0, pbRoot.hoverRadius)
    property real uMousePresence: pbRoot._presence
    property real uIntro: pbRoot._introClock
    property real uRippleSpeed: pbRoot.rippleSpeed
    property real uRippleThickness: Math.max(0.001, pbRoot.rippleThickness)
    property real uRippleIntensity: pbRoot.rippleIntensity
    property real uEnableRipples: pbRoot.enableRipples ? 1.0 : 0.0
  }

  MouseArea {
    anchors.fill: parent
    enabled: pbRoot.interactive
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton
    onPositionChanged: function(mouse) {
      pbRoot._ptrX = mouse.x
      pbRoot._ptrY = mouse.y
      pbRoot._ptrInside = true
    }
    onEntered: pbRoot._ptrInside = true
    onExited: pbRoot._ptrInside = false
    onPressed: function(mouse) {
      pbRoot._ptrX = mouse.x
      pbRoot._ptrY = mouse.y
      pbRoot._ptrInside = true
      pbRoot.addRipple(mouse.x, mouse.y)
      mouse.accepted = false
    }
  }
}
