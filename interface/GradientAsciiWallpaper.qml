import QtQuick 6.11

Item {
  id: gaRoot

  // Props equivalentes al componente <GradientASCII /> de React Bits
  property color color0: "#1e3fd8"
  property color color1: "#f6f8ff"
  property color color2: "#a5d8ff"
  property color color3: "#38bdf8"
  property color backgroundColor: "#05060c"
  // 0=horizon, 1=pinch, 2=rise, 3=eclipse
  property int shape: 0
  property real cellSize: 18.0
  property real density: 0.8
  property real glyphOpacity: 0.85
  property real gradientOpacity: 0.9
  property real glow: 0.35
  property real flicker: 0.2
  property real softness: 0.5
  property real scale: 1.0
  property real flow: 0.5
  property real speed: 1.0
  property real grain: 0.08
  property real scrambleRadius: 0.12
  // 0=none, 1=wave, 2=burst
  property int clickEffect: 1
  property bool intro: true
  property bool paused: false
  property bool interactive: true

  property real _time: 0.0
  property real _glyphTime: 0.0
  property real _introClock: intro ? 0.0 : 1.0
  property real _grainClock: 0.0
  property real _frameSeed: 0.0

  property real _ptrX: 0.0
  property real _ptrY: 0.0
  property bool _ptrInside: false
  property real _mouseX: 0.0
  property real _mouseY: 0.0
  property real _presence: 0.0

  // 4 slots de ondas/burst al hacer click (p-space xy, age, envelope)
  property int _clickCursor: 0
  property vector4d _c0: Qt.vector4d(0, 0, 9, 0)
  property vector4d _c1: Qt.vector4d(0, 0, 9, 0)
  property vector4d _c2: Qt.vector4d(0, 0, 9, 0)
  property vector4d _c3: Qt.vector4d(0, 0, 9, 0)
  property real _age0: 9
  property real _age1: 9
  property real _age2: 9
  property real _age3: 9

  readonly property real _clickLife: 1.2

  function _clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v))
  }

  function _toPSpace(x, y) {
    var w = Math.max(1, gaRoot.width)
    var h = Math.max(1, gaRoot.height)
    var aspect = w / h
    var nx = x / w
    var ny = 1.0 - y / h
    return [(nx - 0.5) * aspect, ny - 0.5]
  }

  function addClick(x, y) {
    if (gaRoot.clickEffect === 0 || gaRoot.paused) return
    var p = _toPSpace(x, y)
    var idx = gaRoot._clickCursor
    if (idx === 0) { gaRoot._age0 = 0; gaRoot._c0 = Qt.vector4d(p[0], p[1], 0, 0.1) }
    else if (idx === 1) { gaRoot._age1 = 0; gaRoot._c1 = Qt.vector4d(p[0], p[1], 0, 0.1) }
    else if (idx === 2) { gaRoot._age2 = 0; gaRoot._c2 = Qt.vector4d(p[0], p[1], 0, 0.1) }
    else { gaRoot._age3 = 0; gaRoot._c3 = Qt.vector4d(p[0], p[1], 0, 0.1) }
    gaRoot._clickCursor = (idx + 1) % 4
  }

  function _envelope(age) {
    if (age >= gaRoot._clickLife) return 0
    var k = age / gaRoot._clickLife
    return Math.min(1.0, age / 0.08) * (1.0 - k) * (1.0 - k)
  }

  Image {
    id: atlasImg
    source: Qt.resolvedUrl("shaders/ascii_atlas.png")
    visible: false
    smooth: true
    mipmap: true
  }

  FrameAnimation {
    running: gaRoot.visible && !gaRoot.paused && gaRoot.width > 0 && gaRoot.height > 0
    onTriggered: {
      var dt = gaRoot._clamp(frameTime, 0.001, 0.05)
      gaRoot._time += dt * gaRoot.speed * 0.5
      gaRoot._glyphTime += dt * Math.max(gaRoot.speed, 0.15)
      if (gaRoot.intro && gaRoot._introClock < 1.0) {
        gaRoot._introClock = Math.min(1.0, gaRoot._introClock + dt / 2.4)
      } else if (!gaRoot.intro) {
        gaRoot._introClock = 1.0
      }

      gaRoot._grainClock += dt
      if (gaRoot._grainClock > 1.0 / 24.0) {
        gaRoot._grainClock = 0.0
        gaRoot._frameSeed = (gaRoot._frameSeed + 1.0) % 97.0
      }

      var follow = 1.0 - Math.exp(-dt / 0.09)
      if (gaRoot._ptrInside) {
        var pt = gaRoot._toPSpace(gaRoot._ptrX, gaRoot._ptrY)
        gaRoot._mouseX += (pt[0] - gaRoot._mouseX) * follow
        gaRoot._mouseY += (pt[1] - gaRoot._mouseY) * follow
      }
      gaRoot._presence += ((gaRoot._ptrInside ? 1.0 : 0.0) - gaRoot._presence) * (1.0 - Math.exp(-dt / 0.35))

      if (gaRoot._age0 < gaRoot._clickLife) {
        gaRoot._age0 += dt
        gaRoot._c0 = Qt.vector4d(gaRoot._c0.x, gaRoot._c0.y, gaRoot._age0, gaRoot._envelope(gaRoot._age0))
      }
      if (gaRoot._age1 < gaRoot._clickLife) {
        gaRoot._age1 += dt
        gaRoot._c1 = Qt.vector4d(gaRoot._c1.x, gaRoot._c1.y, gaRoot._age1, gaRoot._envelope(gaRoot._age1))
      }
      if (gaRoot._age2 < gaRoot._clickLife) {
        gaRoot._age2 += dt
        gaRoot._c2 = Qt.vector4d(gaRoot._c2.x, gaRoot._c2.y, gaRoot._age2, gaRoot._envelope(gaRoot._age2))
      }
      if (gaRoot._age3 < gaRoot._clickLife) {
        gaRoot._age3 += dt
        gaRoot._c3 = Qt.vector4d(gaRoot._c3.x, gaRoot._c3.y, gaRoot._age3, gaRoot._envelope(gaRoot._age3))
      }
    }
  }

  ShaderEffect {
    anchors.fill: parent
    fragmentShader: Qt.resolvedUrl("shaders/gradientascii.frag.qsb")

    property var uAtlas: atlasImg

    // 16-byte aligned vec4 / colors
    property color uBackground: gaRoot.backgroundColor
    property color uColor0: gaRoot.color0
    property color uColor1: gaRoot.color1
    property color uColor2: gaRoot.color2
    property color uColor3: gaRoot.color3
    property vector4d uClick0: gaRoot._c0
    property vector4d uClick1: gaRoot._c1
    property vector4d uClick2: gaRoot._c2
    property vector4d uClick3: gaRoot._c3

    // 8-byte aligned vec2s
    property vector2d uResolution: Qt.vector2d(Math.max(1, width), Math.max(1, height))
    property vector2d uMouse: Qt.vector2d(gaRoot._mouseX, gaRoot._mouseY)

    // 4-byte aligned floats
    property real uTime: gaRoot._time
    property real uGlyphTime: gaRoot._glyphTime
    property real uShape: gaRoot.shape
    property real uScale: gaRoot._clamp(gaRoot.scale, 0.4, 2.5)
    property real uSoftness: gaRoot._clamp(gaRoot.softness, 0.0, 1.0)
    property real uFlow: gaRoot._clamp(gaRoot.flow, 0.0, 2.0)
    property real uCellSize: gaRoot._clamp(gaRoot.cellSize, 6.0, 64.0)
    property real uDensity: gaRoot._clamp(gaRoot.density, 0.0, 1.0)
    property real uGlyphOpacity: gaRoot._clamp(gaRoot.glyphOpacity, 0.0, 1.0)
    property real uGradientOpacity: gaRoot._clamp(gaRoot.gradientOpacity, 0.0, 1.0)
    property real uGlow: gaRoot._clamp(gaRoot.glow, 0.0, 1.5)
    property real uFlicker: gaRoot._clamp(gaRoot.flicker, 0.0, 1.0)
    property real uGrain: gaRoot._clamp(gaRoot.grain, 0.0, 0.4)
    property real uIntro: gaRoot._introClock
    property real uFrame: gaRoot._frameSeed
    property real uMousePresence: gaRoot._presence
    property real uRadius: gaRoot._clamp(gaRoot.scrambleRadius, 0.02, 0.4)
    property real uClickEffect: gaRoot.clickEffect
  }

  MouseArea {
    anchors.fill: parent
    enabled: gaRoot.interactive
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton
    onPositionChanged: function(mouse) {
      gaRoot._ptrX = mouse.x
      gaRoot._ptrY = mouse.y
      gaRoot._ptrInside = true
    }
    onEntered: gaRoot._ptrInside = true
    onExited: gaRoot._ptrInside = false
    onPressed: function(mouse) {
      gaRoot._ptrX = mouse.x
      gaRoot._ptrY = mouse.y
      gaRoot._ptrInside = true
      gaRoot.addClick(mouse.x, mouse.y)
      mouse.accepted = false
    }
  }
}
