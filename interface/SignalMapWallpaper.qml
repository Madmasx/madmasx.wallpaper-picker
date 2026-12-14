import QtQuick 6.11

Item {
  id: smRoot

  property color backgroundColor: "#05070e"
  property color dotColor: "#38bdf8"
  property color signalColor: "#60a5fa"
  property color accentColor: "#a855f7"
  property real speed: 1.0
  property real dotDensity: 56.0
  property real glow: 1.0
  property bool paused: false
  property bool interactive: true

  property real _time: 2.5
  property real _ptrX: 0.5
  property real _ptrY: 0.5
  property bool _ptrInside: false
  property real _mouseX: 0.5
  property real _mouseY: 0.5
  property real _presence: 0.0

  property int _clickCursor: 0
  property vector4d _c0: Qt.vector4d(0, 0, 9, 0)
  property vector4d _c1: Qt.vector4d(0, 0, 9, 0)
  property real _age0: 9
  property real _age1: 9

  function _clamp(v, lo, hi) {
    return Math.min(hi, Math.max(lo, v))
  }

  function _toMapUv(x, y) {
    var w = Math.max(1, smRoot.width)
    var h = Math.max(1, smRoot.height)
    var aspect = w / h
    var cx = x / w - 0.5
    var cy = y / h - 0.5
    var mapAspect = 2.0
    if (aspect > mapAspect) {
      return [cx * (aspect / mapAspect) / 0.92 + 0.5, cy / 0.92 + 0.5]
    }
    return [cx / 0.94 + 0.5, cy * (mapAspect / aspect) / 0.94 + 0.5]
  }

  function addPing(x, y) {
    if (smRoot.paused) return
    var m = _toMapUv(x, y)
    var px = m[0] * 2.0
    var py = m[1]
    if (smRoot._clickCursor === 0) {
      smRoot._age0 = 0
      smRoot._c0 = Qt.vector4d(px, py, 0, 1)
    } else {
      smRoot._age1 = 0
      smRoot._c1 = Qt.vector4d(px, py, 0, 1)
    }
    smRoot._clickCursor = (smRoot._clickCursor + 1) % 2
  }

  Image {
    id: worldMaskImg
    source: Qt.resolvedUrl("shaders/world_mask.png")
    visible: false
    smooth: true
  }

  property real _lastMs: 0.0
  readonly property bool _boostFps: smRoot.interactive && (smRoot._ptrInside || smRoot._age0 < 4.0 || smRoot._age1 < 4.0)

  Timer {
    running: smRoot.visible && !smRoot.paused && smRoot.width > 0 && smRoot.height > 0
    repeat: true
    interval: !smRoot.interactive ? 66 : (smRoot._boostFps ? 16 : 33)
    onRunningChanged: smRoot._lastMs = running ? Date.now() : 0.0
    onTriggered: {
      var now = Date.now()
      var dt = smRoot._lastMs > 0 ? Math.min(0.08, Math.max(0.004, (now - smRoot._lastMs) / 1000.0)) : 0.033
      smRoot._lastMs = now
      smRoot._time += dt

      var follow = 1.0 - Math.exp(-dt / 0.09)
      if (smRoot._ptrInside) {
        var m = smRoot._toMapUv(smRoot._ptrX, smRoot._ptrY)
        smRoot._mouseX += (m[0] - smRoot._mouseX) * follow
        smRoot._mouseY += (m[1] - smRoot._mouseY) * follow
      }
      smRoot._presence += ((smRoot._ptrInside ? 1.0 : 0.0) - smRoot._presence) * (1.0 - Math.exp(-dt / 0.28))

      if (smRoot._age0 < 4.0) {
        smRoot._age0 += dt
        smRoot._c0 = smRoot._age0 >= 4.0
          ? Qt.vector4d(0, 0, 9, 0)
          : Qt.vector4d(smRoot._c0.x, smRoot._c0.y, smRoot._age0, 1)
      }
      if (smRoot._age1 < 4.0) {
        smRoot._age1 += dt
        smRoot._c1 = smRoot._age1 >= 4.0
          ? Qt.vector4d(0, 0, 9, 0)
          : Qt.vector4d(smRoot._c1.x, smRoot._c1.y, smRoot._age1, 1)
      }
    }
  }

  ShaderEffect {
    anchors.fill: parent
    fragmentShader: Qt.resolvedUrl("shaders/signalmap.frag.qsb")

    property var uWorldMask: worldMaskImg

    // 16-byte aligned colors & clicks
    property color uBackground: smRoot.backgroundColor
    property color uDotColor: smRoot.dotColor
    property color uSignalColor: smRoot.signalColor
    property color uAccentColor: smRoot.accentColor
    property vector4d uClick0: smRoot._c0
    property vector4d uClick1: smRoot._c1

    // 8-byte aligned vec2s
    property vector2d uResolution: Qt.vector2d(Math.max(1, width), Math.max(1, height))
    property vector2d uMouse: Qt.vector2d(smRoot._mouseX, smRoot._mouseY)

    // 4-byte aligned floats
    property real uTime: smRoot._time
    property real uSpeed: Math.max(0.1, smRoot.speed)
    property real uDotDensity: smRoot._clamp(smRoot.dotDensity, 24.0, 96.0)
    property real uGlow: smRoot._clamp(smRoot.glow, 0.0, 2.0)
    property real uMousePresence: smRoot._presence
  }

  MouseArea {
    anchors.fill: parent
    enabled: smRoot.interactive
    hoverEnabled: true
    acceptedButtons: Qt.LeftButton
    onPositionChanged: function(mouse) {
      smRoot._ptrX = mouse.x
      smRoot._ptrY = mouse.y
      smRoot._ptrInside = true
    }
    onEntered: smRoot._ptrInside = true
    onExited: smRoot._ptrInside = false
    onPressed: function(mouse) {
      smRoot._ptrX = mouse.x
      smRoot._ptrY = mouse.y
      smRoot._ptrInside = true
      smRoot.addPing(mouse.x, mouse.y)
      mouse.accepted = false
    }
  }
}
